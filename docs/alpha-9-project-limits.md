# Optional project limits on Mac

Open a project, choose **Actions → Project limits** and enter only the limits you want. Blank leaves a resource uncapped. Zero stops new attempts. **Save limits** sets totals for the project, including prior usage recorded on this device. Increase a total to extend it. Changes affect the next operation. Existing approval, expiry, cancellation and stalled-work protections still apply.

Try a fictional project with two local AI calls. A task needing more calls pauses at the next request. Extend the total, then choose **Resume** on scheduled work. The last reviewed checkpoint survives an app restart. An unfinished step starts over and uses additional calls. In a live conversation, resend the request after extending its limit. **Pause after each local work step** adds a review point between scheduled steps. It never approves a search, message or provider.

## What counts

- Project chat, specialists, automatic project role checks and scheduled local work share one call count. Attempts count before handoff, even on failure. Separate model setup, account discovery, research simulations and other applications are outside this meter.
- Reported input and output tokens count after each reply. A final call can exceed the threshold. Missing usage stops further model requests under a token limit. Removing that limit explicitly accepts this uncertainty.
- Active minutes sum model requests, web searches and email delivery attempts. They exclude loading models, scheduling delays and waiting for owner approval. Expiry signals cancellation. A provider may still finish a submitted request. If the app crashes during capped work, it reserves the remaining minutes until the owner extends the limit. Time and token controls serialize operations. The independent single-operation option also prevents overlap.
- Web searches and emails count attempts. Recipient counts deduplicate addresses within the project's active contact window. The device retains only a salted fingerprint for this accounting, at most seven days and no longer than the action's retention window. After expiry the same address counts again. Removing a result never refunds a dispatch. An uncertain email handoff still requires manual review.
- **Block off-device AI** denies project inference through ChatGPT and personal servers. Provider prices, plan balances and charges cannot be independently guaranteed. There is no monetary cap or paid fallback. Use this switch and set web and email limits to zero to block those operations.

The [meter](../src/eight/project-budget.ts) lives in the encrypted execution queue. Counts start with this version, survive ordinary app restarts and are local to the Mac. Erasure and backup restoration clear the queue. Review controls after recovery. No new resource authority extends to other devices, participants or Resonance.

## Reproduce

Run `npm run build` and `node --experimental-transform-types --test tests/eight-execution.cases.ts tests/eight-node.cases.ts` with localhost access and Playwright Chromium available via its cache or `CHROMIUM_PATH`. The tests use fictional projects, simulated inference, a loopback mail exchange and the Mac web interface in Chromium. They exercise the shared dispatcher, scheduled checkpoints, stale settings, consent, crash recovery and browser restart. Native WebKit, actual provider billing and human usability require separate validation.
