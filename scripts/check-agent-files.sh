#!/usr/bin/env bash
# Fail when a vendor-specific agent file or folder is tracked. The repo stays agent agnostic:
# AGENTS.md for instructions, .agents/ for rules and skills. `pnpm setup:agents` generates the
# vendor entry points locally from them.
set -euo pipefail

pattern='(^|/)(CLAUDE\.md|GEMINI\.md|\.cursorrules|\.windsurfrules|\.clinerules|\.github/copilot-instructions\.md)$|(^|/)\.(claude|cursor|codex|windsurf|gemini|aider|continue|roo|cline|opencode)(/|$)'

found=$(git ls-files | grep -E "$pattern" || true)
if [ -n "$found" ]; then
  echo "Vendor-specific agent files are tracked. Use AGENTS.md and .agents/ instead:" >&2
  echo "$found" >&2
  exit 1
fi
[ -f AGENTS.md ] || { echo "AGENTS.md is missing" >&2; exit 1; }

# Every rule declares where it applies, for both Claude Code (paths) and Cursor (globs), or says it
# always applies.
status=0
for rule in .agents/rules/*.md; do
  [ -e "$rule" ] || continue
  head -1 "$rule" | grep -qx -- '---' || { echo "$rule: missing frontmatter" >&2; status=1; continue; }
  if ! grep -q '^alwaysApply: true' "$rule"; then
    grep -q '^paths:' "$rule" || { echo "$rule: needs paths: (or alwaysApply: true)" >&2; status=1; }
    grep -q '^globs:' "$rule" || { echo "$rule: needs globs: (or alwaysApply: true)" >&2; status=1; }
  fi
  grep -q '^description:' "$rule" || { echo "$rule: needs description:" >&2; status=1; }
done
for skill in .agents/skills/*/; do
  [ -e "$skill" ] || continue
  [ -f "${skill}SKILL.md" ] || { echo "${skill}: missing SKILL.md" >&2; status=1; }
done
[ "$status" -eq 0 ] || exit 1
echo "agent files ok"
