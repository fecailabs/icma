import { useEffect, useRef, useState } from "react"
import { boardUrl } from "./platform.js"

export function useBoardState(project, interval = 4000) {
  const [state, setState] = useState({ status: "loading", tasks: [], findings: [], config: [], messages: [] })
  const timer = useRef(0)

  useEffect(() => {
    let alive = true
    const ctrl = new AbortController()
    async function tick() {
      try {
        const url = boardUrl(`/api/state?project=${encodeURIComponent(project)}&since=0`)
        const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } })
        if (!res.ok) throw new Error(String(res.status))
        const data = await res.json()
        if (!alive) return
        setState({
          status: "live",
          tasks: data.tasks || [],
          findings: data.findings || [],
          config: data.config || [],
          messages: data.messages || [],
          now: data.now,
        })
      } catch (e) {
        if (!alive || e.name === "AbortError") return
        setState((s) => ({ ...s, status: "offline" }))
      }
      if (alive) timer.current = setTimeout(tick, interval)
    }
    tick()
    return () => {
      alive = false
      ctrl.abort()
      clearTimeout(timer.current)
    }
  }, [project, interval])

  return state
}

export function configValue(config, key) {
  return config.find((c) => c.key === key)?.value
}

export function countBy(rows, field) {
  return rows.reduce((acc, r) => ((acc[r[field]] = (acc[r[field]] || 0) + 1), acc), {})
}
