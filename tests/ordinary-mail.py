"""Only standard mail operations. No Planetary code, URLs or reply headers."""
import json
import mailbox
import smtplib
import sys
from email import policy
from email.message import EmailMessage
from email.parser import BytesParser
from email.utils import make_msgid

config = json.load(sys.stdin)
incoming = mailbox.Maildir(config["inbox"], create=False,
    factory=lambda f: BytesParser(policy=policy.default).parse(f))
msg = EmailMessage()
msg["From"] = config["address"]
msg["Message-ID"] = config.get("id") or make_msgid(domain="fixture.invalid")
if "root" in config:
    msg["To"] = config["root"]
    msg["Subject"] = "Workshop"
else:
    original, = list(incoming)
    assert original["From"] == "alex@example.test"
    assert "http" not in original.get_content()
    assert "optional" in original.get_content()
    msg["To"] = original["From"]
    msg["Subject"] = "Re: " + original["Subject"]
    msg["In-Reply-To"] = original["Message-ID"]
    msg["References"] = original["Message-ID"]
msg.set_content(config["body"])
with smtplib.SMTP("127.0.0.1", config["port"], timeout=5) as smtp:
    smtp.login(config["address"], config["password"])
    try:
        smtp.send_message(msg)
    except smtplib.SMTPDataError as exc:
        if exc.smtp_code == 550 and b"No active mailbox connection" in exc.smtp_error:
            sys.exit(23)
        raise
