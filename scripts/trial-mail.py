"""Small, offline rehearsal client. Reads Maildir and sends plain text over SMTP."""
import json
import mailbox
import smtplib
import sys
from email import policy
from email.message import EmailMessage
from email.parser import BytesParser
from email.utils import make_msgid
from pathlib import Path


def messages(folder):
    box = mailbox.Maildir(folder, create=False,
                          factory=lambda f: BytesParser(policy=policy.default).parse(f))
    return list(box)


def read(folder):
    items = messages(folder)
    for item in items:
        print("\n--- Message ---")
        print("".join(c if c.isprintable() or c == "\n" else " " for c in item.get_content()))
    if not items:
        print("No messages yet.")
    return items


def deliver(profile, body, *, parent=None, identifier=None):
    msg = EmailMessage()
    msg["From"] = profile.get("address", "alex@example.test")
    msg["To"] = "alex@example.test" if parent else "sam@example.test"
    msg["Message-ID"] = identifier or make_msgid(domain="fixture.invalid")
    msg["Subject"] = "Re: Workshop" if parent else "Workshop"
    if parent:
        msg["In-Reply-To"] = msg["References"] = parent
    msg.set_content(body)
    with smtplib.SMTP("127.0.0.1", profile["port"], timeout=5) as smtp:
        smtp.login(msg["From"], profile["password"])
        smtp.send_message(msg)


def private_check():
    # The user keeps the actual requirement in mind. No private text enters
    # the outgoing message, Maildir or an argument to another process.
    print("Check privately. Think of one requirement for every option you support.")
    rule = input("Type need, avoid, or checked if you already verified everything. ").strip()
    if rule == "checked":
        return True
    if rule in ("need", "avoid"):
        fact = input("For every supported option, is it present, absent or unknown? ").strip()
        if (rule, fact) in (("need", "present"), ("avoid", "absent")):
            return input("All other requirements verified? Type yes to continue. ").strip() == "yes"
        if fact in ("present", "absent"):
            print("Conflicts with your requirement.")
        else:
            print("Unverified.")
    return False


def compose(root, action, profile, parent=None, identifier=None):
    marker = root / (action + ".attempted")
    if marker.exists():
        print("Already attempted. Check with the facilitator before doing anything else.")
        return
    if action == "withdraw":
        body = "I withdraw my contribution. Please stop."
    elif action == "decision":
        body = input("After checking both permissions, enter only the chosen letter for Lee or leave blank. ").strip()
        if body not in ("A", "B", "C", "D"):
            return
    else:
        body = input("Write one line of fictional mail or leave blank to cancel. ").strip()
    if body.lower().startswith("i checked and support ") and not private_check():
        print("Approval cancelled. Nothing sent. You can reply separately with I decline.")
        return
    if not body or input(f"{action} · {body}\nType send to approve. ") != "send":
        return
    if action == "decision" and any(len(messages(root / name)) != 1 for name in ("lee", "sam")):
        print("A reply changed. Leave unresolved.")
        return
    # Don't duplicate a request after a dropped SMTP acknowledgement.
    marker.touch(mode=0o600, exist_ok=False)
    try:
        deliver(profile, body, parent=parent, identifier=identifier)
        print("Sent.")
    except (OSError, smtplib.SMTPException):
        print("Delivery unconfirmed. Stop and tell the facilitator.")


def session(root):
    print("Private test mail · Fictional details only. Type quit to leave.")
    sender = root / "outgoing.json"
    if sender.exists():
        profiles = json.loads(sender.read_text())
        while True:
            action = input("Read, ask Lee, ask Sam, decision or quit? ").strip().lower()
            if action == "quit":
                return
            if action == "read":
                for name in ("lee", "sam"):
                    print(name.title())
                    read(root / name)
            elif action in ("ask lee", "ask sam"):
                contact = profiles[action.split()[1]]
                compose(root, action, contact, identifier=contact["id"])
            elif action == "decision":
                if all(len(read(root / name)) == 1 for name in ("lee", "sam")):
                    compose(root, action, profiles["lee"], identifier=profiles["decision"])
                else:
                    print("Missing or changed replies. Leave unresolved.")
    else:
        profile = json.loads((root / "smtp.json").read_text())
        while True:
            action = input("Read, reply, withdraw or quit? ").strip().lower()
            if action == "quit":
                return
            if action in ("read", "reply", "withdraw"):
                items = read(root / "inbox")
                if action == "read":
                    continue
                parent = items[0] if len(items) == 1 else None
                if len(items) == 2:
                    # Maildir order is arbitrary. Reply to the one child of the root.
                    for original, child in (items, items[::-1]):
                        if (not original["In-Reply-To"] and original["Message-ID"] and
                                child["In-Reply-To"] == original["Message-ID"]):
                            parent = child
                            if action == "reply":
                                action = "revision"
                if parent is not None:
                    if (root / "withdraw.attempted").exists():
                        print("Withdrawal already attempted.")
                        continue
                    compose(root, action, profile, parent=parent["Message-ID"])


if __name__ == "__main__":
    try:
        session(Path(sys.argv[1]))
    except (EOFError, KeyboardInterrupt):
        pass
