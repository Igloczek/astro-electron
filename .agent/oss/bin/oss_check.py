#!/usr/bin/env python3
"""Check a project's vendored OSS autopilot playbook, its config and its AGENTS.md.

Usage: python3 .agent/oss/bin/oss_check.py [--root PATH] [--upstream] [--json]
       python3 .agent/oss/bin/oss_check.py --pr N [--message-file F]   (before every merge)

  --root      the project checkout (default: the git top level of the current directory)
  --upstream  also compare the vendored copy with the playbook on oss-autopilot's default branch
  --json      print the result as JSON
  --pr N      check pull request N closes no issue: no closing keyword in its title, body, commits or the
              squash message (--message-file), and GitHub links no issue to close (standing rule 7)

Exit status: 0 all good, 1 problems found, 2 a check could not run (fails closed).
Standard library only. Shared by the upstream lint (scripts/lint.py).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

UPSTREAM_REPO = "Igloczek/oss-autopilot"
UPSTREAM_BRANCH = "main"
UPSTREAM_DIR = "playbook"
VENDOR_DIR = ".agent/oss"
CONFIG_PATH = ".agent/oss.json"
MANIFEST = "VERSION.json"
AGENTS_CAP = 6144
ALPHA_CHANNELS = {"ha", "py-asset"}
IGNORED_PARTS = {"__pycache__"}


# GitHub's closing keywords, in any case, before an issue reference (#N, owner/repo#N or an issue URL).
CLOSING = re.compile(
    r"(?<![a-z])(close[sd]?|fix(e[sd])?|resolve[sd]?)(?![a-z])[*_]*(:[*_]*\s*|[*_]*\s+)[*_]*(#\d+|[\w.-]+/[\w.-]+#\d+|https://github\.com/[\w.-]+/[\w.-]+/issues/\d+)",
    re.IGNORECASE,
)


class CheckError(Exception):
    """A check that could not run."""


# ---------------------------------------------------------------- hashing


def blob_sha(data: bytes) -> str:
    """The git blob id of data, so a hash can be computed from a git tree listing."""
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def content_hash(entries: dict[str, str]) -> str:
    """Hash of {relative path: git blob id}, independent of order."""
    lines = "".join(f"{sha} {path}\n" for path, sha in sorted(entries.items()))
    return "sha256:" + hashlib.sha256(lines.encode()).hexdigest()


def dir_entries(root: Path) -> dict[str, str]:
    """{relative path: blob id} of every playbook file under root, without the manifest."""
    entries: dict[str, str] = {}
    for path in sorted(root.rglob("*")):
        rel = path.relative_to(root)
        if not path.is_file() or IGNORED_PARTS.intersection(rel.parts) or path.suffix == ".pyc":
            continue
        if rel.as_posix() == MANIFEST:
            continue
        entries[rel.as_posix()] = blob_sha(path.read_bytes())
    return entries


def gh_json(args: list[str]) -> Any:
    try:
        out = subprocess.run(["gh", *args], check=True, capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.SubprocessError) as exc:
        raise CheckError(f"gh {' '.join(args)} failed: {exc}") from exc
    return json.loads(out.stdout)


def upstream_state() -> dict[str, str]:
    """Commit and content hash of the playbook on the upstream default branch."""
    ref = gh_json(["api", f"repos/{UPSTREAM_REPO}/commits/{UPSTREAM_BRANCH}"])
    commit = ref["sha"]
    tree = gh_json(["api", f"repos/{UPSTREAM_REPO}/git/trees/{commit}?recursive=1"])
    if tree.get("truncated"):
        raise CheckError("upstream tree listing was truncated")
    prefix = UPSTREAM_DIR + "/"
    entries = {
        item["path"][len(prefix) :]: item["sha"] for item in tree["tree"] if item["type"] == "blob" and item["path"].startswith(prefix)
    }
    if not entries:
        raise CheckError("upstream has no playbook directory")
    return {"commit": commit, "hash": content_hash(entries)}


# ---------------------------------------------------------------- schema


def validate(schema: dict[str, Any], value: Any, path: str = "$") -> list[str]:
    """A small JSON Schema subset: type, enum, required, properties, additionalProperties,
    items, minItems, minLength, pattern."""
    errors: list[str] = []
    expected = schema.get("type")
    checks = {
        "object": lambda v: isinstance(v, dict),
        "array": lambda v: isinstance(v, list),
        "string": lambda v: isinstance(v, str),
        "integer": lambda v: isinstance(v, int) and not isinstance(v, bool),
        "boolean": lambda v: isinstance(v, bool),
    }
    if expected and not checks[expected](value):
        return [f"{path}: expected {expected}"]
    if "enum" in schema and value not in schema["enum"]:
        errors.append(f"{path}: {value!r} is not one of {schema['enum']}")
    if isinstance(value, str):
        if len(value) < schema.get("minLength", 0):
            errors.append(f"{path}: must not be empty")
        if "pattern" in schema and not re.search(schema["pattern"], value):
            errors.append(f"{path}: {value!r} does not match {schema['pattern']}")
    if isinstance(value, list):
        if len(value) < schema.get("minItems", 0):
            errors.append(f"{path}: needs at least {schema['minItems']} items")
        if "items" in schema:
            for i, item in enumerate(value):
                errors += validate(schema["items"], item, f"{path}[{i}]")
    if isinstance(value, dict):
        props = schema.get("properties", {})
        for key in schema.get("required", []):
            if key not in value:
                errors.append(f"{path}: missing {key!r}")
        for key, item in value.items():
            if key in props:
                errors += validate(props[key], item, f"{path}.{key}")
            elif schema.get("additionalProperties") is False:
                errors.append(f"{path}: unknown key {key!r}")
    return errors


def check_config(config: dict[str, Any], schema: dict[str, Any], root: Path | None) -> list[str]:
    errors = validate(schema, config)
    if errors:
        return errors
    channel = config["channel"]
    if channel in ALPHA_CHANNELS and "alpha" not in config:
        errors.append(f"$: channel {channel!r} has alphas, so 'alpha' is required")
    if channel not in ALPHA_CHANNELS and "alpha" in config:
        errors.append(f"$: channel {channel!r} has no alphas, so 'alpha' must not be set")
    if channel in ALPHA_CHANNELS and "testBuild" not in config["faq"]:
        errors.append(f"$.faq: channel {channel!r} has alphas, so 'testBuild' is required")
    if channel not in ALPHA_CHANNELS and "testBuild" in config["faq"]:
        errors.append(f"$.faq: channel {channel!r} has no test builds, so 'testBuild' must not be set")
    if root is not None:
        for key, ref in config["docs"].items():
            if not (root / ref.split("#", 1)[0]).is_file():
                errors.append(f"$.docs.{key}: {ref} does not exist")
        doc = config["release"]["doc"].split("#", 1)[0]
        if not (root / doc).is_file():
            errors.append(f"$.release.doc: {doc} does not exist")
    return errors


# ---------------------------------------------------------------- project checks


def load_json(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise
    except (OSError, ValueError) as exc:
        raise CheckError(f"{path}: {exc}") from exc


def check_project(root: Path, upstream: bool) -> dict[str, Any]:
    problems: list[str] = []
    result: dict[str, Any] = {"root": str(root), "problems": problems}
    vendor = root / VENDOR_DIR
    try:
        manifest = load_json(vendor / MANIFEST)
    except FileNotFoundError:
        problems.append(f"{VENDOR_DIR}/{MANIFEST} is missing: the playbook is not vendored")
        manifest = {}
    local = content_hash(dir_entries(vendor)) if vendor.is_dir() else None
    result["vendored"] = {**manifest, "actualHash": local}
    if manifest and local != manifest.get("hash"):
        problems.append(
            f"{VENDOR_DIR} was edited locally: its content hash {local} is not the vendored "
            f"{manifest.get('hash')} ({manifest.get('version')}). Never edit it in the project."
        )
    try:
        schema = load_json(vendor / "oss.schema.json")
        config = load_json(root / CONFIG_PATH)
        config_errors = check_config(config, schema, root)
        problems += [f"{CONFIG_PATH} {e}" for e in config_errors]
        if not config_errors:
            import oss_faq  # here: oss_faq imports this module

            faq = root / oss_faq.FAQ_PATH
            if not faq.is_file() or faq.read_text(encoding="utf-8") != oss_faq.render(
                config, (vendor / "templates" / "FAQ.md").read_text(encoding="utf-8")
            ):
                problems.append(f"{oss_faq.FAQ_PATH} is missing or stale: run python3 {VENDOR_DIR}/bin/oss_faq.py")
    except FileNotFoundError as exc:
        problems.append(f"{exc.filename} is missing")
    agents = root / "AGENTS.md"
    if not agents.is_file():
        problems.append("AGENTS.md is missing")
    else:
        text = agents.read_bytes()
        result["agentsBytes"] = len(text)
        if len(text) > AGENTS_CAP:
            problems.append(f"AGENTS.md is {len(text)} bytes, over the {AGENTS_CAP}-byte cap")
        if VENDOR_DIR.encode() not in text:
            problems.append(f"AGENTS.md does not point to {VENDOR_DIR}/")
    if upstream:
        state = upstream_state()
        result["upstream"] = state
        if manifest and state["hash"] != manifest.get("hash"):
            problems.append(
                f"{VENDOR_DIR} is behind upstream: vendored {manifest.get('version')} "
                f"{manifest.get('hash')}, {UPSTREAM_REPO}@{state['commit'][:12]} is {state['hash']}"
            )
    return result


def closing_problems(pr: dict[str, Any], message: str = "") -> list[str]:
    """Why merging PR (gh pr view --json title,body,commits,closingIssuesReferences) would close an issue."""
    problems = []
    linked = [f"#{i['number']}" for i in pr.get("closingIssuesReferences") or []]
    if linked:
        problems.append(f"GitHub will close {', '.join(linked)} on merge: unlink it and write `Refs #N`")
    texts = [("title", pr.get("title") or ""), ("body", pr.get("body") or ""), ("squash message", message)]
    texts += [
        (f"commit {c.get('oid', '')[:7]}", f"{c.get('messageHeadline', '')}\n{c.get('messageBody', '')}")
        for c in pr.get("commits") or []
        if not message  # a squash merge lands only its message, not the branch's commits
    ]
    for where, text in texts:
        found = CLOSING.search(text)
        if found:
            problems.append(f"the {where} says {found.group(0)!r}: write `Refs #N` (issues close on the reporter's confirmation)")
    return problems


def check_pr(root: Path, n: int, message: str) -> list[str]:
    repo = load_json(root / CONFIG_PATH)["repo"]
    pr = gh_json(["pr", "view", str(n), "-R", repo, "--json", "title,body,commits,closingIssuesReferences"])
    return closing_problems(pr, message)


def git_root() -> Path:
    try:
        out = subprocess.run(["git", "rev-parse", "--show-toplevel"], check=True, capture_output=True, text=True)
        return Path(out.stdout.strip())
    except (OSError, subprocess.CalledProcessError):
        return Path(os.getcwd())


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path)
    parser.add_argument("--upstream", action="store_true")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--pr", type=int)
    parser.add_argument("--message-file", type=Path)
    args = parser.parse_args(argv)
    root = (args.root or git_root()).resolve()
    if args.pr is not None:
        try:
            message = args.message_file.read_text(encoding="utf-8") if args.message_file else ""
            problems = check_pr(root, args.pr, message)
        except (CheckError, OSError, KeyError) as exc:
            print(f"oss_check: could not check #{args.pr}: {exc}")
            return 2
        for problem in problems:
            print(f"oss_check: #{args.pr}: {problem}")
        if not problems:
            print(f"oss_check: #{args.pr} closes no issue")
        return 1 if problems else 0
    try:
        result = check_project(root, args.upstream)
    except CheckError as exc:
        print(json.dumps({"error": str(exc)}) if args.json else f"oss_check: could not check: {exc}")
        return 2
    if args.json:
        print(json.dumps(result, indent=2))
    elif result["problems"]:
        for problem in result["problems"]:
            print(f"oss_check: {problem}")
    else:
        version = result["vendored"].get("version")
        print(f"oss_check: ok ({version}, {result['vendored'].get('hash')})")
    return 1 if result["problems"] else 0


if __name__ == "__main__":
    sys.exit(main())
