export function ago(ts, now) {
  if (!ts) return ""
  const s = Math.max(0, Math.round(now - ts))
  if (s < 10) return "now"
  if (s < 60) return s + "s ago"
  const m = Math.floor(s / 60)
  if (m < 60) return m + "m ago"
  const h = Math.floor(m / 60)
  if (h < 24) return h + "h ago"
  return Math.floor(h / 24) + "d ago"
}

export function span(from, to) {
  const s = Math.max(0, Math.round(to - from))
  if (s < 60) return s + "s"
  const m = Math.floor(s / 60)
  if (m < 60) return m + "m"
  const h = Math.floor(m / 60)
  if (h < 24) return h + "h " + (m % 60) + "m"
  return Math.floor(h / 24) + "d"
}

export function clock(ts) {
  return ts ? new Date(ts * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : ""
}

export function stamp(ts) {
  return ts
    ? new Date(ts * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
    : ""
}

export function shortId(id) {
  return id ? String(id).slice(0, 6) : ""
}

export function parseJson(text) {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch (e) {
    return null
  }
}

export function cx(...parts) {
  return parts.filter(Boolean).join(" ")
}
