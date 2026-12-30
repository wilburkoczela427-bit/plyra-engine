# Scanner and website 1.8.0

Use a clean v1.8.0 checkout and independently confirm the release fingerprint below. The signed manifest binds releaseCommit to this tag and engineCommit to the original v1.6.0 code. The health endpoint reports the underlying runtime family. The scanner directory contains the contents of the SDK archive. Node 22 and Python 3.10+ are sufficient for offline checks.

~~~sh
set -e
git -c gpg.ssh.allowedSignersFile="$PWD/allowed_signers" verify-tag v1.8.0
git checkout --detach v1.8.0
(cd scanner && node tests.js)
python3 verify_site.py
~~~

The last command reads the current signed website and checks the checkout, public assets, SDK archive entries and runtime digests. It is expected to fail once the website moves to another release. For archived checks, use the files from the v1.8.0 release.

~~~sh
set -e
ssh-keygen -Y verify -f allowed_signers -I plyra-release -n plyra-manifest -s manifest.json.sig < manifest.json
test "$(jq -r .releaseCommit manifest.json)" = "$(git rev-parse 'v1.8.0^{commit}')"
echo "$(jq -r '.sha256["plyra-scanner-1.8.0.zip"]' manifest.json)  plyra-scanner-1.8.0.zip" | sha256sum -c -
~~~

## Plyra Engine 1.6.0

Inspect one transfer with `python3 case.py`. Read [the case study](https://plyra.fun/case.html) or [take part in the paired task](https://plyra.fun/study.html) before reading the solution.

Download manifest.json, manifest.json.sig, plyra-reproduction-kit-1.6.0.zip and plyra-engine-1-6-0.zip from the [versioned release](https://github.com/wilburkoczela427-bit/plyra-engine/releases/tag/v1.6.0). Keep these files for future offline verification. The live site tracks the current version. Use the tagged repository's allowed_signers file. Pin the release key independently before trusting it. The initial fingerprint is SHA256:HMK5dMYzGtjNyfle+DyJVulxC0xHLgvMBp41SK8Js4w.

```sh
set -e
# From the signed tag checkout
git -c gpg.ssh.allowedSignersFile="$PWD/allowed_signers" verify-tag v1.6.0
ssh-keygen -Y verify -f allowed_signers -I plyra-release -n plyra-manifest -s manifest.json.sig < manifest.json
test "$(jq -r .engineCommit manifest.json)" = "$(git rev-parse 'v1.6.0^{commit}')"
echo "$(jq -r '.sha256["plyra-engine-1-6-0.zip"]' manifest.json)  plyra-engine-1-6-0.zip" | sha256sum -c -
echo "$(jq -r '.sha256["plyra-reproduction-kit-1.6.0.zip"]' manifest.json)  plyra-reproduction-kit-1.6.0.zip" | sha256sum -c -
```

For archive-only use, obtain the public allowed_signers.txt from this release. Check the key fingerprint against an independent copy. Rename it allowed_signers, verify the SSH signature and run both digest checks above. Git is needed only for the tag and commit comparison. [Replay instructions](Replay.md) · [Record a reproduction](Reproduction.md).

To recreate the kit from a trusted clean checkout, use `python3 kit.py "$(git rev-parse HEAD)" kit.zip` and compare SHA-256. This rebuilds the fixture kit only. For the current live version run `python3 verify_site.py` in its trusted checkout. The website generator is private.

The SSH signature binds the manifest to the release key. The manifest covers static files, gateway and edge digests. The repository includes engine, browser modules and runtime code. A pinned key cannot establish operator identity, runtime integrity or audit status. GitHub-generated archives have different packaging.
