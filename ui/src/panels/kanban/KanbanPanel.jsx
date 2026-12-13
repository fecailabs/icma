import { Fragment, useMemo, useState } from "react"
import { useBoard } from "../agents/board"
import { ago, cx, parseJson, shortId, span, stamp } from "../agents/format"
import { resolve } from "../agents/roster"
import { Bar, CopyButton, Field, Notice, SearchBox, Sheet, Tag } from "../agents/kit"
import "../agents/base.css"
import "./kanban.css"

const COLUMNS = [
  { id: "open", title: "Open", statuses: ["open"], empty: "Queue is empty" },
  { id: "claimed", title: "In progress", statuses: ["claimed"], empty: "Nobody has claimed" },
  { id: "done", title: "Done", statuses: ["done"], empty: "Nothing finished yet" },
  { id: "stuck", title: "Blocked", statuses: ["failed", "blocked"], empty: "No blockers" },
]
const statusLabel = { open: "open", claimed: "in progress", done: "done", failed: "failed", blocked: "blocked" }
const statusTone = { open: "", claimed: "is-fg", done: "", failed: "is-danger", blocked: "is-warn" }

export function columnize(tasks) {
  const children = {}
  const cols = { open: [], claimed: [], done: [], stuck: [] }
  tasks.forEach((task) => {
    if (task.parentId) children[task.parentId] = (children[task.parentId] || 0) + 1
    const col = COLUMNS.find((item) => item.statuses.includes(task.status))
    cols[col ? col.id : "open"].push(task)
  })
  const queue = (a, b) => (a.priority || 3) - (b.priority || 3) || a.createdAt - b.createdAt
  const recent = (a, b) => b.updatedAt - a.updatedAt
  cols.open.sort(queue)
  cols.claimed.sort(queue)
  cols.done.sort(recent)
  cols.stuck.sort(recent)
  return { cols, children }
}

function Card({ task, subs, now, onOpen }) {
  const meta = resolve(task.claimedBy || task.assignedModel)
  const priority = task.priority || 3
  const closed = task.status === "done" || task.status === "failed" || task.status === "blocked"
  const stale = task.status === "claimed" && task.leaseUntil && task.leaseUntil < now
  return (
    <button type="button" className={cx("kb-card", "is-" + task.status, "is-p" + priority)} onClick={() => onOpen(task.id)}>
      <span className="kb-tags">
        <span className="kb-kind">{task.kind}</span>
        <span className={cx("kb-pri", priority === 1 && "is-danger", priority === 2 && "is-warn")}>P{priority}</span>
        {meta.id && <span className="kb-owner">{task.claimedBy ? meta.label : "→ " + meta.label}</span>}
        {task.parentId && <span>↳ {shortId(task.parentId)}</span>}
        {subs > 0 && <span>+{subs} subtask{subs > 1 ? "s" : ""}</span>}
      </span>
      <span className="kb-title">{task.title}</span>
      <span className="kb-foot">
        <span>{shortId(task.id)}</span>
        {stale ? <span className="kb-stale">lease expired</span> : <span>{task.status === "claimed" ? "for " + span(task.updatedAt, now) : ago(task.updatedAt, now)}</span>}
      </span>
      {closed && task.result && <span className="kb-res">{task.result}</span>}
    </button>
  )
}

