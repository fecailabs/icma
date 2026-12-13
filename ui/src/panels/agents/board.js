import { useSyncExternalStore } from "react"

const INTERVAL = 2500
const OVERLAP = 3
const messageLimit = 2000
const EMPTY = { tasks: [], findings: [], messages: [], config: [], project: "", endpoint: "", now: 0, error: "", live: false }
const stores = new Map()

function read(key) {
  try {
    return window.localStorage.getItem(key) || ""
  } catch (e) {
    return ""
  }
}

export function defaultEndpoint() {
  const injected = typeof window !== "undefined" && window.icma ? window.icma.board : ""
  return injected || "/api/state"
}

export function defaultProject() {
  if (typeof window === "undefined") return "icma-ide"
  const query = new URLSearchParams(window.location.search).get("project")
  return query || read("icma.project") || "icma-ide"
}

function createStore(endpoint, project) {
  const listeners = new Set()
  const query = endpoint + (endpoint.includes("?") ? "&" : "?") + "since="
  let state = { ...EMPTY, endpoint, project }
  let since = 0
  let messages = []
  let timer = 0
  let users = 0
  let run = 0

  const emit = (patch) => {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  const poll = async () => {
    const token = run
    try {
      const res = await fetch(query + since + "&project=" + encodeURIComponent(project), { cache: "no-store" })
      if (!res.ok) throw new Error("http " + res.status)
      const next = await res.json()
      if (token !== run) return
      const seen = new Set(messages.map((m) => m.id))
      messages = messages.concat((next.messages || []).filter((m) => !seen.has(m.id))).slice(-messageLimit)
      since = Math.max(0, (next.now || 0) - OVERLAP)
      emit({
        tasks: next.tasks || [],
        findings: next.findings || [],
        messages,
        config: next.config || [],
        project: next.project || project,
        now: next.now || 0,
        error: "",
        live: true,
      })
    } catch (e) {
      if (token !== run) return
      emit({ error: e && e.message ? e.message : String(e), live: false })
    } finally {
      if (token === run) timer = setTimeout(poll, INTERVAL)
    }
  }

  const subscribe = (listener) => {
    listeners.add(listener)
    users += 1
    if (users === 1) {
      run += 1
      since = 0
      messages = []
      emit({ error: "" })
      poll()
    }
    return () => {
      listeners.delete(listener)
      users = Math.max(0, users - 1)
      if (!users) {
        run += 1
        clearTimeout(timer)
      }
    }
  }

  return { subscribe, get: () => state }
}

export function useBoard(options = {}) {
  const endpoint = options.endpoint || defaultEndpoint()
  const project = options.project || defaultProject()
  const key = endpoint + "|" + project
  if (!stores.has(key)) stores.set(key, createStore(endpoint, project))
  const store = stores.get(key)
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}
