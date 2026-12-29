# Plyra replay kit · 1.6.0

Verify the ZIP against the signed release manifest before running any code.
See https://github.com/wilburkoczela427-bit/plyra-engine/blob/v1.6.0/docs/Release.md.
The internal index detects file changes. An attacker could replace both files and index.

Unzip into an empty directory. Use Python 3.10 or later. No wallet, git checkout, packages or network required.

    python3 verify.py --offline

Expected output includes slot 487059947, instruction group 3, first inner transfer (see case.py), raw 586662627343 with six decimals, 31 reference records, and controls success, failed, unavailable. The failed capture is at slot 487427714. The null RPC response is a synthetic control. Compare examples/replay.json and examples/reference.json. Change a digit in examples/mainnet.json and rerun. Expect a nonzero exit. Restore from the verified ZIP before continuing.

    python3 verify.py --rpc https://api.mainnet-beta.solana.com

Choose an independent HTTPS RPC. Only the featured signature goes to that endpoint. The comparison covers the fields printed under transfer, not every transaction byte. Exit 0 indicates a match, 1 indicates a difference or local error, 2 means unavailable. Avoid secrets in command lines. Offline replay cannot establish the current state of a node.

The reference labels come from the project. The full JS engine and benchmarks are in the tagged source. Share only public fixture results, UTC, kit digest, Python version, provider hostname, observed fields and failures. Never include private endpoints, wallet exports or credentials.
