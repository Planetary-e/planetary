import './alpha-five-letters.cases.ts'
import './alpha-five-adoption.cases.ts'
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import nodemailer from 'nodemailer';
import type { SendMailOptions } from 'nodemailer';
import { alexAddress, mailClient, samAddress, wireMessageId } from '../src/mail.ts';
import type { MailRef, Message } from '../src/mail.ts';
import { mailbox } from '../src/mailbox.ts';

const alexSecret = 'synthetic-alex-smtp-secret';
const samSecret = 'synthetic-sam-smtp-secret';

function invitation(channel: Message['channel']): Message {
  const id = randomUUID();
  return { id, thread: id, channel, from: alexAddress, to: samAddress, body: 'Can you confirm the time? \nGracias.\n\n' };
}

function connectionFor(message: Message, expires = Date.now() + 60_000): MailRef {
  return { thread: message.thread, channel: message.channel, expires };
}

function smtpTransport(port: number, user: string, pass: string) {
  return nodemailer.createTransport({
    host: '127.0.0.1', port, ignoreTLS: true, auth: { user, pass },
    connectionTimeout: 1_000, greetingTimeout: 1_000, socketTimeout: 2_000,
  });
}

test('genuine local SMTP delivers approved text, threads an ordinary reply, and verifies retries', async (t) => {
  const db = new DatabaseSync(':memory:');
  const box = await mailbox(db, 0, alexSecret, samSecret);
  t.after(async () => { await box.close(); db.close(); });
  const client = mailClient(box.smtpPort, 1, alexSecret);
  const first = invitation('email');
  const ref = connectionFor(first);
  assert.equal(box.delivered(first.id, 'email'), false);
  await assert.rejects(client.send(first), /No active mailbox connection/);
  assert.deepEqual(box.connection('invite', ref), { ...ref, status: 'pending' });
  assert.deepEqual(box.connections(), [{ ...ref, status: 'pending' }]);
  await assert.rejects(client.send(first), /No active mailbox connection/);
  assert.deepEqual(box.inbox(), []);
  assert.throws(() => box.decide(ref.thread, 'whatsapp', 'accept'), /cannot be changed/);
  box.decide(ref.thread, ref.channel, 'accept');
  await client.send(first);
  await client.send(first);
  await assert.rejects(client.send({ ...first, body: 'Different text' }), /Conflicting message identifier/);
  assert.equal(box.delivered(first.id, 'email'), true);
  assert.deepEqual(box.inbox(), [first]);

  const external = smtpTransport(box.smtpPort, samAddress, samSecret);
  const replyId = randomUUID();
  const reply = {
    from: `Sam <${samAddress}>`, to: `Alex <${alexAddress}>`, messageId: `<${replyId}@mail-client.test>`,
    inReplyTo: wireMessageId(first.id), references: wireMessageId(first.id), text: 'Confirmed for Saturday.',
  };
  await external.sendMail(reply);
  await external.sendMail(reply);
  await assert.rejects(external.sendMail({ ...reply, text: 'Changed confirmation' }), /Conflicting message identifier/);
  const [deliveredReply] = box.replies(first.thread, 'email');
  assert.equal(deliveredReply.from, samAddress);
  assert.equal(deliveredReply.to, alexAddress);
  assert.equal(deliveredReply.body.trimEnd(), reply.text);
  assert.equal(box.replies(first.thread, 'email').length, 1);
  assert.deepEqual(box.replies(first.thread, 'whatsapp'), []);
  assert.deepEqual(box.replies(randomUUID(), 'email'), []);
  assert.equal(box.delivered(deliveredReply.id, 'email'), false);

  const confirmation = { ...first, id: randomUUID(), body: 'Thanks, Saturday confirmed.' };
  await assert.rejects(client.send(confirmation), /Review the latest reply/);
  const approvedConfirmation = { ...confirmation, reviewedReply: deliveredReply.id };
  await client.send(approvedConfirmation);
  assert.deepEqual(box.inbox(), [first, deliveredReply, confirmation]);
  await box.reply(first.thread, 'email', 'See you then.');
  const latest = box.replies(first.thread, 'email').at(-1)!;
  assert.equal(latest.body, 'See you then.');
  await assert.rejects(client.send({ ...confirmation, id: randomUUID(), reviewedReply: deliveredReply.id }),
    /Review the latest reply/);
  await assert.rejects(client.send({ ...confirmation, reviewedReply: latest.id }), /Conflicting message identifier/);

  assert.equal(box.connection('close', ref).status, 'withdrawn');
  await client.send(approvedConfirmation);
  await external.sendMail(reply);
  await assert.rejects(client.send({ ...confirmation, id: randomUUID(), reviewedReply: latest.id }), /No active mailbox connection/);
  await assert.rejects(external.sendMail({ ...reply, messageId: `<${randomUUID()}@mail-client.test>` }), /No active mailbox connection/);
  await assert.rejects(box.reply(first.thread, 'email', 'Closed convenience reply'),
    new Error('No active mailbox connection'));
  assert.deepEqual(box.replies(ref.thread, ref.channel), []);
  assert.deepEqual(box.inbox(), [first, deliveredReply, confirmation, latest]);
});

