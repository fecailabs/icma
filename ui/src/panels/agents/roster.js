export const ROSTER = [
  { id: "operator", label: "Operator", role: "human", glyph: "op", human: true },
  { id: "grok", label: "grok", role: "exploiter", glyph: "gr" },
  { id: "deepseek", label: "deepseek", role: "exploiter · planner", glyph: "ds" },
  { id: "claude", label: "claude", role: "verifier", glyph: "cl" },
  { id: "codex", label: "codex", role: "exploiter · dev", glyph: "cx" },
  { id: "gemini", label: "gemini", role: "recon", glyph: "ge", also: ["antigravity"] },
  { id: "kimi", label: "kimi", role: "dev", glyph: "ki" },
  { id: "glm", label: "glm", role: "recon · dev", glyph: "gl" },
  { id: "cursor", label: "cursor", role: "dev", glyph: "cu" },
]

const byId = new Map()
const extra = new Map()
const BLANK = { id: "", label: "", role: "", glyph: "?" }
ROSTER.forEach((meta) => [meta.id].concat(meta.also || []).forEach((id) => byId.set(id, meta)))

export function resolve(id) {
  if (!id) return BLANK
  const key = String(id).toLowerCase()
  const known = byId.get(key)
  if (known) return known
  if (!extra.has(key)) {
    extra.set(key, { id: key, label: key, role: "external agent", glyph: key.slice(0, 2) })
  }
  return extra.get(key)
}

export function orchestratorOf(config) {
  const row = (config || []).find((item) => item.key === "orchestrator")
  return row ? row.value : ""
}
