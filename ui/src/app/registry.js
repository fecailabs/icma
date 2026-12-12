import { lazy } from "react"
import {
  Users,
  Target,
  FileCode2,
  TerminalSquare,
  MessagesSquare,
  Sparkles,
  Hexagon,
  Globe,
  Settings,
  KanbanSquare,
} from "lucide-react"

const modules = import.meta.glob("../panels/*/index.{js,jsx}")

export const catalog = [
  { id: "agents", title: "Ajanlar", icon: Users, zone: "left", owner: "glm", task: "af05693e57b8" },
  { id: "kanban", title: "Görevler", icon: KanbanSquare, zone: "left", owner: "glm", task: "af05693e57b8" },
  { id: "findings", title: "Bulgular", icon: Target, zone: "left", owner: "glm", task: "af05693e57b8" },
  { id: "editor", title: "Editör", icon: FileCode2, zone: "center", owner: "codex", task: "07fee003482b" },
  { id: "browser", title: "Tarayıcı", icon: Globe, zone: "center", owner: "cursor", task: "2215fc4389eb" },
  { id: "terminal", title: "Terminal", icon: TerminalSquare, zone: "bottom", owner: "grok", task: "444b2a82e198" },
  { id: "chat", title: "Tartışma", icon: MessagesSquare, zone: "right", owner: "kimi", task: "221c13f7f5c4" },
  { id: "skills", title: "Skills", icon: Sparkles, zone: "right", owner: "cursor", task: "2215fc4389eb" },
  { id: "mcp", title: "MCP", icon: Hexagon, zone: "right", owner: "cursor", task: "2215fc4389eb" },
  { id: "settings", title: "Ayarlar", icon: Settings, zone: "center", owner: "cursor", task: "2215fc4389eb", hidden: true },
]

export const byId = Object.fromEntries(catalog.map((p) => [p.id, p]))

function moduleFor(id) {
  return modules[`../panels/${id}/index.js`] || modules[`../panels/${id}/index.jsx`] || null
}

export function hasPanel(id) {
  return !!moduleFor(id)
}

const cache = new Map()

export function lazyPanel(id) {
  if (cache.has(id)) return cache.get(id)
  const load = moduleFor(id)
  const comp = load ? lazy(() => load().then((m) => ({ default: m.default }))) : null
  cache.set(id, comp)
  return comp
}
