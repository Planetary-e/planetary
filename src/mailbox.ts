import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import PostalMime, { addressParser } from 'postal-mime';
import { SMTPServer } from 'smtp-server';
import {
  alexAddress, isChannel, isMailOperation, isMailRef, isMessage, isMessageBody, isMessageId, samAddress,
  mailboxWindow, sendLoopbackEmail, wireMessageId,
} from './mail.ts';
import type { Channel, MailLink, MailOperation, MailRef, Message } from './mail.ts';

type StoredMessage = Omit<Message, 'reviewedReply'> & { wireId: string; reviewedReply: string | null };
const maxWireBytes = 16_384;
const messageIdPattern = /^<[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]{1,128}@[a-zA-Z0-9.-]{1,100}>$/;
const plainTypePattern = /^text\/plain(?:\s*;\s*(?:charset|format|delsp)\s*=\s*(?:"[\w-]+"|[\w-]+))*$/i;
const excludedHeaders = new Set([
  'cc', 'bcc', 'sender', 'return-path', 'disposition-notification-to', 'return-receipt-to',
  'x-autoreply', 'x-auto-reply', 'x-autorespond', 'x-failed-recipients', 'list-id',
]);

class RejectedMail extends Error {
  responseCode: number;
  constructor(message: string, responseCode = 550) {
    super(message);
    this.responseCode = responseCode;
  }
}

function counterpart(address: string | undefined): string | undefined {
  if (address === alexAddress) return samAddress;
  if (address === samAddress) return alexAddress;
  return undefined;
}

function fixedDigest(secret: string): Buffer {
  return createHash('sha256').update(secret).digest();
}

function isSingleAddress(header: string | undefined, expected: string): boolean {
  if (!header) return false;
  const addresses = addressParser(header);
  return addresses.length === 1 && addresses[0].address === expected;
}

async function parseEmail(raw: Buffer, from: string, to: string) {
  let parsed;
  try {
    parsed = await PostalMime.parse(raw, { maxHeadersSize: 8_192, maxPartCount: 1, maxNestingDepth: 1 });
  } catch {
    throw new RejectedMail('Only plain text email is accepted');
  }
  const headers = new Map<string, string>();
  for (const { key, value } of parsed.headers) {
    if (excludedHeaders.has(key) || key.startsWith('resent-') || key.startsWith('list-')
      || (headers.has(key) && key !== 'received')) {
      throw new RejectedMail('Ambiguous or unsupported email headers');
    }
    headers.set(key, value);
  }
  if (!isSingleAddress(headers.get('from'), from) || !isSingleAddress(headers.get('to'), to)
    || (headers.has('reply-to') && !isSingleAddress(headers.get('reply-to'), from))) {
    throw new RejectedMail('Email participant does not match the SMTP envelope');
  }
  if (!/^(?:no)?$/i.test(headers.get('auto-submitted') ?? '')
    || /^(?:bulk|list|junk|auto[- ]?reply)\b/i.test(headers.get('precedence') ?? '')) {
    throw new RejectedMail('Automatic emails are not accepted');
  }
  const id = headers.get('message-id');
  if (!id || !messageIdPattern.test(id)) throw new RejectedMail('A single Message-ID is required');
  const parent = headers.get('in-reply-to');
  const references = headers.get('references')?.split(/\s+/) ?? [];
  if ((parent !== undefined && !messageIdPattern.test(parent))
    || references.some((reference) => !messageIdPattern.test(reference))
    || new Set(references).size !== references.length
    || (parent && references.length > 0 && references.at(-1) !== parent)) {
    throw new RejectedMail('Ambiguous email conversation');
  }
  const body = parsed.text?.replace(/\r\n/g, '\n');
  if (!isMessageBody(body) || parsed.html || parsed.attachments.length > 0
    || !plainTypePattern.test(headers.get('content-type') ?? 'text/plain')
    || !/^inline$/i.test(headers.get('content-disposition') ?? 'inline')
    || !/^(?:7bit|8bit|base64|quoted-printable)$/i.test(headers.get('content-transfer-encoding') ?? '7bit')) {
    throw new RejectedMail('Only plain text email is accepted');
  }
  return { id, reviewedReply: headers.get('x-planetary-reviewed-reply'), references: references.length > 0 ? references : parent ? [parent] : [], body };
}

