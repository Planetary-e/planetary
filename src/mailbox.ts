import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import PostalMime, { addressParser } from 'postal-mime';
import { SMTPServer } from 'smtp-server';
import {
  alexAddress, isChannel, isMessage, isMessageBody, isMessageId, samAddress,
  sendLoopbackEmail, wireMessageId,
} from './mail.ts';
import type { Channel, Message } from './mail.ts';

type StoredMessage = Message & { wireId: string };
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
      PRIMARY KEY (channel, message_id),
      UNIQUE (channel, wire_id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS c_channel_thread ON c_channel_messages (channel, thread_id, sender);
  `);
  const fields = 'message_id AS id, thread_id AS thread, channel, sender AS "from", recipient AS "to", body';
  const findWire = db.prepare(`SELECT ${fields}, wire_id AS wireId FROM c_channel_messages WHERE channel = ? AND wire_id = ?`);
  const findRoot = db.prepare('SELECT 1 FROM c_channel_messages WHERE channel = ? AND message_id = ? AND thread_id = ? AND sender = ?');
  const findDelivery = db.prepare('SELECT 1 FROM c_channel_messages WHERE channel = ? AND message_id = ? AND sender = ?');
  const insert = db.prepare(`INSERT INTO c_channel_messages
    (message_id, wire_id, thread_id, channel, sender, recipient, body) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const inboxMessages = db.prepare(`SELECT ${fields} FROM c_channel_messages WHERE recipient = ? OR sender = ? ORDER BY rowid`);
  const threadReplies = db.prepare(`SELECT ${fields} FROM c_channel_messages
    WHERE channel = ? AND thread_id = ? AND sender = ? AND recipient = ? ORDER BY rowid`);

  function hasInvitation(thread: string, channel: Channel): boolean {
    return Boolean(findRoot.get(channel, thread, thread, alexAddress));
  }

  function save(message: Message, wireId: string): void {
    const prior = findWire.get(message.channel, wireId) as StoredMessage | undefined;
    if (prior) {
      if (prior.id === message.id && prior.thread === message.thread && prior.from === message.from
        && prior.to === message.to && prior.body === message.body) return;
      throw new RejectedMail('Conflicting message identifier');
    }
    const invitation = message.id === message.thread && message.from === alexAddress;
    if (!invitation && (!hasInvitation(message.thread, message.channel) || message.id === message.thread)) {
      throw new RejectedMail('No matching invitation');
    }
    // Compare and append synchronously on the single mailbox writer. A
    // delayed confirmation must not overtake a new reply or withdrawal.
    if (!invitation && message.from === alexAddress) {
      const latest = threadReplies.all(message.channel, message.thread, samAddress, alexAddress).at(-1)
      if (!latest || latest.id !== message.reviewedReply) {
        throw new RejectedMail('Review the latest reply before confirming')
      }
    }
    insert.run(message.id, wireId, message.thread, message.channel, message.from, message.to, message.body);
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
        await acceptEmail(Buffer.concat(chunks), from, to);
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
    inbox(): Message[] {
      return (inboxMessages.all(samAddress, samAddress) as Message[]).map((message) => ({ ...message }));
    },
    async reply(thread: string, channel: Channel, body: string, id: string = randomUUID()): Promise<void> {
      if (!isMessageId(thread) || !isChannel(channel) || !isMessageBody(body) || !hasInvitation(thread, channel)) {
        throw new Error('Invalid reply or unknown conversation');
      }
      const message = { id, thread, channel, from: samAddress, to: alexAddress, body };
      if (channel === 'email') await sendLoopbackEmail(port, samSecret, message);
      else save(message, message.id);
    },
    replies(thread: string, channel: Channel): Message[] {
      if (!isMessageId(thread) || !isChannel(channel)) throw new Error('Invalid thread lookup');
      return (threadReplies.all(channel, thread, samAddress, alexAddress) as Message[]).map((message) => ({ ...message }));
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
