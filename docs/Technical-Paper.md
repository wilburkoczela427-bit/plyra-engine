# Measuring Observable Financial Exposure on Solana

## 01 · Abstract — What does sharing a key reveal?

Plyra measures what a reader can reconstruct from a bounded Solana history. It separates the availability of a public record from the decision to associate that record with a profile. There is no identity classifier or anonymity score.

## 02 · Problem — A concrete decision

Before posting a donation address, check recurring counterparties, visible balances and timing. Inspect each signature before drawing a conclusion. A new address can still be linked through future funding.

## 03 · Threat model — Observer and limits

An observer knows one address and can call public RPC methods. They have no privileged labels or private keys. A provider may omit records. Neither the engine nor the gateway can certify completeness. The host controls delivered JavaScript.

## 04 · Data model — Inputs and sampling

Read the latest 20, 50 or 100 signatures referencing the key. Resolve transactions with jsonParsed. Inspect outer and inner instructions. Native and token balance snapshots are separate reads. An owner query can miss transfers where only the token account appears.

## 05 · Graph — Evidence for each edge

A parsed System or SPL transfer connects two distinct endpoints. Direct matching takes priority. Otherwise pre/post token balances must identify the query as owner on exactly one side without conflicting metadata. One-sided metadata is weaker evidence. Counterparties stay at account level. Co-occurrence creates no edge.

## 06 · Metrics — Define the denominators

C = readable successful envelopes / requested records. D = instructions with a parsed type / observed instructions. D includes non-transfers. For peer i, nᵢ counts distinct signatures. R = peers with nᵢ ≥ 2 / all peers. H = Σ(nᵢ / Σnⱼ)². T = largest UTC hour bin / timed records. Empty denominators are undefined. A single peer yields H = 1 even with one record.

## 07 · Algorithm — One pass over observed instructions

Reject duplicate signatures and failed envelopes. Resolve account indices. Record invoked programs. Filter supported transfers. Group peer–signature pairs into sets, then sort by distinct count. Time bins use block time in UTC. A window below 20 timed records or one day receives a caution, a display heuristic without statistical calibration.

## 08 · Evaluation — Nine finalized transactions

A Token-2022 account has six signatures with one endpoint and three with another. R = 2/2. H = (6/9)² + (3/9)² ≈ 0.556. Of 124 observed instructions, 91 have a parsed type. All nine records fall within one UTC hour, too little evidence to infer a routine.

## 09 · Limitations — When the report can mislead

A pool or router can concentrate activity. A token account may change ownership. A high concentration says nothing about intent. Unknown instructions, missing details and rate limits can hide edges. Amounts are base units. Large numeric fields from JSON can lose precision.

## 10 · Reproduction — Check every claim

Use Node 22 in the engine directory. Run node --test, then node cli/report.js examples/window.json and node benchmarks/compare.js. Compare endpoint and signature sets, not just counts. Tabulate only matching transfer instructions. The fixture is selected and does not estimate population accuracy.