# Plyra Engine 1.2.0

Read-only Solana account exposure analysis. Node 22, no dependencies. Run from this directory.

    node --test
    node benchmarks/compare.js
    node cli/report.js examples/window.json
    node cli/report.js
    node cli/report.js path/to/plyra.json

The default fixture is one finalized mainnet transaction. Open examples/mainnet.json and look up rows[0].sig on Solana Explorer. Compare the parsed transfer endpoints to links and evidence. The fixture has no current asset snapshot. See docs/Verification.md.

Browser and CLI import src/engine.js. Input requires a Solana address and up to 100 rows of {sig, tx} with getTransaction jsonParsed results or {sig, status}. Optional assets contain mint, raw amount and decimals. An export includes raw data. Do not commit personal exports.

See docs/Methodology.md and docs/Limitations.md. No identity inference, private execution or custody.
## 1.2 additions

Run node benchmarks/dataset.js for the frozen multi-account comparison. One observation per address, with shared transactions allowed. First five distinct successful fee payers from each of five program or mint feeds, then two low-history token accounts (1–10 signatures) and four additional controls with at least 100 signatures at lookup. Activity controls were added when low-history selection was sparse. Program mentions are not user classifications. Reference results only cover direct transfer endpoints. Owner metadata matches have no independent labels.

Import compare from src/diff.js to recompute two same-address exports. A new endpoint means present only in the second window. Asset comparison requires complete snapshots. Cost estimates assume equal request prices and a 30-day month.

