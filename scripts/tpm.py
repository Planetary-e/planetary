"""One Linux TPM seal or unseal operation. Only binary data on private pipes."""
from contextlib import ExitStack
import sys

from tpm2_pytss import (
    ESAPI, ESYS_TR, TPM2_ALG, TPM2_SE, TPM2B_PRIVATE, TPM2B_PUBLIC,
    TPM2B_SENSITIVE_CREATE, TPMA_SESSION, TPMT_SYM_DEF,
)


def transform(tpm, request):
    if not (1 < len(request) <= 4096):
        raise ValueError()
    operation, payload = request[0], request[1:]
    with ExitStack() as stack:
        # Recreate a transient parent. No persistent handles or hierarchy changes.
        template = TPM2B_PUBLIC.parse("ecc256:aes128cfb",
            objectAttributes="fixedtpm|fixedparent|sensitivedataorigin|userwithauth|restricted|decrypt|noda")
        parent, *_ = tpm.create_primary(None, template, ESYS_TR.OWNER)
        stack.callback(tpm.flush_context, parent)
        symmetric = TPMT_SYM_DEF(algorithm=TPM2_ALG.AES)
        symmetric.keyBits.aes = 128
        symmetric.mode.aes = TPM2_ALG.CFB
        session = tpm.start_auth_session(parent, ESYS_TR.NONE, TPM2_SE.HMAC, symmetric, TPM2_ALG.SHA256)
        stack.callback(tpm.flush_context, session)
        flags = TPMA_SESSION.CONTINUESESSION
        if operation == 1 and len(payload) == 32:
            tpm.trsess_set_attributes(session, flags | TPMA_SESSION.DECRYPT)
            secret = TPM2B_SENSITIVE_CREATE()
            secret.sensitive.data = payload
            child = TPM2B_PUBLIC.parse("keyedhash",
                objectAttributes="fixedtpm|fixedparent|userwithauth|noda")
            private, public, *_ = tpm.create(parent, secret, child, session1=session)
            return private.marshal() + public.marshal()
        if operation != 2:
            raise ValueError()
        private, offset = TPM2B_PRIVATE.unmarshal(payload)
        public, size = TPM2B_PUBLIC.unmarshal(payload[offset:])
        if offset + size != len(payload):
            raise ValueError()
        handle = tpm.load(parent, private, public)
        stack.callback(tpm.flush_context, handle)
        tpm.trsess_set_attributes(session, flags | TPMA_SESSION.ENCRYPT)
        key = bytes(tpm.unseal(handle, session1=session))
        if len(key) != 32:
            raise ValueError()
        return key


if __name__ == "__main__":
    try:
        # Never use the default TCTI search or ambient simulator configuration.
        with ESAPI("device:/dev/tpmrm0") as device:
            result = transform(device, sys.stdin.buffer.read(4097))
        sys.stdout.buffer.write(result)
    except Exception:
        sys.exit(1)
