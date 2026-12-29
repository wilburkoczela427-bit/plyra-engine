"""Standalone public evidence replay, Python 3.10+, no dependencies."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import urllib.request
from urllib.parse import urlsplit

from case import extract

ROOT = Path(__file__).resolve().parent


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def read(name):
    return json.loads((ROOT / "examples" / (name + ".json")).read_bytes())


def classify(tx):
    if tx is None:
        return "unavailable"
    return "failed" if tx["meta"]["err"] is not None else "success"


def replay():
    index = ROOT / "kit.json"
    if index.is_file():
        for name, digest in json.loads(index.read_bytes())["files"].items():
            require(hashlib.sha256((ROOT / name).read_bytes()).hexdigest() == digest, "File mismatch: " + name)
    elif Path(__file__).name == "verify.py":
        raise ValueError("Missing kit index")
    expected = read("replay")
    fixture = read("mainnet")
    row = fixture["rows"][0]
    result = extract(row["tx"], row["sig"], fixture["address"])
    require({k: result[k] for k in expected["transfer"]} == expected["transfer"], "Transfer mismatch")
    fail = read("failed")["result"]
    require(fail["slot"] == expected["failedSlot"], "Failed record mismatch")
    states = [classify(t) for t in [row["tx"], fail, expected["missing"]["result"]]]
    require(states == ["success", "failed", "unavailable"], "Incorrect state")
    labels = json.loads(subprocess.check_output([sys.executable, "-B", str(ROOT / "reference.py")]))
    require(labels == read("reference") and len(labels) == 31, "Reference mismatch")
    return dict(transfer=result, controls=states, referenceRecords=len(labels), source="frozen")


def live(url, result):
    parts = urlsplit(url)
    require(parts.scheme == "https" and parts.hostname and not parts.username, "Use an HTTPS RPC")
    sig = result["signature"]
    data = dict(jsonrpc="2.0", id=1, method="getTransaction", params=[
        sig, dict(encoding="jsonParsed", commitment="finalized", maxSupportedTransactionVersion=1)])
    request = urllib.request.Request(url, json.dumps(data).encode(), {"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=18) as res:
            payload = json.loads(res.read(8000000))
        if payload.get("id") != 1 or payload.get("error") or not payload.get("result"):
            return "unavailable"
        fields = extract(payload["result"], sig, result["source"])
    except (OSError, json.JSONDecodeError):
        return "unavailable"
    except (IndexError, KeyError, ValueError, TypeError, StopIteration):
        return "different"
    return "matched" if fields == result else "different"


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--offline", action="store_true")
    group.add_argument("--rpc", metavar="HTTPS_URL")
    args = parser.parse_args()
    report = replay()
    code = 0
    if args.rpc:
        status = live(args.rpc, report["transfer"])
        report.update(rpcHost=urlsplit(args.rpc).hostname, selectedFields=status)
        code = {"matched": 0, "different": 1, "unavailable": 2}[status]
    print(json.dumps(report, indent=2))
    return code


if __name__ == "__main__":
    sys.exit(main())
