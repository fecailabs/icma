#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
BIN="$ROOT/bin/icmaserver"
SKILLS="$ROOT/skills"
DB="${ICMA_DB:-$HOME/.icma/board.sqlite}"

echo "==> binary derleniyor"
( cd "$ROOT" && go build -o bin/icmaserver ./cmd/icmaserver && go build -o bin/icma ./cmd/icma )
mkdir -p "$(dirname "$DB")"

echo "==> MCP istemci yapilandirmalarina yaziliyor"
BIN="$BIN" SKILLS="$SKILLS" DB="$DB" python3 - <<'PY'
import json, os, pathlib
bin_, skills, db = os.environ["BIN"], os.environ["SKILLS"], os.environ["DB"]
home = pathlib.Path.home()
entry = {"command": bin_, "args": [], "env": {"ICMA_DB": db, "ICMA_SKILLS": skills}}

def merge_json(path):
    p = home / path
    p.parent.mkdir(parents=True, exist_ok=True)
    data = {}
    if p.exists():
        try:
            data = json.loads(p.read_text() or "{}")
        except Exception:
            data = {}
    data.setdefault("mcpServers", {})["icma"] = entry
    p.write_text(json.dumps(data, indent=2))
    print("   yazildi:", p)

for t in [".cursor/mcp.json", ".gemini/settings.json", ".claude.json",
          ".kimi-code/mcp.json", ".config/zcode/mcp.json"]:
    try:
        merge_json(t)
    except Exception as e:
        print("   atlandi:", t, e)

codex = home / ".codex" / "config.toml"
codex.parent.mkdir(parents=True, exist_ok=True)
block = f'\n[mcp_servers.icma]\ncommand = "{bin_}"\nargs = []\nenv = {{ ICMA_DB = "{db}", ICMA_SKILLS = "{skills}" }}\n'
existing = codex.read_text() if codex.exists() else ""
if "[mcp_servers.icma]" not in existing:
    codex.write_text(existing + block)
    print("   yazildi:", codex)
else:
    print("   zaten var:", codex)
PY

if command -v claude >/dev/null 2>&1; then
  claude mcp add icma -s user -e ICMA_DB="$DB" -e ICMA_SKILLS="$SKILLS" -- "$BIN" 2>/dev/null \
    && echo "   claude mcp add tamam" || echo "   claude: zaten var olabilir"
fi

GROK="$HOME/.grok/config.toml"
if [ -f "$GROK" ] && ! grep -q "mcp_servers.icma" "$GROK" 2>/dev/null; then
  printf '\n[mcp_servers.icma]\ncommand = "%s"\nargs = []\nenv = { ICMA_DB = "%s", ICMA_SKILLS = "%s" }\n' "$BIN" "$DB" "$SKILLS" >> "$GROK"
  echo "   yazildi: $GROK"
fi

echo
echo "bitti. ortak board: $DB"
echo "operator: $ROOT/bin/icma   (task / say / ask / watch / orchestrator / projects)"
echo "her proje icin: --project <ad> ya da ICMA_PROJECT ortam degiskeni"
echo "desktop app'ler kendi MCP ayarindan ekleyebilir:  command=$BIN  env ICMA_DB=$DB ICMA_SKILLS=$SKILLS"