export async function mailbox(
  db: DatabaseSync, smtpPort: number, secret: string, samSecret = randomBytes(32).toString('hex'),
  deliver?: (raw: Buffer, to: string) => void,
) {
  if (!secret || !samSecret || samSecret === secret) throw new Error('Distinct local SMTP credentials are required');
  db.exec(`
    CREATE TABLE IF NOT EXISTS c_channel_messages (
      message_id TEXT NOT NULL,
      wire_id TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp')),
      sender TEXT NOT NULL,
      recipient TEXT NOT NULL,
      body TEXT NOT NULL,
      reviewed_reply TEXT,
      PRIMARY KEY (channel, message_id),
      UNIQUE (channel, wire_id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS c_channel_thread ON c_channel_messages (channel, thread_id, sender);
    CREATE TABLE IF NOT EXISTS c_channel_connections (
      channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp')),
      thread_id TEXT NOT NULL,
      expires INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'connected', 'declined', 'withdrawn', 'expired')),
      PRIMARY KEY (channel, thread_id)
    ) STRICT;
  `);
  if (!db.prepare('PRAGMA table_info(c_channel_messages)').all().some(column => column.name === 'reviewed_reply')) {
    db.exec('ALTER TABLE c_channel_messages ADD COLUMN reviewed_reply TEXT');
  }
  const fields = 'message_id AS id, thread_id AS thread, channel, sender AS "from", recipient AS "to", body';
  const storedFields = `${fields}, wire_id AS wireId, reviewed_reply AS reviewedReply`;
  const findWire = db.prepare(`SELECT ${storedFields} FROM c_channel_messages WHERE channel = ? AND wire_id = ?`);
  const findMessage = db.prepare(`SELECT ${storedFields} FROM c_channel_messages WHERE channel = ? AND message_id = ?`);
  const findRoot = db.prepare('SELECT 1 FROM c_channel_messages WHERE channel = ? AND message_id = ? AND thread_id = ? AND sender = ?');
  const findDelivery = db.prepare('SELECT 1 FROM c_channel_messages WHERE channel = ? AND message_id = ? AND sender = ?');
  const insert = db.prepare(`INSERT INTO c_channel_messages
    (message_id, wire_id, thread_id, channel, sender, recipient, body, reviewed_reply) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const inboxMessages = db.prepare(`SELECT ${fields} FROM c_channel_messages WHERE recipient = ? OR sender = ? ORDER BY rowid`);
  const threadReplies = db.prepare(`SELECT ${fields} FROM c_channel_messages
    WHERE channel = ? AND thread_id = ? AND sender = ? AND recipient = ? ORDER BY rowid`);
  const latestReply = db.prepare(`SELECT message_id AS id FROM c_channel_messages
    WHERE channel = ? AND thread_id = ? AND sender = ? AND recipient = ? ORDER BY rowid DESC LIMIT 1`);
  const linkFields = 'thread_id AS thread, channel, expires, status';
  const findLink = db.prepare(`SELECT ${linkFields} FROM c_channel_connections WHERE channel = ? AND thread_id = ?`);
  const insertLink = db.prepare('INSERT INTO c_channel_connections (channel, thread_id, expires, status) VALUES (?, ?, ?, ?)');
  const setStatus = db.prepare('UPDATE c_channel_connections SET status = ? WHERE channel = ? AND thread_id = ?');
  const expireLinks = db.prepare("UPDATE c_channel_connections SET status = 'expired' WHERE expires <= ? AND status IN ('pending', 'connected')");
  const activeLinks = db.prepare(`SELECT ${linkFields} FROM c_channel_connections WHERE status IN ('pending', 'connected') ORDER BY rowid`);

  function transaction<T>(change: () => T): T {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = change();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }

  function isActive(status: MailLink['status']): boolean {
    return status === 'pending' || status === 'connected';
  }

  function currentLink(thread: string, channel: Channel, now: number): MailLink | undefined {
    const stored = findLink.get(channel, thread) as MailLink | undefined;
    if (!stored) return;
    const link = { ...stored };
    if (isActive(link.status) && link.expires <= now) {
      setStatus.run('expired', channel, thread);
      link.status = 'expired';
    }
    return link;
  }

  function connection(operation: MailOperation, ref: MailRef): MailLink {
    if (!isMailOperation(operation) || !isMailRef(ref)) throw new Error('Invalid mailbox connection request');
    const { channel, thread, expires } = ref;
    return transaction(() => {
      const now = Date.now();
      const link = currentLink(thread, channel, now);
      if ((link && link.expires !== expires) || (!link && expires > now + mailboxWindow)) {
        throw new Error('Invalid mailbox connection expiry');
      }
      if (link) {
        if (operation === 'close' && isActive(link.status)) {
          setStatus.run('withdrawn', channel, thread);
          link.status = 'withdrawn';
        }
        return link;
      }
      // A thread delivered before the consent migration has no matching
      // receipt. Never attach a new link to that old conversation.
      if (hasInvitation(thread, channel)) return { channel, thread, expires, status: 'withdrawn' };
      const status = expires <= now ? 'expired' : operation === 'invite' ? 'pending' : 'withdrawn';
      // Remember closes even if the invitation has not arrived yet.
      if (operation !== 'check') insertLink.run(channel, thread, expires, status);
      return { channel, thread, expires, status };
    });
  }

  function decide(thread: string, channel: Channel, decision: 'accept' | 'decline' | 'disconnect'): void {
    if (!isMessageId(thread) || !isChannel(channel)
      || (decision !== 'accept' && decision !== 'decline' && decision !== 'disconnect')) {
      throw new Error('Invalid mailbox connection decision');
    }
    const status = decision === 'accept' ? 'connected' : decision === 'decline' ? 'declined' : 'withdrawn';
    const accepted = transaction(() => {
      const link = currentLink(thread, channel, Date.now());
      if (!link) return false;
      if (link.status === status) return true;
      if (link.status !== 'pending' && !(decision === 'disconnect' && link.status === 'connected')) return false;
      setStatus.run(status, channel, thread);
      return true;
    });
    if (!accepted) throw new Error('Mailbox connection cannot be changed');
  }

  function hasInvitation(thread: string, channel: Channel): boolean {
    return Boolean(findRoot.get(channel, thread, thread, alexAddress));
  }

  function save(message: Message, wireId: string): void {
    if (!isMessage(message)) throw new RejectedMail('Invalid local message');
    const rejection = transaction(() => {
      const { id, thread, channel, from, to, body } = message;
      const reviewedReply = message.reviewedReply ?? null;
      const prior = (findWire.get(channel, wireId) ?? findMessage.get(channel, id)) as StoredMessage | undefined;
      if (prior) {
        if (prior.id === id && prior.wireId === wireId && prior.thread === thread && prior.from === from
          && prior.to === to && prior.body === body && prior.reviewedReply === reviewedReply) return;
        return new RejectedMail('Conflicting message identifier');
      }
      const invitation = id === thread && from === alexAddress;
      if (!invitation && (!hasInvitation(thread, channel) || id === thread)) {
        return new RejectedMail('No matching invitation');
      }
      if (!invitation && from === alexAddress) {
        const latest = latestReply.get(channel, thread, samAddress, alexAddress);
        if (!latest || latest.id !== reviewedReply) return new RejectedMail('Review the latest reply before confirming');
      } else if (reviewedReply !== null) {
        return new RejectedMail('Unexpected reviewed reply');
      }
      // Check consent on the mailbox writer after parsing and just before inserting.
      if (currentLink(thread, channel, Date.now())?.status !== 'connected') {
        return new RejectedMail('No active mailbox connection');
      }
      insert.run(id, wireId, thread, channel, from, to, body, reviewedReply);
    });
    if (rejection) throw rejection;
  }

  async function acceptEmail(raw: Buffer, from: string, to: string): Promise<void> {
    const mail = await parseEmail(raw, from, to);
    const prior = findWire.get('email', mail.id) as StoredMessage | undefined;
    const namedId = mail.id.endsWith('@example.test>') ? mail.id.slice(1, -'@example.test>'.length) : '';
    const generatedId = isMessageId(namedId) ? namedId : undefined;
    if (from === alexAddress && !generatedId) throw new RejectedMail('Invalid local Message-ID');
    const id = prior?.id ?? generatedId ?? randomUUID();
    let thread = id;
    if (mail.references.length > 0) {
      const referenced = mail.references.map((reference) => findWire.get('email', reference) as StoredMessage | undefined);
      const firstThread = referenced[0]?.thread;
      if (!firstThread || referenced.some((message) => message?.thread !== firstThread)
        || (from === samAddress && !referenced.some((message) => message?.from === alexAddress))
        || firstThread === id) {
        throw new RejectedMail('Unknown or ambiguous email conversation');
      }
      thread = firstThread;
    } else if (from === samAddress) {
      throw new RejectedMail('A reply must reference an invitation');
    }
    save({ id, thread, reviewedReply: mail.reviewedReply, channel: 'email', from, to, body: mail.body }, mail.id);
  }

  const alexDigest = fixedDigest(secret);
  const samDigest = fixedDigest(samSecret);
  const rejectedRecipients = new WeakSet<object>();
  const smtp = new SMTPServer({
    name: 'planetary.example.test',
    authOptional: false,
    authMethods: ['PLAIN', 'LOGIN'],
    allowInsecureAuth: true,
    disabledCommands: ['STARTTLS', 'VRFY', 'EXPN', 'XCLIENT', 'XFORWARD'],
    disableReverseLookup: true,
    hideDSN: true,
    size: maxWireBytes,
    maxClients: 16,
    socketTimeout: 15_000,
    closeTimeout: 1_000,
    logger: false,
    onAuth(auth, _session, callback) {
      if (counterpart(auth.username) && typeof auth.password === 'string'
        && timingSafeEqual(auth.username === alexAddress ? alexDigest : samDigest, fixedDigest(auth.password))) {
        callback(null, { user: auth.username });
      } else {
        callback(new RejectedMail('Invalid local SMTP credentials', 535));
      }
    },
    onMailFrom(sender, session, callback) {
      if (!counterpart(session.user) || sender.address !== session.user
        || Object.keys(sender.args || {}).some((key) => key !== 'SIZE' && key !== 'BODY')) {
        callback(new RejectedMail('Invalid local SMTP sender'));
        return;
      }
      rejectedRecipients.delete(session);
      callback();
    },
    onRcptTo(recipient, session, callback) {
      if (rejectedRecipients.has(session) || session.envelope.rcptTo.length > 0
        || recipient.address !== counterpart(session.user) || Object.keys(recipient.args || {}).length > 0) {
        rejectedRecipients.add(session);
        callback(new RejectedMail('Invalid local SMTP recipient'));
        return;
      }
      callback();
    },
    onData(stream, session, callback) {
      const from = session.envelope.mailFrom && session.envelope.mailFrom.address;
      const to = session.envelope.rcptTo[0]?.address;
      const valid = from && to && session.envelope.rcptTo.length === 1 && !rejectedRecipients.has(session);
      async function receive() {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of stream) {
          const bytes = Buffer.from(chunk);
          size += bytes.length;
          if (valid && size <= maxWireBytes) chunks.push(bytes);
        }
        if (stream.sizeExceeded || size > maxWireBytes) throw new RejectedMail('Email exceeds local size limit', 552);
        if (!valid) throw new RejectedMail('Invalid local SMTP route');
        const raw = Buffer.concat(chunks);
        await acceptEmail(raw, from, to);
        deliver?.(raw, to);
      }
      void receive().then(() => callback(null, 'Stored in local test mailbox'), (error: unknown) => {
        callback(error instanceof RejectedMail ? error : new RejectedMail('Local SMTP delivery failed', 451));
      });
    },
  });
  await new Promise<void>((resolve, reject) => {
    smtp.once('error', reject);
    smtp.listen(smtpPort, '127.0.0.1', () => {
      smtp.off('error', reject);
      resolve();
    });
  });
  const port = (smtp.server.address() as AddressInfo).port;

  return {
    smtpPort: port,
    connection,
    decide,
    connections(): MailLink[] {
      return transaction(() => {
        expireLinks.run(Date.now());
        return (activeLinks.all() as MailLink[]).map(link => ({ ...link }));
      });
    },
    inbox(): Message[] {
      return (inboxMessages.all(samAddress, samAddress) as Message[]).map((message) => ({ ...message }));
    },
    async reply(thread: string, channel: Channel, body: string, id: string = randomUUID()): Promise<void> {
      if (!isMessageId(thread) || !isChannel(channel) || !isMessageId(id) || !isMessageBody(body) || !hasInvitation(thread, channel)) {
        throw new Error('Invalid reply or unknown conversation');
      }
      if (!transaction(() => currentLink(thread, channel, Date.now())?.status === 'connected')) {
        throw new Error('No active mailbox connection');
      }
      const message = { id, thread, channel, from: samAddress, to: alexAddress, body };
      if (channel === 'email') await sendLoopbackEmail(port, samSecret, message);
      else save(message, message.id);
    },
    replies(thread: string, channel: Channel): Message[] {
      if (!isMessageId(thread) || !isChannel(channel)) throw new Error('Invalid thread lookup');
      return transaction(() => currentLink(thread, channel, Date.now())?.status === 'connected'
        ? (threadReplies.all(channel, thread, samAddress, alexAddress) as Message[]).map((message) => ({ ...message })) : []);
    },
    delivered(id: string, channel: Channel): boolean {
      if (!isMessageId(id) || !isChannel(channel)) throw new Error('Invalid delivery lookup');
      return Boolean(findDelivery.get(channel, id, alexAddress));
    },
    receiveSimulated(message: unknown): void {
      if (!isMessage(message) || message.channel !== 'whatsapp' || message.from !== alexAddress) {
        throw new Error('Invalid simulated WhatsApp delivery');
      }
      save(message, message.id);
    },
    close(): Promise<void> {
      return new Promise<void>((resolve) => smtp.close(resolve));
    },
  };
}