test('SMTP declines unauthorized routes, ambiguous threads, and unsupported email', async (t) => {
  const db = new DatabaseSync(':memory:');
  const box = await mailbox(db, 0, alexSecret, samSecret);
  t.after(async () => { await box.close(); db.close(); });
  const client = mailClient(box.smtpPort, 1, alexSecret);
  const first = invitation('email');
  const second = invitation('email');
  for (const message of [first, second]) {
    box.connection('invite', connectionFor(message));
    box.decide(message.thread, message.channel, 'accept');
  }
  await client.send(first);
  await client.send(second);
  const external = smtpTransport(box.smtpPort, samAddress, samSecret);
  const root = wireMessageId(first.id);
  const valid = { from: samAddress, to: alexAddress, inReplyTo: root, text: 'Manual reply.' };
  const rejections: Array<[string, SendMailOptions]> = [
    ['outside recipient', { to: 'someone@example.org' }],
    ['mixed SMTP recipients', { envelope: { from: samAddress, to: [alexAddress, 'someone@example.org'] } }],
    ['ambiguous visible recipient', { to: [alexAddress, 'someone@example.org'], envelope: { from: samAddress, to: alexAddress } }],
    ['sender impersonation', { from: alexAddress, envelope: { from: samAddress, to: alexAddress } }],
    ['multiple visible senders', { from: `${samAddress}, someone@example.org`, envelope: { from: samAddress, to: alexAddress } }],
    ['null bounce sender', { envelope: { from: '', to: alexAddress } }],
    ['cc', { cc: 'someone@example.org', envelope: { from: samAddress, to: alexAddress } }],
    ['different reply-to', { replyTo: 'someone@example.org' }],
    ['automatic response', { headers: { 'Auto-Submitted': 'auto-replied' } }],
    ['attachment', { attachments: [{ filename: 'test.txt', content: 'Synthetic attachment' }] }],
    ['HTML alternative', { html: '<p>Manual reply.</p>' }],
    ['message without thread', { inReplyTo: undefined }],
    ['unknown thread', { inReplyTo: wireMessageId(randomUUID()) }],
    ['ambiguous thread', { references: [wireMessageId(second.id), root] }],
    ['message too large', { text: 'a'.repeat(20_000) }],
  ];
  for (const [label, invalid] of rejections) {
    await assert.rejects(external.sendMail({ ...valid, ...invalid }), (error: unknown) => {
      assert.ok(error instanceof Error, label);
      assert.match(error.message, /\b(?:550|552)\b/, label);
      return true;
    });
  }
  await assert.rejects(smtpTransport(box.smtpPort, samAddress, alexSecret).sendMail(valid), /Invalid local SMTP credentials/);
  await assert.rejects(smtpTransport(box.smtpPort, alexAddress, alexSecret).sendMail(valid), /Invalid local SMTP sender/);
  await assert.rejects(box.reply(randomUUID(), 'email', 'Missing invitation'), /unknown conversation/);
  assert.deepEqual(box.inbox(), [first, second]);
  assert.deepEqual(box.replies(first.thread, 'email'), []);
  assert.deepEqual(box.replies(second.thread, 'email'), []);
});

