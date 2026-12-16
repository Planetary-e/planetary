# Rehearse a private two-machine connection

**Local testing completed. Physical-machine validation is pending.** Use synthetic data, independent runtimes and an authorized private network. The original [local demo](local-network.md) remains loopback-only.

## Prepare and rehearse

Use the same reviewed Planetary revision on each host. Both endpoints currently need compatible Apple silicon hardware, macOS 26+ and a Swift toolchain with a macOS 26 or newer SDK. Read the [device access policy](post-quantum.md#key-custody) with each operator. Each must agree to unattended signing after first unlock. Install the project dependencies and check the Node runtime, its linked OpenSSL library and the separate certificate tool. Run the test suite on each machine before enabling a private route. These commands need no remote peer.

```sh
node -p "process.version + ' / OpenSSL ' + process.versions.openssl"
openssl version
npm run build
npm test
npm run integration
npm run test:hardware
```

Confirm both owners see Apple Secure Enclave as their local key provider when provisioning. The peer cannot verify hardware remotely. Software fixtures and Linux TPM-sealed identities are restricted to loopback. The [cross-OS rehearsal](experiments/EXP-011.md) runs on one Mac. [Hybrid TLS and ML-DSA-65](post-quantum.md) must work on both runtimes. Check clocks on both machines before publishing and pairing. In [EXP-013](experiments/EXP-013.md), a clock 90 seconds ahead made a new one-hour offer appear too long to a peer. New offers last 58 minutes. The two-minute margin is taken at issuance. Receivers still reject an expiry more than one hour ahead and never add grace after expiry. Correct a larger mismatch and withdraw and republish the affected offer. If a node observed expired access, renew consent before continuing. Keep runtime files outside both repositories. Use a fresh private directory for each operator. Never share a private key, runtime, database, launcher URL or browser token.

First run the following in two terminals on one host. Use the same commands on two physical machines only when both operators are ready. For that trial set `ADVISER_IP` in both terminals to the adviser's actual, stable private IPv4 address on the agreed interface. Keep port 5340 free or agree on another dedicated port. The [route validator](../src/peer-route.ts) accepts 127.0.0.1 and private addresses in 10/8, 172.16/12 and 192.168/16. It rejects wildcards, URLs, hostnames and public IPs.

**Organizer terminal**

```sh
export PLANETARY_RUNTIME="$HOME/.planetary-trial/organizer"
export PLANETARY_PORT=5300
ADVISER_IP=127.0.0.1
npm run identity -- init a north
```

**Adviser terminal**

```sh
export PLANETARY_RUNTIME="$HOME/.planetary-trial/adviser"
export PLANETARY_PORT=5310
ADVISER_IP=127.0.0.1
npm run identity -- init b oak
```

Exchange only the printed public certificates. Save the organizer's certificate as `$HOME/organizer-public.pem` on the adviser machine and the adviser's as `$HOME/adviser-public.pem` on the organizer machine. For a single-host rehearsal, the printed paths can be used directly instead. Confirm the full SHA-256 fingerprints through a separate trusted channel. Replace the placeholders below with those verified values. Confirm the roles and intended contact with the other person. A name in one address book is local to that owner.

**Adviser terminal**

```sh
npm run identity -- pin b "$HOME/organizer-public.pem" 'VERIFIED_ORGANIZER_FINGERPRINT' oak 5340 "$ADVISER_IP"
npm run identity -- list b
npm run node -- b --private-network
```

**Organizer terminal**

```sh
npm run identity -- pin a "$HOME/adviser-public.pem" 'VERIFIED_ADVISER_FINGERPRINT' north 5340 "$ADVISER_IP"
npm run identity -- list a
npm run node -- a --private-network
```

Only the adviser accepts incoming peer requests. Limit that port to the intended organizer on the private network. Do not expose it through internet port forwarding. An explicit address in the pin and the launch flag are both needed for non-loopback traffic. The flag applies to all explicitly enrolled private routes on that node. Check the list first. Owner browsers and test mail remain bound to 127.0.0.1. Open each launcher only on its owner's machine. The organizer's test mailbox is a separate synthetic service. It has no access to the peer keys.

Stopping and restarting uses only the launch commands and the same runtime variables. Restart without the private-network flag to work locally with private routes offline. If the adviser cannot bind the enrolled interface, correct the interface or port problem and restart. Planetary never substitutes another address. An address or port change requires a fresh pin at both ends. Close existing collaborations before changing a route where possible.

## Acceptance checks

1. Publish one synthetic offer. Search, invite and accept using the [visit procedure](local-network.md#rehearse-a-visit). Verify that the adviser sees no goal, group size or district before the organizer explicitly releases the task.
2. Stop the adviser before the invitation is delivered. Retry only after it returns. Verify a single pending invitation. Repeat after task delivery. If delivery is uncertain, use the same request's retry control. A receipt check precedes any repeat transmission.
3. Stop the adviser again. Cancel locally. Restart the organizer and verify the stop persisted. The adviser may still have the original information. Reconnect and use **Retry withdrawal**. Verify the adviser can no longer share the old result. A delivered copy cannot be recalled. No background task transmission or automatic withdrawal occurs on reconnection.
4. Keep a second pairing active during the exercise. Verify it retains its own offer, advice and trust. A stale browser action, withdrawn approval or old task reference must not work in a replacement pairing.
5. For a real trial, record only aggregate outcomes, OS and runtime versions, latency and failure categories. Do not capture private addresses, names, credentials, fingerprints, message contents or raw traffic. Stop if certificate verification fails or either operator withdraws permission.

## Recover after key loss

Contact the other operator through a separately verified channel. Ask them to unpin the affected relationship immediately. Someone controlling the original device may still authenticate wherever its keys remain trusted. Both owners should unpin that pairing locally and stop the affected processes before replacing credentials. Keep the original runtime variables in each terminal.

For a missing organizer key with its public certificate still present, the adviser runs `npm run identity -- unpin b oak`. The organizer runs the following commands.

```sh
npm run identity -- unpin a north
npm run identity -- recover a north
```

If the private file still exists, is corrupt, was restored or cannot open on this device, use `rotate` instead of `recover` after unpinning. Observed loss leaves a local marker. Replacing the file alone cannot clear it. For adviser key loss, reverse the roles. If the entire device is lost, use a fresh runtime and `init` on a trusted device. Recovery creates a new credential. It cannot restore absent history, authenticate the human operator or erase a stolen copy.

Exchange the new public certificate, verify both fingerprints independently and repeat the two pin and launch commands. Publish a new offer and obtain fresh connection and task consent. Never send old withdrawal IDs to the replacement pairing. Other workspaces retain their separate keys.

## Evidence and limits

The [complete cross-OS collaboration test](experiments/EXP-012.md) runs on one Mac with `npm run test:visit`. Local fault tests cover [interrupted connections and offline withdrawal](../tests/outage.integration.ts), [committed writes with lost acknowledgments](../tests/delivery.integration.ts), [key loss and re-enrollment](../tests/recovery.integration.ts), [address restrictions](../tests/routes.test.ts) and [hybrid TLS refusal](../tests/auth.integration.ts). These tests use disposable local processes and synthetic identities. They do not measure Wi-Fi reliability, cross-OS interoperability, real device theft, clock skew, large-scale load or internet exposure. Review the [decision](decisions/017-private-routes.md) and [threat model](threat-model.md#private-routes-and-recovery) before a physical trial.
