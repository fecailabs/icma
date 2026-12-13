import { catalog, byId } from "./registry.js"

const KEY = "icma.layout.v1"

const sizes = { left: { width: 290 }, right: { width: 380 }, bottom: { height: 240 } }

export function saveLayout(api) {
  try {
    localStorage.setItem(KEY, JSON.stringify(api.toJSON()))
  } catch {}
}

export function clearLayout() {
  localStorage.removeItem(KEY)
}

export function restoreLayout(api) {
  const raw = localStorage.getItem(KEY)
  if (!raw) return false
  try {
    api.fromJSON(JSON.parse(raw))
    return api.panels.length > 0
  } catch {
    clearLayout()
    return false
  }
}

function anchor(api, zone) {
  return api.panels.find((p) => byId[p.id]?.zone === zone)
}

function placement(api, zone) {
  const same = anchor(api, zone)
  if (same) return { referencePanel: same.id, direction: "within" }
  const center = anchor(api, "center")
  if (zone === "left") return center ? { referencePanel: center.id, direction: "left" } : undefined
  if (zone === "right") return center ? { referencePanel: center.id, direction: "right" } : undefined
  if (zone === "bottom") return center ? { referencePanel: center.id, direction: "below" } : undefined
  return undefined
}

export function openPanel(api, id) {
  const existing = api.getPanel(id)
  if (existing) {
    existing.api.setActive()
    return existing
  }
  const def = byId[id]
  if (!def) return null
  const fresh = !anchor(api, def.zone)
  const panel = api.addPanel({ id, component: id, title: def.title, position: placement(api, def.zone) })
  if (fresh && sizes[def.zone]) panel.group.api.setSize(sizes[def.zone])
  return panel
}

export function buildDefault(api) {
  api.clear()
  const order = ["center", "left", "right", "bottom"]
  for (const zone of order) {
    const defs = catalog.filter((p) => p.zone === zone && !p.hidden)
    defs.forEach((def, i) => {
      api.addPanel({
        id: def.id,
        component: def.id,
        title: def.title,
        position: placement(api, zone),
        inactive: i > 0,
      })
    })
  }
  for (const zone of ["left", "right", "bottom"]) {
    const p = anchor(api, zone)
    if (p) p.group.api.setSize(sizes[zone])
  }
  api.getPanel("editor")?.api.setActive()
}
