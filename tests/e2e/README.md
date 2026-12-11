# Browser E2E

This suite complements the Go HTTP, rendering, watcher and daemon tests with
checks of the real browser experience. It does not require an AI model by default.

## Run locally

Use Node.js 24.8+ (or Node.js 22.22.3+) and the Go version pinned in
the root mise configuration. From the repository root:

```sh
mise run build
cd tests/e2e
npm install # bootstrap only; commit the generated package-lock.json
npm test
```

Once the lockfile is committed, use `npm ci` instead. The first run may
download a browser. On Linux follow the e2e CLI's browser dependency instructions.

The runner starts the just-built mado on loopback and serves a temporary copy
of synthetic fixtures. It reads the process's actual URL and rejects port
collisions. Set MADO_E2E_PORT to an unused port if needed; keep the same
port for replay comparisons. It cleans up its processes and files on failure.

The deterministic suite covers initial rendering, relative link navigation,
and file changes reaching the DOM via SSE without a page navigation.
The live test waits for SSE response headers before modifying the file.

## Optional AI experiment (not a release gate)

Create the ignored model.local.ts next to the config, following the model
provider instructions for e2e 0.25.0. Export only the agents configuration.
For example, after installing a compatible version of the AI SDK locally:

```ts
import { gateway } from 'ai';
export default {
  agents: { default: { model: gateway(process.env.MADO_E2E_MODEL!) } },
};
```

Set model ID and credentials in your environment. Never serve real documents.

```sh
npm run test:ai
npm run test:ai
npm run test:ai -- --no-cache
```

Record wall time, calls, tokens, cache status and result. Keep the name,
instruction, target and initial state unchanged. To compare UI variations and
regressions, temporarily change the synthetic link label (keep the destination)
or the destination heading (keep the assertion), then restore the files.
The same deterministic heading assertion applies to both methods.
Do not use --strict-cache as a zero-model-call guarantee in 0.25.0:
a missing recording may run live.

## CI

Build the checked-out commit, install from the lockfile, then run npm test.
Keep AI experiments out of blocking checks. Do not commit secrets, traces,
or replay caches. The lockfile and pinned API verification are pending.