test('the simulated WhatsApp lane uses the authenticated peer contract and separate threads', async (t) => {
  const db = new DatabaseSync(':memory:');
  const box = await mailbox(db, 0, alexSecret);
  t.after(async () => { await box.close(); db.close(); });
  let substitute = false;
  const peer = createServer(async (req, res) => {
    if (req.method !== 'POST' || req.headers.authorization !== `Bearer ${alexSecret}`) {
      res.writeHead(401).end();
      return;
    }
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    try {
      if (req.url === '/peer/connection') {
        assert.deepEqual(Object.keys(body).sort(), ['operation', 'ref']);
        const link = box.connection(body.operation, body.ref);
        res.end(JSON.stringify(substitute ? { ...link, channel: 'email' } : link));
      } else if (req.url === '/peer/send') {
        box.receiveSimulated(body);
        res.writeHead(204).end();
      } else if (req.url === '/peer/status') {
        res.end(JSON.stringify(box.delivered(body.id, body.channel)));
      } else if (req.url === '/peer') {
        res.end(JSON.stringify(box.replies(body.thread, body.channel)));
      } else {
        res.writeHead(404).end();
      }
    } catch {
      res.writeHead(400).end();
    }
  });
  peer.listen(0, '127.0.0.1');
  await once(peer, 'listening');
  t.after(() => new Promise<void>((resolve) => peer.close(() => resolve())));
  const port = (peer.address() as AddressInfo).port;
  const client = mailClient(box.smtpPort, port, alexSecret);
  const first = invitation('whatsapp');
  const ref = connectionFor(first);
  assert.equal(await client.delivered(first.id, 'whatsapp'), false);
  await assert.rejects(mailClient(box.smtpPort, port, 'wrong').connection('invite', ref));
  assert.deepEqual(box.connections(), []);
  assert.deepEqual(await client.connection('invite', ref), { ...ref, status: 'pending' });
  assert.deepEqual(await client.connection('invite', ref), { ...ref, status: 'pending' });
  await assert.rejects(client.connection('invite', { ...ref, body: 'Task text' } as MailRef));
  await assert.rejects(client.send(first));
  assert.deepEqual(box.inbox(), []);
  substitute = true;
  await assert.rejects(client.connection('check', ref), /Invalid mailbox connection status/);
  substitute = false;
  box.decide(ref.thread, ref.channel, 'accept');
  assert.deepEqual(await client.connection('check', ref), { ...ref, status: 'connected' });
  await client.send(first);
  await client.send(first);
  await assert.rejects(client.send({ ...first, body: 'Changed invitation' }));
  await assert.rejects(mailClient(box.smtpPort, port, 'wrong').send(first));
  assert.equal(await client.delivered(first.id, 'whatsapp'), true);
  assert.equal(await client.delivered(first.id, 'email'), false);
  assert.deepEqual(box.inbox(), [first]);
  await assert.rejects(box.reply(first.thread, 'email', 'Wrong channel'));
  await box.reply(first.thread, 'whatsapp', 'Confirmed through the simulator.');
  const replies = await client.replies(first.thread, 'whatsapp');
  assert.deepEqual(replies, box.replies(first.thread, 'whatsapp'));
  assert.equal(replies.length, 1);
  assert.equal(replies[0].body, 'Confirmed through the simulator.');
  assert.deepEqual(await client.replies(first.thread, 'email'), []);
  assert.deepEqual(await client.replies(randomUUID(), 'whatsapp'), []);
  assert.deepEqual(box.inbox(), [first, ...replies]);
  box.decide(ref.thread, ref.channel, 'disconnect');
  assert.deepEqual(await client.connection('check', ref), { ...ref, status: 'withdrawn' });
  await assert.rejects(box.reply(first.thread, 'whatsapp', 'This arrived after closure.'), /No active mailbox connection/);
  assert.deepEqual(await client.replies(first.thread, 'whatsapp'), []);
  assert.deepEqual(box.inbox(), [first, ...replies]);
});

