# Plyra Engine 1.1.0

Read-only Solana account exposure analysis. Node 22, no dependencies. Run from this directory.

    node --test
    node benchmarks/compare.js
    node cli/report.js examples/window.json
    node cli/report.js
    node cli/report.js path/to/plyra.json

The default fixture is one finalized mainnet transaction. Open examples/mainnet.json and look up rows[0].sig on Solana Explorer. Compare the parsed transfer endpoints to links and evidence. The fixture has no current asset snapshot. See docs/Verification.md.

Browser and CLI import src/engine.js. Input requires a Solana address and up to 100 rows of {sig, tx} with getTransaction jsonParsed results or {sig, status}. Optional assets contain mint, raw amount and decimals. An export includes raw data. Do not commit personal exports.

See docs/Methodology.md and docs/Limitations.md. No identity inference, private execution or custody.