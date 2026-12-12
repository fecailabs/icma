import { useState } from "react"
import { useBoard } from "../agents/board"
import { ago, cx, shortId, stamp } from "../agents/format"
import { resolve } from "../agents/roster"
import { Bar, CopyButton, Field, Notice, SearchBox, Sheet, Tag } from "../agents/kit"
import "../agents/base.css"
import "./findings.css"

const STATUSES = [
  { id: "new", label: "new" },
  { id: "verifying", label: "verifying", tone: "warn" },
  { id: "confirmed", label: "confirmed", tone: "fg" },
  { id: "rejected", label: "rejected" },
]
const SEVERITIES = [
  { id: "critical", label: "critical" },
  { id: "high", label: "high" },
  { id: "medium", label: "medium" },
  { id: "low", label: "low" },
  { id: "info", label: "info" },
]
const sevRank = Object.fromEntries(SEVERITIES.map((item, index) => [item.id, SEVERITIES.length - index]))
const INFO = SEVERITIES[SEVERITIES.length - 1]
const sevTone = { critical: "danger", high: "danger", medium: "warn" }
const HEAD = ["Severity", "Finding", "Target", "Finder → verifier", "Conf.", "Status", "Updated"]

const pct = (value) => Math.round((value || 0) * 100)

function byWeight(a, b) {
  return (sevRank[b.severity] || 0) - (sevRank[a.severity] || 0) || (b.confidence || 0) - (a.confidence || 0) || b.updatedAt - a.updatedAt
}

function Filter({ className, on, label, count, onClick }) {
  return (
    <button type="button" className={cx("fd-f", className, on && "on")} onClick={onClick} aria-pressed={on}>
      {label}
      {count !== undefined && <b> {count}</b>}
    </button>
  )
}

function Row({ finding, now, onOpen }) {
  const finder = finding.agent ? resolve(finding.agent) : null
  const verifier = finding.verifiedBy ? resolve(finding.verifiedBy) : null
  const sev = SEVERITIES.find((item) => item.id === finding.severity) || INFO
  const status = STATUSES.find((item) => item.id === finding.status)
  const title = finding.title || finding.vulnClass
  return (
    <button type="button" className={cx("fd-row", "sev-" + sev.id, "st-" + finding.status)} onClick={() => onOpen(finding.id)} title={title}>
      <span className="fd-c fd-c-sev">{sev.label}</span>
      <span className="fd-c fd-c-title">{title}</span>
      <span className="fd-c fd-c-target">{[finding.target, finding.endpoint].filter(Boolean).join(" ")}</span>
      <span className="fd-c fd-c-who">
        {finder && finder.label}
        {verifier && (finder ? " → " : "by ") + verifier.label}
      </span>
      <span className="fd-c fd-c-conf" title={"confidence " + pct(finding.confidence) + "%"}>
        <i style={{ "--w": pct(finding.confidence) + "%" }} />
        {pct(finding.confidence)}
      </span>
      <span className="fd-c fd-c-status">{status ? status.label : finding.status}</span>
      <span className="fd-c fd-c-time">{ago(finding.updatedAt, now)}</span>
    </button>
  )
}

