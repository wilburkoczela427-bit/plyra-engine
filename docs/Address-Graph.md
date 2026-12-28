# Follow a transfer, one edge at a time.

Nodes are exact account addresses. We inspect parsed System and SPL Token transfer and transferChecked instructions at both levels. A source or destination must match the queried key. Self-transfers are excluded.

If the queried key matches unambiguous transaction token-balance owner metadata, we include the transfer and label its basis. The peer remains a raw endpoint. A token account is distinct from its owner. A router may be a counterparty. Co-occurrence, fees and balance changes alone do not create edges. Select a peer to filter Activity, then open the original signature.
