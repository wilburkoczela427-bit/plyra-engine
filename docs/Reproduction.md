# Independent verification record

Start with an empty workspace. Pick a signed release and independently pin the public key using the fingerprint in Release.md. Verify the package before executing it. Publish the following fields on a host you control, then link the record from a public issue. Remove private URLs, credentials and non-public wallet data first.

- Date in UTC, reviewer affiliation, tag, commit, kit SHA-256 and signature status
- OS, Python version, commands and exit codes
- Observed source, destination, parent instruction index, raw amount, slot and decimals
- Failed transaction outcome, missing data outcome and modified input result
- Optional RPC hostname and finalized getTransaction comparison including any differing fields
- Failures, exclusions and what was not checked

A successful offline check covers frozen data only. A separate implementation can check the first inner instruction under parent 3 in examples/mainnet.json against the transfer in examples/replay.json. Keep public fixtures fixed and publish disagreements as well as matches. A CI run, an agent replay and an external developer report are separate kinds of evidence. None constitutes an audit or a user study.
