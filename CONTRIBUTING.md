# Contributing to LarpCity Log & Crash Doctor

Contributions are welcome! The highest-impact contributions are:

1. **New diagnostic rules** in `src/analyzer.js` backed by real LarpCity log lines and official docs.
2. **Unit tests** in `tests/analyzer.test.mjs` covering any new rule or edge case.
3. **Anonymized sample logs** (make sure no usernames or personal paths remain).

## Running tests

```bash
npm test
```

All PRs should keep `npm test` passing with zero external runtime dependencies.
