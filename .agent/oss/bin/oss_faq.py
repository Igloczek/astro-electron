#!/usr/bin/env python3
"""Render the project's docs/FAQ.md from the playbook template and .agent/oss.json.

Usage: python3 .agent/oss/bin/oss_faq.py [--root PATH] [--check]

  --check  exit 1 if docs/FAQ.md is missing or differs from what would be rendered

Replies in issues link the FAQ's anchors instead of spelling out steps, so its section headings
(and with them the anchors) are fixed by the template. Standard library only.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import oss_check

FAQ_PATH = "docs/FAQ.md"
TEMPLATE = Path(__file__).resolve().parent.parent / "templates" / "FAQ.md"
ANCHORS = (
    "how-to-update",
    "install-a-test-build",
    "go-back-to-a-previous-version",
    "what-to-attach-to-a-bug-report",
    "how-to-report-a-bug",
    "how-a-fix-reaches-you",
    "ai-agent-replies",
)


def fill(text: str, config: dict[str, Any]) -> str:
    return text.replace("{repo}", config["repo"]).replace("{package}", config["package"])


def render(config: dict[str, Any], template: str | None = None) -> str:
    text = template if template is not None else TEMPLATE.read_text(encoding="utf-8")
    channel = config["channel"]

    def block(m: re.Match[str]) -> str:
        return m.group(2) if channel in m.group(1).split(",") else ""

    text = re.sub(r"<!-- if channel=([a-z,-]+) -->\n(.*?)<!-- end -->\n", block, text, flags=re.DOTALL)
    faq = config["faq"]
    for key in ("update", "testBuild", "rollback", "diagnostics"):
        text = text.replace("{faq." + key + "}", fill(faq.get(key, ""), config).strip())
    extra = faq.get("extra", [])
    text = text.replace("{extra_toc}\n", "".join(f"- [{e['question']}](#{e['id']})\n" for e in extra))
    text = text.replace(
        "{extra}\n",
        "".join(f'\n<a id="{e["id"]}"></a>\n\n## {e["question"]}\n\n{fill(e["answer"], config).strip()}\n' for e in extra),
    )
    text = fill(text, config)
    left = re.findall(r"\{(faq\.[a-zA-Z]+|extra\w*)\}", text)
    if left:
        raise ValueError(f"unfilled placeholders: {left}")
    return re.sub(r"\n{3,}", "\n\n", text)


def anchors(markdown: str) -> set[str]:
    """GitHub's heading anchors plus explicit <a id> anchors."""
    found = set(re.findall(r'<a id="([^"]+)"', markdown))
    for heading in re.findall(r"^#{1,6} (.+)$", markdown, flags=re.MULTILINE):
        slug = re.sub(r"[^\w\- ]", "", heading.strip().lower()).replace(" ", "-")
        found.add(slug)
    return found


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args(argv)
    root = (args.root or oss_check.git_root()).resolve()
    config = json.loads((root / oss_check.CONFIG_PATH).read_text(encoding="utf-8"))
    text = render(config)
    target = root / FAQ_PATH
    if args.check:
        if not target.is_file() or target.read_text(encoding="utf-8") != text:
            print(f"oss_faq: {FAQ_PATH} is missing or stale: run python3 {oss_check.VENDOR_DIR}/bin/oss_faq.py")
            return 1
        print(f"oss_faq: {FAQ_PATH} is current")
        return 0
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding="utf-8")
    print(f"oss_faq: wrote {FAQ_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