function FindingSheet({ finding, now, onClose }) {
  const finder = finding.agent ? resolve(finding.agent) : null
  const verifier = finding.verifiedBy ? resolve(finding.verifiedBy) : null
  const sev = SEVERITIES.find((item) => item.id === finding.severity) || INFO
  const status = STATUSES.find((item) => item.id === finding.status) || { tone: "", label: finding.status }
  const place = [finding.target, finding.endpoint, finding.param ? "(" + finding.param + ")" : ""].filter(Boolean).join(" ")
  const scope = finding.inScope === 1 ? "in scope" : finding.inScope === 0 ? "out of scope" : ""
  return (
    <Sheet title="Finding" onClose={onClose}>
      <div className="kt-tags">
        <Tag tone={sevTone[sev.id]}>{sev.label}</Tag>
        <Tag tone={status.tone}>{status.label}</Tag>
        {finding.surface && <Tag>{finding.surface}</Tag>}
        {scope && <Tag tone={finding.inScope === 0 ? "warn" : null}>{scope}</Tag>}
      </div>
      <h3 className="kt-sheet-title">{finding.title || finding.vulnClass}</h3>
      <dl className="kt-dl">
        <Field label="id">
          <CopyButton value={finding.id}>{finding.id}</CopyButton>
        </Field>
        <Field label="class">{finding.vulnClass}</Field>
        {place && <Field label="target">{place}</Field>}
        <Field label="found by">{finder ? finder.label : "—"}</Field>
        <Field label="verified by">{verifier ? verifier.label : "not yet"}</Field>
        <Field label="confidence">{pct(finding.confidence)}%</Field>
        <Field label="found">{stamp(finding.createdAt)}</Field>
        <Field label="updated">{ago(finding.updatedAt, now)}</Field>
        {finding.taskId && (
          <Field label="task">
            <CopyButton value={"task:" + finding.taskId}>task:{shortId(finding.taskId)}</CopyButton>
          </Field>
        )}
        <Field label="channel">
          <CopyButton value={"finding:" + finding.id}>finding:{shortId(finding.id)}</CopyButton>
        </Field>
        <Field label="fingerprint">
          <CopyButton value={finding.fingerprint}>{shortId(finding.fingerprint)}</CopyButton>
        </Field>
      </dl>
      <div className="kt-sec">Evidence</div>
      <pre className="kt-pre">{finding.evidence || "—"}</pre>
      <div className="kt-sec">Impact</div>
      <div className="kt-text">{finding.impact || "—"}</div>
      {finding.verifyEvidence && (
        <>
          <div className="kt-sec">Verification evidence</div>
          <pre className="kt-pre">{finding.verifyEvidence}</pre>
        </>
      )}
    </Sheet>
  )
}

export default function FindingsPanel(props) {
  const board = useBoard(props)
  const [status, setStatus] = useState("")
  const [severities, setSeverities] = useState(SEVERITIES.map((item) => item.id))
  const [query, setQuery] = useState("")
  const [activeId, setActiveId] = useState("")
  const now = board.now || Math.floor(Date.now() / 1000)
  const needle = query.trim().toLowerCase()
  const counts = board.findings.reduce((acc, finding) => {
    acc[finding.status] = (acc[finding.status] || 0) + 1
    return acc
  }, {})
  const list = board.findings
    .filter((finding) => (!status || finding.status === status) && severities.includes(finding.severity))
    .filter((finding) =>
      !needle ||
      [finding.title, finding.vulnClass, finding.target, finding.endpoint, finding.param, finding.agent, finding.verifiedBy, finding.id].some(
        (value) => value && String(value).toLowerCase().includes(needle),
      ),
    )
    .sort(byWeight)
  const active = activeId ? board.findings.find((finding) => finding.id === activeId) : null
  const toggle = (id) => setSeverities(severities.includes(id) ? severities.filter((item) => item !== id) : severities.concat(id))
  return (
    <section className="fd">
      <Bar search={<SearchBox value={query} onChange={setQuery} label="Filter findings" />}>
        <span>
          <b>{board.findings.length}</b> findings
        </span>
        <span>
          <b>{counts.confirmed || 0}</b> confirmed
        </span>
      </Bar>
      <Notice board={board} />
      <div className="fd-bar">
        <Filter on={!status} label="all" count={board.findings.length} onClick={() => setStatus("")} />
        {STATUSES.map((item) => (
          <Filter
            key={item.id}
            on={status === item.id}
            label={item.label}
            count={counts[item.id] || 0}
            onClick={() => setStatus(status === item.id ? "" : item.id)}
          />
        ))}
        <span className="fd-sep" />
        {SEVERITIES.map((item) => (
          <Filter key={item.id} className="is-multi" on={severities.includes(item.id)} label={item.label} onClick={() => toggle(item.id)} />
        ))}
      </div>
      <div className="fd-body">
        <div className="fd-list">
          <div className="fd-head">
            {HEAD.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          {list.map((finding) => (
            <Row key={finding.id} finding={finding} now={now} onOpen={setActiveId} />
          ))}
          {list.length === 0 && (
            <div className="kt-empty">
              {board.findings.length === 0 ? (
                <>
                  No findings yet.
                  <br />
                  Agents post findings here; independent verification promotes them to confirmed.
                </>
              ) : (
                "No findings match these filters."
              )}
            </div>
          )}
        </div>
        {active && <FindingSheet key={active.id} finding={active} now={now} onClose={() => setActiveId("")} />}
      </div>
    </section>
  )
}
