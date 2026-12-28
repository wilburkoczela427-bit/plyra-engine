# One engine, two ways to run it.

A Python gateway restricts RPC calls to getBalance, getTokenAccountsByOwner, getSignaturesForAddress and getTransaction. The browser sends public keys and signatures and receives parsed JSON.

Plyra Engine runs locally in JavaScript. The command line reads saved input with the same rules. Mainnet supplies records. No Plyra program executes or verifies the analysis on chain.
