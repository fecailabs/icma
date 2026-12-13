import { useCallback, useEffect, useRef, useState } from "react"
import { boardClient } from "./board.js"

function mergeRows(current, incoming, key = "id") {
  if (!incoming?.length) return current
  const rows = new Map(current.map((row) => [row[key], row]))
  incoming.forEach((row) => rows.set(row[key], { ...rows.get(row[key]), ...row }))
  return [...rows.values()]
}

export function useBoard({ project, client = boardClient, endpoint, pollInterval = 2500 }) {
  const [messages, setMessages] = useState([])
  const [tasks, setTasks] = useState([])
  const [findings, setFindings] = useState([])
  const [config, setConfig] = useState([])
  const [status, setStatus] = useState("loading")
  const [error, setError] = useState("")
  const [lastSync, setLastSync] = useState(null)
  const [sending, setSending] = useState(false)
  const [streamingIds, setStreamingIds] = useState(() => new Set())
  const since = useRef(0)
  const knownMessages = useRef(new Set())
  const initialized = useRef(false)
  const active = useRef(true)

  const load = useCallback(async (signal) => {
    try {
      const data = await client.getUpdates({ project, since: since.current, signal, endpoint })
      if (!active.current) return
      const incoming = data.messages || []
      if (initialized.current) {
        const fresh = incoming.filter((message) => !knownMessages.current.has(message.id) && message.author !== "operator")
        if (fresh.length) {
          setStreamingIds((current) => {
            const next = new Set(current)
            fresh.forEach((message) => next.add(message.id))
            return next
          })
        }
      }
      incoming.forEach((message) => knownMessages.current.add(message.id))
      initialized.current = true
      since.current = Math.max(0, (Number(data.now) || 1) - 1)
      setMessages((current) => mergeRows(current, incoming))
      setTasks((current) => mergeRows(current, data.tasks))
      setFindings((current) => mergeRows(current, data.findings))
      setConfig(data.config || [])
      setLastSync(Date.now())
      setStatus("connected")
      setError("")
    } catch (cause) {
      if (cause.name === "AbortError" || !active.current) return
      setStatus("error")
      setError(cause.message || "Could not reach the board")
    }
  }, [client, endpoint, project])

  useEffect(() => {
    active.current = true
    since.current = 0
    knownMessages.current = new Set()
    initialized.current = false
    setMessages([])
    setTasks([])
    setFindings([])
    setStreamingIds(new Set())
    setStatus("loading")
    setError("")
    const controller = new AbortController()
    let timer
    const poll = async () => {
      await load(controller.signal)
      if (active.current) timer = window.setTimeout(poll, pollInterval)
    }
    poll()
    return () => {
      active.current = false
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [load, pollInterval])

  const refresh = useCallback(() => load(undefined), [load])

  const finishStreaming = useCallback((id) => {
    setStreamingIds((current) => {
      if (!current.has(id)) return current
      const next = new Set(current)
      next.delete(id)
      return next
    })
  }, [])

  const sendMessage = useCallback(async ({ thread, author, body, replyTo = 0 }) => {
    setSending(true)
    setError("")
    try {
      await client.postMessage({ project, thread, author, body, replyTo, endpoint })
      await load(undefined)
      return true
    } catch (cause) {
      setError(cause.message || "Could not send the message")
      return false
    } finally {
      if (active.current) setSending(false)
    }
  }, [client, endpoint, load, project])

  return {
    messages,
    tasks,
    findings,
    config,
    status,
    error,
    lastSync,
    sending,
    streamingIds,
    finishStreaming,
    sendMessage,
    refresh,
  }
}