test('mail consent and terminal states survive restart without reopening a thread', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const directory = mkdtempSync(join(tmpdir(), 'planetary-mail-consent-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'mail.sqlite');
  const pending = connectionFor(invitation('email'), now + 5_000);
  const active = invitation('whatsapp');
  const activeRef = connectionFor(active, now + 10_000);
  const declined = connectionFor(invitation('email'));
  const reordered = connectionFor(invitation('whatsapp'));
  const remoteReply = randomUUID();
  {
    const db = new DatabaseSync(path);
    const box = await mailbox(db, 0, alexSecret, samSecret);
    try {
      box.connection('invite', pending);
      box.connection('invite', activeRef);
      assert.deepEqual(box.connection('close', reordered), { ...reordered, status: 'withdrawn' });
      box.decide(activeRef.thread, activeRef.channel, 'accept');
      box.receiveSimulated(active);
      await box.reply(activeRef.thread, activeRef.channel, 'A saved reply', remoteReply);
      box.connection('invite', declined);
      box.decide(declined.thread, declined.channel, 'decline');
      assert.throws(() => box.connection('invite', { ...activeRef, expires: activeRef.expires + 1 }), /expiry/);
      assert.throws(() => box.connection('invite', { ...reordered, note: 'Task text' } as MailRef), /Invalid mailbox/);
      assert.throws(() => box.connection('invite', { ...pending, thread: randomUUID(), expires: now + 1_800_001 }), /expiry/);
    } finally { await box.close(); db.close(); }
  }
  const db = new DatabaseSync(path);
  const box = await mailbox(db, 0, alexSecret, samSecret);
  t.after(async () => { await box.close(); db.close(); });
  assert.equal(box.connection('invite', reordered).status, 'withdrawn');
  assert.equal(box.connection('invite', declined).status, 'declined');
  assert.equal(box.connection('close', declined).status, 'declined');
  assert.throws(() => box.decide(reordered.thread, reordered.channel, 'accept'), /cannot be changed/);
  assert.throws(() => box.decide(declined.thread, declined.channel, 'accept'), /cannot be changed/);
  assert.equal(box.connection('check', activeRef).status, 'connected');
  assert.equal(box.connection('check', { ...activeRef, channel: 'email' }).status, 'withdrawn');
  assert.deepEqual(box.connections(), [{ ...pending, status: 'pending' }, { ...activeRef, status: 'connected' }]);

  now += 10_000;
  await assert.rejects(box.reply(activeRef.thread, activeRef.channel, 'A new reply'), /No active mailbox connection/);
  await assert.rejects(box.reply(activeRef.thread, activeRef.channel, 'A saved reply', remoteReply), /No active mailbox connection/);
  assert.equal(box.connection('invite', activeRef).status, 'expired');
  assert.equal(box.connection('check', pending).status, 'expired');
  assert.throws(() => box.decide(pending.thread, pending.channel, 'accept'), /cannot be changed/);
  assert.deepEqual(box.connections(), []);
  assert.deepEqual(box.replies(activeRef.thread, activeRef.channel), []);
  assert.equal(box.inbox()[1].body, 'A saved reply');
});

test('pre-consent mail stays local and cannot be reopened by reusing its thread ID', async t => {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE c_channel_messages (
    message_id TEXT, wire_id TEXT, thread_id TEXT, channel TEXT, sender TEXT, recipient TEXT, body TEXT
  )`);
  const root = invitation('email');
  const insert = db.prepare('INSERT INTO c_channel_messages VALUES (?,?,?,?,?,?,?)');
  insert.run(root.id, wireMessageId(root.id), root.id, 'email', alexAddress, samAddress, root.body);
  const reply = randomUUID();
  insert.run(reply, wireMessageId(reply), root.id, 'email', samAddress, alexAddress, 'Legacy reply');
  const box = await mailbox(db, 0, alexSecret, samSecret);
  t.after(async () => { await box.close(); db.close(); });
  assert.equal(box.connection('invite', connectionFor(root)).status, 'withdrawn');
  assert.deepEqual(box.connections(), []);
  assert.deepEqual(box.replies(root.thread, root.channel), []);
  assert.equal(box.inbox()[1].body, 'Legacy reply');
});
