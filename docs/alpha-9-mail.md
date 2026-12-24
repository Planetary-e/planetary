# Email participation on the Mac

The personal workspace can associate a direct email reply with one accepted project message. The other person only needs ordinary email. Planetary neither signs into the inbox nor watches it. Use fictional material and a controlled test relay. No real contacts are needed for the automated check.

## Configure a test account

1. Leave mail off unless you have an authorized test relay and test recipients. For any previous setup, disable dispatch by removing `outreach.json` from the runtime directory. Revoke the old relay credential and remove any remaining plaintext copies. Planetary rejects settings containing a password and does not migrate secrets automatically.
2. In **Keychain Access** on the Mac, select the local login keychain and create a generic password item. For the example below, use item name `org.planetary-e.owner.preview.smtp.relay.example.test` and account `alex`. The item name must end with the exact lowercase SMTP host. The account must match `user`. Enter a dedicated, revocable SMTP test password in the secure field. Keep access confirmation enabled. Never place the password in a command, configuration file, chat or the repository. Review the [item access controls](https://support.apple.com/en-mt/guide/keychain-access/kyca1085/mac) in Keychain Access.
3. In the personal node directory `~/Library/Application Support/Planetary/Personal Node/`, create a private regular file named `outreach.json`, owned by your Mac account and readable and writable only by you (mode 0600). Include exactly these fields. Replace the fictional examples only with authorized test settings.

```json
{
  "host": "relay.example.test",
  "from": "alex@example.test",
  "user": "alex",
  "recipients": ["sam@example.test"]
}
```

The relay must support implicit TLS on port 465 with a trusted certificate. The service runs the macOS `security` utility without a shell to look up that single generic password at dispatch. Expect a possible macOS prompt. Approve only an expected lookup and avoid granting permanent access to the utility. The credential passes through a private pipe into process memory. This relies on a trusted local user session and does not provide app-exclusive access. A missing or denied credential stops the send. After lookup, Planetary rechecks the settings, deadline and project. A failure during SMTP handoff can leave delivery uncertain. Investigate it before sending again. Planetary never retries automatically. Removing the settings file disables new dispatch. Delete the Keychain item and revoke the relay credential to retire access.

## Exchange a reply

1. Open a personal project, choose **Actions → Email**, review the exact message and recipient, then send. In the invitation explain the purpose, who will see the reply, the retention time and how to decline or withdraw. Ask separately for permission to retain a reply, retain an attachment or ask one more question. Offer to return the result by email. No account or app installation is required.
2. Check for new mail in your usual mail client. Inspect the sender, participants, permission and quoted content there. Export one direct plain-text reply as an `.eml` file. Do this only when authorized to review it locally. Under the original accepted message choose **Review a reply**. The private service checks the project revision, sender, recipient and exact parent message ID. A subject match alone is insufficient. Headers can be forged. Verify uncertain attribution independently and leave unclear cases outside Planetary.
3. **Discard** leaves the preview unsaved. Save the reply only with permission. The optional text attachment needs its own checkbox. A correction replaces the response to that message and invalidates outstanding invitations and pending sends to this address in this project. A fresh invitation allows **Write follow-up** once. The recipient stays fixed. Review the new text and use the ordinary send approval. Check the mailbox for a change of mind before authorizing a follow-up.
4. Use **They declined** or **They withdrew** to end participation. For unsupported mail or an off-channel withdrawal, use **End participation** immediately without importing anything. This clears retained replies and attachments for this address in this project, cancels queued sends to it and suppresses further project contact through the remaining local retention period. It cannot recall mail in transit or delete external copies. Honor the withdrawal beyond that period by removing the address from the relay settings.

The encrypted device queue holds the saved text, optional attachment, routing identifiers and replay checks until the original project action expires, at most seven days. Follow-ups inherit that deadline. Removal of an ended action retains only a project and address suppression hash until expiry. Portable backups exclude the queue. Restoring a backup clears the queue including local suppression records. The original mail and exported file remain under the owner's separate control. Reply content does not enter model prompts, learning, reports or automatic outreach.

## Limits and checks

One file up to 48 KiB, one plain-text body up to 4096 bytes and at most one optional UTF-8 `.txt` attachment up to 4096 bytes. No HTML, nested messages or outgoing attachments. Recognized forwards, group replies, automatic replies, ambiguous headers, inconsistent thread history and duplicate message identifiers are refused. Detection is conservative and incomplete. Some legitimate clients rewrite identifiers or add HTML and will need ordinary mail handling. Refusal and permission judgments remain with the owner. Replies cannot stop scheduled emails until the owner acts.

Run the following from the repository with dependencies and Playwright Chromium installed.

```sh
npx --no-install vite build web
node --experimental-transform-types --test tests/eight-mail.cases.ts tests/eight-execution.cases.ts
```

The tests use a credential double, local test SMTP, a synthetic exported reply and an isolated browser. Live Keychain dialogs, remote relay acceptance, real inboxes and human participation remain unverified.
