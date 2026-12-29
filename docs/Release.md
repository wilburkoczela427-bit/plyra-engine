# Plyra Engine 1.5.0

Inspect one transfer with `python3 case.py`. Read [the case study](https://plyra.fun/case.html) or [take part in the paired task](https://plyra.fun/study.html) before reading the solution.

Download manifest.json, manifest.json.sig and plyra-engine-1-5-0.zip from https://plyra.fun/proof.html. Use the tagged repository's allowed_signers file. Pin the release key independently before trusting it. The initial fingerprint is SHA256:HMK5dMYzGtjNyfle+DyJVulxC0xHLgvMBp41SK8Js4w.

```sh
set -e
git -c gpg.ssh.allowedSignersFile="$PWD/allowed_signers" verify-tag v1.5.0
ssh-keygen -Y verify -f allowed_signers -I plyra-release -n plyra-manifest -s manifest.json.sig < manifest.json
test "$(jq -r .engineCommit manifest.json)" = "$(git rev-parse 'v1.5.0^{commit}')"
echo "$(jq -r '.sha256["plyra-engine-1-5-0.zip"]' manifest.json)  plyra-engine-1-5-0.zip" | sha256sum -c -
```

The SSH signature binds the manifest to the release key. The manifest covers static files, gateway and edge digests. The repository includes engine, browser modules and runtime code. A pinned key cannot establish operator identity, runtime integrity or audit status. GitHub-generated archives have different packaging.
