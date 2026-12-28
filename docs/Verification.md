# Replay one public transaction.

At 2026-12-28T16:18:13+00:00, slot 487059947, the selected transfer involved account 3tcfMsDoeCcd7mdFgpTZnPWt5Nh5L42treXxsYkZsm9H. This case contains a single historical transaction without current balances. Inspect the inner instructions and compare source and destination.

In plyra-engine with Node 22, run node --test and node cli/report.js. Compare parsed, links, programs and evidence with the historical case export. To replay your own export use node cli/report.js plyra.json. The engine recomputes results from rows.
