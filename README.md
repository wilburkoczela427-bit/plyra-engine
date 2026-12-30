# Plyra Scanner 1.8.0

[Scanner](https://plyra.fun/scanner.html?case=window) · [Signed v1.8.0](https://github.com/wilburkoczela427-bit/plyra-engine/releases/tag/v1.8.0) · [Compare methods](https://plyra.fun/benchmark18.html) · [Developer kit](https://plyra.fun/developers.html)

Before sharing a Solana address, inspect which transfer endpoints appear more than once. Try a [recorded window](https://plyra.fun/read-window.html) without connecting a wallet. A repeated endpoint could be a service. The scanner cannot establish who owns an address.

From this checkout with Node 22, run these commands offline.

~~~sh
cd scanner
node cli.js scan window.json > report.json
node cli.js verify report.json
node cli.js simulate window.json widen
node cli.js bench window.json
node tests.js
~~~

The nine supplied records show two recurring endpoints. A full scan of parsed instructions answers the same three benchmark questions. Timing excludes network calls and human review. [Schema](scanner/schema.json) · [SDK source](scanner/scanner.js) · [Verification](docs/Release.md)

The website and SDK ship as v1.8.0. The embedded analysis engine and original replay kit remain pinned to v1.6.0. The edge now permits direct HTTPS requests on the scanner page as well as the verifier. Sending a live request reveals your address or signatures and IP to the selected provider. Reports can include full public records. Keep personal reports out of issues.

## Plyra Engine 1.6.0

[Official site](https://plyra.fun/) · [X](https://x.com/Plyrafun) · [Signed release](https://github.com/wilburkoczela427-bit/plyra-engine/releases/tag/v1.6.0) · [Tag checks](https://github.com/wilburkoczela427-bit/plyra-engine/actions?query=branch%3Av1.6.0)

**Which counterparties recur before you share a Solana address?** Inspect [nine transactions](https://plyra.fun/explorer.html#window) or check a single inner transfer without depending on the website.

1. [Verify the signed manifest and kit](docs/Release.md). Extract the kit into an empty folder.
2. Run `python3 verify.py --offline` inside the kit, or `python3 replay.py --offline` from this source tree.
3. Expect slot 487059947, raw amount 586662627343, 31 reference records and three control outcomes. [Check another RPC](docs/Replay.md) or [report a disagreement](docs/Reproduction.md).

Run `node benchmarks/tasks.js` to compare raw inner calls against the engine. Nine transfers yield two recurring peers in the fixed window. A full parsed scan also finds the same direct peers in the [benchmark](https://plyra.fun/compare.html). The paired human task is separate.

Maintained by [wilburkoczela427-bit](https://github.com/wilburkoczela427-bit). [Scope, key and contact](https://plyra.fun/contact.html) · [Verification reports](https://plyra.fun/reproduce.html)


[Evidence index](https://plyra.fun/proof.html) · [Release verification](docs/Release.md) · [Take part in Study 02](docs/Fieldwork.md)

Run `python3 case.py` to trace a Token-2022 transfer from its parent instruction to its destination. Add `--live` to check the selected fields against a finalized RPC response.

Read-only Solana account exposure analysis. Node 22, no dependencies. Run from this directory.

    node --test
    node benchmarks/compare.js
    node cli/report.js examples/window.json
    node cli/report.js
    node cli/report.js path/to/plyra.json

The default fixture is one finalized mainnet transaction. Open examples/mainnet.json and look up rows[0].sig on Solana Explorer. Compare the parsed transfer endpoints to links and evidence. The fixture has no current asset snapshot. See docs/Verification.md.

Browser and CLI import src/engine.js. Input requires a Solana address and up to 100 rows of {sig, tx} with getTransaction jsonParsed results or {sig, status}. Optional assets contain mint, raw amount and decimals. An export includes raw data. Do not commit personal exports.

See docs/Methodology.md and docs/Limitations.md. No identity inference, private execution or custody.
## Exposure reports

[Identity](https://plyra.fun/contact.html) · [Comparisons](https://plyra.fun/protocol.json) · [Economics](https://plyra.fun/economics.html) · [Cases](https://plyra.fun/cases.html)

Run node cli/exposure.js examples/window.json or pass your own report JSON. Add --html for portable HTML. Keep exports private. Inspect browser/ for client modules and runtime/ for the gateway, edge and aggregate study logic. Full site production tooling and server configuration remain private.

Run node benchmarks/protocol.js for three offline comparisons. The two RPC captures in examples/mainnet-beta.json and examples/publicnode.json use getTransaction with finalized commitment, jsonParsed and maxSupportedTransactionVersion 1 on 2026-12-29 at 14:30 UTC. The failed.json fixture records a failed transaction selected from 35 Jupiter program signatures.

## 1.2 additions

Run node benchmarks/dataset.js for the frozen multi-account comparison. One observation per address, with shared transactions allowed. First five distinct successful fee payers from each of five program or mint feeds, then two low-history token accounts (1–10 signatures) and four additional controls with at least 100 signatures at lookup. Activity controls were added when low-history selection was sparse. Program mentions are not user classifications. Reference results only cover direct transfer endpoints. Owner metadata matches have no independent labels.

Import compare from src/diff.js to recompute two same-address exports. A new endpoint means present only in the second window. Asset comparison requires complete snapshots. Cost estimates assume equal request prices and a 30-day month.


## Verify

From the extracted root, run node reports.js to regenerate window, diff and owner inputs. python3 reference.py independently reconstructs transaction-local transfer labels from parsed RPC fields. No third-party ground truth. Run python3 verify.py for offline sorted JSON fingerprints or python3 verify.py --live for finalized mainnet comparison. Add --nine for the smaller window. Set SOLANA_RPC_URL to an HTTPS RPC of your choice. Network errors are unknown. No wallet or signatures required.

## Scope and disclosure

The repository contains the engine and frozen public fixtures. It does not ship the website or require a wallet. No transaction construction or signing is supported. Shared RPC metadata can be incomplete. See [limitations](docs/Limitations.md), [security](SECURITY.md), [license](LICENSE) and [changes](CHANGELOG.md). The package is private to prevent accidental npm publication.

For contributions, include synthetic regression data only. Run all checks in .github/workflows/ci.yml before proposing a release.
