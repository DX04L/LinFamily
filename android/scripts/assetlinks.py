#!/usr/bin/env python3
"""Generate a DAL statement only from a real release signing certificate."""
import argparse
import json
import re
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("fingerprint")
p.add_argument("--out", type=Path, required=True)
a = p.parse_args()
fp = a.fingerprint.strip().replace(":", "").upper()
if not re.fullmatch(r"[0-9A-F]{64}", fp):
    p.error("Expected exactly one SHA-256 certificate fingerprint")
fp = ":".join(fp[i:i+2] for i in range(0, 64, 2))
a.out.parent.mkdir(parents=True, exist_ok=True)
a.out.write_text(json.dumps([{
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {"namespace": "android_app", "package_name": "com.linfamily.app",
               "sha256_cert_fingerprints": [fp]}
}], indent=2) + "\n", encoding="utf-8")
