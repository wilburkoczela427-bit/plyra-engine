"""Build a reproducible Python-only ZIP from a reviewed checkout."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile

root = Path(__file__).resolve().parent
names = ["case.py", "reference.py", "LICENSE", "allowed_signers"]
names += ["examples/" + name + ".json" for name in ("mainnet", "failed", "reference", "frozen", "replay")]


def build(commit, target):
    if not re.fullmatch("[a-f0-9]{40}", commit):
        raise ValueError("Invalid commit")
    files = {n: (root / n).read_bytes() for n in names}
    files["verify.py"] = (root / "replay.py").read_bytes()
    files["README.md"] = (root / "docs/Replay.md").read_bytes()
    files = {n: b.replace(b"\r\n", b"\n") for n, b in files.items()}
    index = dict(version=json.loads((root / "package.json").read_bytes())["version"],
                 commit=commit, files={n: hashlib.sha256(b).hexdigest() for n, b in files.items()})
    files["kit.json"] = json.dumps(index, sort_keys=True, indent=2).encode()
    with zipfile.ZipFile(target, "w") as archive:
        for n in sorted(files):
            info = zipfile.ZipInfo(n)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, files[n])
    with tempfile.TemporaryDirectory() as tmp:
        with zipfile.ZipFile(target) as z:
            z.extractall(tmp)
        cmd = [sys.executable, "-B", "verify.py", "--offline"]
        result = subprocess.check_output(cmd, cwd=tmp)
        source = subprocess.check_output([sys.executable, "-B", "replay.py", "--offline"], cwd=root)
        if result != source:
            raise ValueError("Installed results differ")
        sample = Path(tmp) / "examples/mainnet.json"
        sample.write_bytes(sample.read_bytes().replace(b'586662627343', b'586662627344'))
        bad = subprocess.run(cmd, cwd=tmp, capture_output=True)
        if not bad.returncode or b"File mismatch: examples/mainnet.json" not in bad.stderr:
            raise ValueError("Mutation undetected")
        print("Clean ZIP replay and modified input rejection passed")
    print(hashlib.sha256(Path(target).read_bytes()).hexdigest(), target)


if __name__ == "__main__":
    build(*sys.argv[1:])
