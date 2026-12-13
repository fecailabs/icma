import { useState } from "react"
import { Crown } from "lucide-react"
import { useBoard } from "./board"
import { ago, clock, cx, shortId, span } from "./format"
import { orchestratorOf, ROSTER, resolve } from "./roster"
import { Bar, Notice, SearchBox } from "./kit"
import "./base.css"
import "./agents.css"

const activeWindow = 120
const stateLabel = { busy: "working", active: "active", stale: "lease expired", ready: "ready" }
const humanLabel = { active: "active", ready: "idle" }

export function agentRows(tasks = [], messages = [], findings = []) {
  const rows = new Map()
  const row = (id) => {
    const meta = resolve(id)
    if (!rows.has(meta.id)) {
      rows.set(meta.id, { id: meta.id, meta, claimed: [], assigned: 0, done: 0, stuck: 0, posted: 0, verified: 0, last: null, notes: [] })
    }
    return rows.get(meta.id)
  }
  ROSTER.forEach((meta) => row(meta.id))
  tasks.forEach((task) => {
    const ids = [task.claimedBy, task.assignedModel, task.createdBy]
    ids.forEach((id) => id && row(id))
    const owner = task.claimedBy || task.assignedModel
    if (!owner) return
    const target = row(owner)
    if (task.status === "claimed") target.claimed.push(task)
    if (task.status === "open") target.assigned++
    if (task.status === "done") target.done++
    if (task.status === "failed" || task.status === "blocked") target.stuck++
  })
  findings.forEach((finding) => {
    if (finding.agent) row(finding.agent).posted++
    if (finding.verifiedBy) row(finding.verifiedBy).verified++
  })
  messages.forEach((message) => {
    const target = row(message.author)
    if (!target.last || message.createdAt >= target.last.createdAt) target.last = message
    target.notes.push(message)
  })
  return Array.from(rows.values())
}

function stateOf(row, now) {
  if (row.claimed.length) {
    const expired = row.claimed.every((task) => task.leaseUntil && task.leaseUntil < now)
    return expired ? "stale" : "busy"
  }
  if (row.last && now - row.last.createdAt < activeWindow) return "active"
  return "ready"
}

function earliest(row) {
  return row.claimed.slice().sort((a, b) => a.updatedAt - b.updatedAt)[0]
}

function AgentRow({ row, now, orchestrator, open, onToggle }) {
  const { meta } = row
  const state = stateOf(row, now)
  const first = earliest(row)
  const queue = row.assigned ? row.assigned + " open task" + (row.assigned > 1 ? "s" : "") : ""
  let text = meta.role
  let items = [queue]
  let at = ""
  let atTs = 0
  if (first) {
    text = first.title
    items = [shortId(first.id), row.claimed.length > 1 ? "+" + (row.claimed.length - 1) + " more" : "", queue]
    at = "for " + span(first.updatedAt, now)
    atTs = first.updatedAt
  } else if (row.last) {
    text = row.last.body
    items = [row.last.thread, queue]
    at = ago(row.last.createdAt, now)
    atTs = row.last.createdAt
  }
  const notes = row.notes.slice(-4).reverse()
  const count = [
    [row.assigned, "open", false, true],
    [row.claimed.length, "in progress", false, true],
    [row.done, "done", false, false],
    [row.stuck, "blocked", false, false],
    [row.posted, "finding", true, false],
    [row.verified, "verification", true, false],
  ]
  return (
    <article className={cx("ag-row", "is-" + state, open && "is-open")}>
      <button type="button" className="ag-main" onClick={onToggle} aria-expanded={open}>
        <span className="ag-avatar">{meta.glyph}</span>
        <span className="ag-name">
          <span className="ag-nm">{meta.label}</span>
          {meta.id === orchestrator && (
            <span className="ag-orch" title="orchestrator">
              <Crown size={11} />
            </span>
          )}
        </span>
        <span className="ag-time" title={clock(atTs)}>
          {at}
        </span>
        <span className="ag-role">
          <i className="ag-dot" />
          {(meta.human ? humanLabel : stateLabel)[state] || stateLabel[state]} · {meta.role}
        </span>
        <span className={cx("ag-what", !first && !row.last && "is-muted")}>{text}</span>
        <span className="ag-meta">
          {items.filter(Boolean).map((item) => (
            <span key={item}>{item}</span>
          ))}
        </span>
      </button>
      {open && (
        <div className="ag-more">
          <div className="ag-tally">
            {count
              .filter((item) => item[0] > 0 || item[3])
              .map(([value, label, plural]) => (
                <span key={label}>
                  <b>{value}</b> {label}
                  {plural && value !== 1 ? "s" : ""}
                </span>
              ))}
          </div>
          {notes.length > 0 ? (
            notes.map((message) => (
              <div className="ag-note" key={message.id}>
                <div className="ag-note-h">
                  <span>
                    {clock(message.createdAt)} · {ago(message.createdAt, now)}
                  </span>
                  <span>{message.thread}</span>
                </div>
                <div className="ag-note-b">{message.body}</div>
              </div>
            ))
          ) : (
            <div className="ag-none">No messages yet.</div>
          )}
        </div>
      )}
    </article>
  )
}

export default function AgentsPanel(props) {
  const board = useBoard(props)
  const [open, setOpen] = useState("")
  const [query, setQuery] = useState("")
  const now = board.now || Math.floor(Date.now() / 1000)
  const rows = agentRows(board.tasks, board.messages, board.findings)
  const orchestrator = resolve(orchestratorOf(board.config)).id
  const needle = query.trim().toLowerCase()
  const shown = rows.filter(
    (row) =>
      !needle ||
      [row.meta.label, row.meta.role, earliest(row)?.title, row.last?.body].some((value) => value && String(value).toLowerCase().includes(needle)),
  )
  const tally = rows.reduce((acc, row) => {
    const state = stateOf(row, now)
    acc[state] = (acc[state] || 0) + 1
    return acc
  }, {})
  const summary = [
    [tally.busy, "working"],
    [tally.active, "active"],
    [tally.stale, "lease expired", "is-warn"],
    [tally.ready, "ready"],
  ].filter((item) => item[0])
  return (
    <section className="ag">
      <Bar search={<SearchBox value={query} onChange={setQuery} label="Filter agents" />}>
        <span>
          <b>{rows.length}</b> agents
        </span>
        {summary.map(([count, label, tone]) => (
          <span key={label} className={tone}>
            <b>{count}</b> {label}
          </span>
        ))}
      </Bar>
      <Notice board={board} />
      <div className="ag-list">
        {shown.map((row) => (
          <AgentRow
            key={row.id}
            row={row}
            now={now}
            orchestrator={orchestrator}
            open={open === row.id}
            onToggle={() => setOpen(open === row.id ? "" : row.id)}
          />
        ))}
        {board.live && shown.length === 0 && <div className="ag-empty">No agent matches this filter.</div>}
      </div>
    </section>
  )
}
