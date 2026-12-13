# Pitlytic 0.4

Local-first study analytics. Track study sessions with a live timer, then investigate how you actually study: session DNA, before/after comparisons, behavioural fingerprint, time leakage, relationships, anomalies, personal experiments and a longitudinal journey.

No account, no backend, no AI. All data stays in your browser.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run lint       # type check
npm run build      # production build
```

No API keys are needed.

## Docs

- [docs/METRICS.md](docs/METRICS.md): every formula, minimum data and limitation
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): layers, data keys, event types

## Known limitations

- Sessions logged before v0.4 have totals only, so they show "no timeline recorded".
- Experiments can be created, started, completed and recalculated, but not edited.
- Anomaly detection covers session length and daily session frequency only.
- Focus, accomplishment and difficulty are self-reported.
- UI is verified by typecheck and build, not by browser tests.
