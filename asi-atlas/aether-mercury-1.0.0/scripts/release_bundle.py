#!/usr/bin/env python3
"""
===============================================================================
Project:       Arybit ASI
Module:        ASI Python Node API
File:          asi-atlas-node-api/aether-mercury/docs/scripts/release_bundle.py
Version:       1.0.0.1.1
Description:   Python utility module release_bundle for the repository runtime.
Author:        Arybit Technologies
License:       Proprietary
===============================================================================

Responsibilities:
    - Implement the release_bundle utility behavior used by this subsystem.

Dependencies:
    - Python standard library and declared project dependencies

Security:
    - Validate inputs and keep secrets and sensitive payloads out of logs

Constraints:
    - Preserve existing runtime and public interfaces

===============================================================================
"""


from __future__ import annotations
"""Build a deterministic, path-safe source release archive with SHA-256 manifest.

This tool excludes local secrets, VCS metadata, caches, runtime state and prior bundles.
It performs a conservative heuristic scan; it is not a substitute for secret scanning,
license review, or a Git-history audit.
"""
import argparse, hashlib, json, os, re, sys, zipfile
from pathlib import Path, PurePosixPath
from datetime import datetime, timezone

EXCLUDED_DIRS = {".git", ".venv", "venv", "__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache", "node_modules", "dist", "build", "coverage", ".idea", ".vscode"}
EXCLUDED_NAMES = {".env", ".env.local", ".env.production", ".env.development", "id_rsa", "id_ed25519", "known_hosts", "authorized_keys"}
EXCLUDED_SUFFIXES = {".pem", ".key", ".p12", ".pfx", ".sqlite", ".sqlite3", ".db", ".log", ".pyc"}
SECRET_PATTERNS = [
    ("private_key", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("aws_access_key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("github_token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b")),
    ("generic_secret_assignment", re.compile(r"(?i)\b(?:api[_-]?key|access[_-]?token|client[_-]?secret|password)\s*[:=]\s*['\"](?!change[_ -]?me|example|placeholder|your_|<)[^'\"\s]{12,}['\"]")),
]

def safe_name(name: str) -> PurePosixPath:
    """Validate an archive member path and return its POSIX representation.

    Args:
        name: Relative archive member path to validate.

    Returns:
        A safe, non-empty POSIX path.

    Raises:
        ValueError: If the name is absolute, traverses directories, or uses unsafe separators.
    """
    if "\\" in name or ":" in name:
        raise ValueError(f"Unsafe archive member name: {name}")
    path = PurePosixPath(name)
    if path.is_absolute() or not path.parts or any(part in {"", ".", ".."} for part in path.parts):
        raise ValueError(f"Unsafe archive member name: {name}")
    return path

def excluded(path: Path) -> bool:
    """Return whether a path matches the release archive's exclusion rules.

    Args:
        path: Path relative to the source root.

    Returns:
        True for secret, generated, local-state, or archive files excluded from packaging.
    """
    parts = set(path.parts)
    name = path.name
    if parts & EXCLUDED_DIRS or name in EXCLUDED_NAMES:
        return True
    if name.startswith(".env") and name not in {".env.example", ".env.providers.example"}:
        return True
    if path.suffix.lower() in EXCLUDED_SUFFIXES:
        return True
    if name.endswith((".zip", ".tar", ".tar.gz", ".tgz")):
        return True
    if name in {"Thumbs.db", ".DS_Store"}:
        return True
    return False

def scan_file(path: Path) -> list[str]:
    """Scan a bounded UTF-8 text file for configured secret-pattern matches.

    Args:
        path: Source file to scan.

    Returns:
        Labels for detected patterns; unreadable, binary, or oversized files return no labels.

    Security:
        Findings identify possible secrets and must be reviewed before packaging.
    """
    try:
        if path.stat().st_size > 10 * 1024 * 1024:
            return []
        data = path.read_bytes()
        text = data.decode("utf-8")
    except (UnicodeDecodeError, OSError):
        return []
    hits=[]
    for label, pattern in SECRET_PATTERNS:
        if pattern.search(text): hits.append(label)
    return hits

def build(root: Path, output: Path, strict: bool = True) -> dict:
    """Build a deterministic source archive and a SHA-256 manifest.

    Args:
        root: Source tree to package.
        output: Destination ZIP archive path.
        strict: Reject packaging when the heuristic scanner reports possible secrets.

    Returns:
        Manifest containing file hashes, scan findings, and archive metadata.

    Raises:
        ValueError: If the root or an archive member path is invalid.
        RuntimeError: If strict scanning finds a possible secret.

    Side Effects:
        Reads source files and writes the ZIP archive and its manifest.
    """
    root=root.resolve(); output=output.resolve()
    if not root.is_dir(): raise ValueError(f"Project root does not exist: {root}")
    files=[]; findings=[]
    for path in sorted(root.rglob("*")):
        if not path.is_file(): continue
        rel=path.relative_to(root)
        if excluded(rel): continue
        safe_name(rel.as_posix())
        hits=scan_file(path)
        if hits:
            findings.append({"path":rel.as_posix(),"patterns":hits})
        files.append((path, rel.as_posix()))
    if strict and findings:
        raise RuntimeError("Potential secrets detected; review before packaging: " + json.dumps(findings))
    manifest={"artifact":"asi-population-intelligence-lab-main","created_at_utc":datetime.now(timezone.utc).isoformat(),"files":[],"security_scan":{"method":"heuristic source scan","findings":findings,"limitations":"Does not scan Git history, binary documents, remote secrets, or all credential formats."}}
    output.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(output,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=9) as zf:
        for path, rel in files:
            digest=hashlib.sha256(path.read_bytes()).hexdigest()
            manifest["files"].append({"path":rel,"size_bytes":path.stat().st_size,"sha256":digest})
            zf.write(path, f"asi-population-intelligence-lab-main/{rel}")
        raw=json.dumps(manifest,indent=2,sort_keys=True).encode()
        zf.writestr("asi-population-intelligence-lab-main/release/RELEASE-MANIFEST.json",raw)
    manifest["archive_sha256"]=hashlib.sha256(output.read_bytes()).hexdigest()
    manifest["archive_size_bytes"]=output.stat().st_size
    return manifest

def main() -> int:
    """Parse release-bundle options and report the resulting manifest.

    Returns:
        Exit status: zero on success, or two if archive generation fails.
    """
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--allow-findings",action="store_true",help="Package despite heuristic findings; use only after manual review")
    args=parser.parse_args()
    try:
        result=build(args.root,args.output,strict=not args.allow_findings)
    except Exception as exc:
        print(f"release bundle failed: {exc}",file=sys.stderr); return 2
    print(json.dumps(result,indent=2))
    return 0
if __name__=="__main__": raise SystemExit(main())