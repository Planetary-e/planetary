import nodemailer from 'nodemailer';
import { hour } from './policy.ts';

export const mailboxWindow = hour / 2;

export type Channel = 'email' | 'whatsapp';
export type MailRef = { thread: string; channel: Channel; expires: number };
export type MailLink = MailRef & { status: 'pending' | 'connected' | 'declined' | 'withdrawn' | 'expired' };
export type MailOperation = 'invite' | 'check' | 'close';

export type Message = {
  id: string;
  thread: string;
  channel: Channel;
  from: string;
  to: string;
  body: string;
  reviewedReply?: string;
};

export const alexAddress = 'alex@example.test';
export const samAddress = 'sam@example.test';
export const maxBodyBytes = 4_096;

export function isMessageId(value: unknown): value is string {
  return typeof value === 'string'
    && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
}

export function isChannel(value: unknown): value is Channel {
  return value === 'email' || value === 'whatsapp';
}

export function isMailOperation(value: unknown): value is MailOperation {
  return value === 'invite' || value === 'check' || value === 'close';
}

export function isMailRef(value: unknown): value is MailRef {
  if (!value || typeof value !== 'object' || Object.keys(value).sort().join() !== 'channel,expires,thread') return false;
  const ref = value as Partial<MailRef>;
  return isMessageId(ref.thread) && isChannel(ref.channel)
    && typeof ref.expires === 'number' && Number.isSafeInteger(ref.expires) && ref.expires > 0;
}

function isMailLink(value: unknown, ref: MailRef): value is MailLink {
  if (!value || typeof value !== 'object' || Object.keys(value).sort().join() !== 'channel,expires,status,thread') return false;
  const link = value as Partial<MailLink>;
  return link.thread === ref.thread && link.channel === ref.channel && link.expires === ref.expires
    && (link.status === 'pending' || link.status === 'connected' || link.status === 'declined'
    || link.status === 'withdrawn' || link.status === 'expired');
}

export function isMessageBody(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
    && Buffer.byteLength(value) <= maxBodyBytes && !/[\x00-\x08\x0b-\x1f\x7f]/.test(value);
}

export function isMessage(value: unknown): value is Message {
  if (!value || typeof value !== 'object') return false;
  const fields = Object.keys(value).sort().join();
  if (fields !== 'body,channel,from,id,thread,to' && fields !== 'body,channel,from,id,reviewedReply,thread,to') return false;
  const message = value as Partial<Message>;
  const validRoute = (message.from === alexAddress && message.to === samAddress)
    || (message.from === samAddress && message.to === alexAddress);
  return validRoute && (message.reviewedReply === undefined || isMessageId(message.reviewedReply)) && isMessageId(message.id) && isMessageId(message.thread)
    && isChannel(message.channel) && isMessageBody(message.body);
}

export function wireMessageId(id: string): string {
  return `<${id}@example.test>`;
}

export async function sendLoopbackEmail(port: number, secret: string, message: Message): Promise<void> {
  if (!isMessage(message) || message.channel !== 'email') throw new Error('Invalid test email');
  const transport = nodemailer.createTransport({
    host: '127.0.0.1',
    port,
    secure: false,
    ignoreTLS: true,
    auth: { user: message.from, pass: secret },
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  const root = wireMessageId(message.thread);
  await transport.sendMail({
    from: message.from,
    to: message.to,
    envelope: { from: message.from, to: message.to },
    messageId: wireMessageId(message.id),
    subject: message.id === message.thread ? 'Planetary test collaboration' : 'Re: Planetary test collaboration',
    ...(message.id === message.thread ? {} : { inReplyTo: root, references: root }),
    text: message.body,
    headers: { 'Content-Transfer-Encoding': 'base64',
      ...(message.reviewedReply ? { 'X-Planetary-Reviewed-Reply': message.reviewedReply } : {}) },
  });
}

export function mailClient(smtpPort: number, mailPort: number, secret: string) {
  async function peer(path: string, body: unknown): Promise<Response> {
    const response = await fetch(`http://127.0.0.1:${mailPort}${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error('Local mailbox request failed');
    return response;
  }

  return {
    async connection(operation: MailOperation, ref: MailRef): Promise<MailLink> {
      if (!isMailOperation(operation) || !isMailRef(ref)) throw new Error('Invalid mailbox connection request');
      const expected = { ...ref };
      const response = await peer('/peer/connection', { operation, ref: expected });
      const result: unknown = await response.json();
      if (!isMailLink(result, expected)) throw new Error('Invalid mailbox connection status');
      return result;
    },
    async send(message: Message): Promise<void> {
      if (!isMessage(message) || message.from !== alexAddress) throw new Error('Invalid invitation or confirmation');
      if (message.channel === 'email') await sendLoopbackEmail(smtpPort, secret, message);
      else await peer('/peer/send', message);
    },
    async delivered(id: string, channel: Channel): Promise<boolean> {
      if (!isMessageId(id) || !isChannel(channel)) throw new Error('Invalid delivery lookup');
      const response = await peer('/peer/status', { id, channel });
      const delivered: unknown = await response.json();
      if (typeof delivered !== 'boolean') throw new Error('Invalid delivery status');
      return delivered;
    },
    async replies(thread: string, channel: Channel): Promise<Message[]> {
      if (!isMessageId(thread) || !isChannel(channel)) throw new Error('Invalid thread lookup');
      const response = await peer('/peer', { thread, channel });
      const messages: unknown = await response.json();
      if (!Array.isArray(messages) || !messages.every((message) => isMessage(message)
        && message.thread === thread && message.channel === channel && message.from === samAddress)) {
        throw new Error('Invalid mailbox reply');
      }
      return messages;
    },
  };
}