function TaskSheet({ task, now, onClose }) {
  const meta = task.claimedBy ? resolve(task.claimedBy) : resolve(task.assignedModel)
  const assigned = task.assignedModel ? resolve(task.assignedModel) : null
  const creator = task.createdBy ? resolve(task.createdBy) : null
  const payload = parseJson(task.payload)
  const files = payload && Array.isArray(payload.files) ? payload.files : []
  const area = payload && payload.area ? String(payload.area) : ""
  const rest = payload && typeof payload === "object" ? Object.fromEntries(Object.entries(payload).filter(([key]) => key !== "area" && key !== "files")) : {}
  const lease =
    task.status !== "claimed" || !task.leaseUntil
      ? ""
      : task.leaseUntil < now
        ? "expired"
        : Math.max(0, Math.round(task.leaseUntil - now)) + "s left"
  return (
    <Sheet title="Task" onClose={onClose}>
      <div className="kt-tags">
        <Tag>{task.kind}</Tag>
        <Tag tone={task.priority === 1 ? "danger" : task.priority === 2 ? "warn" : null}>P{task.priority || 3}</Tag>
        {meta.id && <Tag tone="fg">{meta.label}</Tag>}
        <Tag tone={statusTone[task.status]}>{statusLabel[task.status] || task.status}</Tag>
      </div>
      <h3 className="kt-sheet-title">{task.title}</h3>
      <dl className="kt-dl">
        <Field label="id">
          <CopyButton value={task.id}>{task.id}</CopyButton>
        </Field>
        <Field label="assigned">{assigned ? assigned.label : "any agent"}</Field>
        {task.claimedBy && (
          <Field label="claimed by">
            {meta.label}
            {task.status === "claimed" ? " · for " + span(task.updatedAt, now) : ""}
          </Field>
        )}
        {lease && <Field label="lease">{lease}</Field>}
        {task.parentId && (
          <Field label="parent">
            <CopyButton value={task.parentId}>{shortId(task.parentId)}</CopyButton>
          </Field>
        )}
        <Field label="project">{task.project}</Field>
        {area && <Field label="area">{area}</Field>}
        {files.length > 0 && (
          <Field label="files">
            <ul className="kt-files">
              {files.map((file, index) => (
                <li key={file + "@" + index}>{file}</li>
              ))}
            </ul>
          </Field>
        )}
        <Field label="created by">{creator ? creator.label : "—"}</Field>
        <Field label="created">{stamp(task.createdAt)}</Field>
        <Field label="channel">
          <CopyButton value={"task:" + task.id}>task:{shortId(task.id)}</CopyButton>
        </Field>
      </dl>
      {[
        ["Details", task.detail],
        ["Result", task.result],
      ].map(([label, text]) =>
        text ? (
          <Fragment key={label}>
            <div className="kt-sec">{label}</div>
            <div className="kt-text">{text}</div>
          </Fragment>
        ) : null,
      )}
      {Object.keys(rest).length > 0 && (
        <>
          <div className="kt-sec">Payload</div>
          <pre className="kt-pre">{JSON.stringify(rest, null, 2)}</pre>
        </>
      )}
    </Sheet>
  )
}

export default function KanbanPanel(props) {
  const board = useBoard(props)
  const [query, setQuery] = useState("")
  const [activeId, setActiveId] = useState("")
  const now = board.now || Math.floor(Date.now() / 1000)
  const { cols, children } = useMemo(() => columnize(board.tasks), [board.tasks])
  const needle = query.trim().toLowerCase()
  const match = (task) =>
    !needle ||
    [task.title, task.id, task.kind, task.claimedBy, task.assignedModel, task.createdBy].some((value) => value && String(value).toLowerCase().includes(needle))
  const visible = Object.fromEntries(Object.entries(cols).map(([id, list]) => [id, list.filter(match)]))
  const active = activeId ? board.tasks.find((task) => task.id === activeId) : null
  return (
    <section className="kb">
      <Bar search={<SearchBox value={query} onChange={setQuery} label="Filter tasks" />}>
        {[
          [cols.open.length, "open"],
          [cols.claimed.length, "in progress"],
          [cols.done.length, "done"],
          [cols.stuck.length, "blocked", "is-warn"],
        ]
          .filter((item) => item[0] || item[1] !== "blocked")
          .map(([count, label, tone]) => (
            <span key={label} className={tone}>
              <b>{count}</b> {label}
            </span>
          ))}
      </Bar>
      <Notice board={board} />
      <div className="kb-body">
        <div className="kb-board">
          {COLUMNS.map((col) => (
            <section className="kb-col" data-col={col.id} key={col.id}>
              <header className="kb-col-h">
                <i />
                {col.title}
                <b>{cols[col.id].length}</b>
              </header>
              <div className="kb-cards">
                {visible[col.id].map((task) => (
                  <Card key={task.id} task={task} subs={children[task.id] || 0} now={now} onOpen={setActiveId} />
                ))}
                {visible[col.id].length === 0 && <div className="kb-empty">{needle ? "No match" : col.empty}</div>}
              </div>
            </section>
          ))}
        </div>
        {active && <TaskSheet task={active} now={now} onClose={() => setActiveId("")} />}
      </div>
    </section>
  )
}
