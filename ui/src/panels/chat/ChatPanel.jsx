import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDown,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Clock3,
  MessageSquareReply,
  MessagesSquare,
  RefreshCw,
  Send,
  TerminalSquare,
  UserRound,
  Wrench,
  X,
} from "lucide-react"
import { useBoard } from "./useBoard.js"
import "./chat.css"

const timeFormatter = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit" })

function formatTime(value) {
  if (!value) return "now"
  return timeFormatter.format(new Date(Number(value) * 1000))
}

function agentTone(name) {
  return [...String(name)].reduce((total, letter) => total + letter.charCodeAt(0), 0) % 5
}

function threadName(thread) {
  return String(thread).replace(/^topic:/, "#").replace(/^task:/, "task:").replace(/^finding:/, "finding:")
}

function toolEvents(tasks, findings) {
  const taskEvents = tasks.map((task) => ({
    id: `task-${task.id}`,
    at: task.updatedAt || task.createdAt,
    tool: task.status === "claimed" ? "claimTask" : task.status === "done" ? "completeTask" : "addTask",
    actor: task.claimedBy || task.createdBy || task.assignedModel || "board",
    title: task.title,
    detail: task.detail || task.result || task.id,
    status: task.status,
    kind: "task",
  }))
  const findingEvents = findings.map((finding) => ({
    id: `finding-${finding.id}`,
    at: finding.updatedAt || finding.createdAt,
    tool: finding.status === "confirmed" ? "verifyFinding" : "postFinding",
    actor: finding.verifiedBy || finding.agent || "board",
    title: finding.title || finding.vulnClass || finding.target,
    detail: finding.verifyEvidence || finding.evidence || finding.impact || finding.target,
    status: finding.status,
    kind: "finding",
  }))
  return [...taskEvents, ...findingEvents]
}

function StreamingText({ body, active, onComplete }) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const [length, setLength] = useState(active && !reduceMotion ? 0 : body.length)

  useEffect(() => {
    if (!active || reduceMotion) {
      setLength(body.length)
      onComplete()
      return
    }
    setLength(0)
    const timer = window.setInterval(() => {
      setLength((current) => {
        const next = Math.min(body.length, current + Math.max(3, Math.ceil(body.length / 36)))
        if (next >= body.length) {
          window.clearInterval(timer)
          onComplete()
        }
        return next
      })
    }, 24)
    return () => window.clearInterval(timer)
  }, [active, body, onComplete, reduceMotion])

  return (
    <span className="icma-chat-text" aria-label={body}>
      <span aria-hidden="true">{body.slice(0, length)}</span>
      {length < body.length && <span className="icma-chat-caret" aria-hidden="true" />}
    </span>
  )
}

function Message({ message, reply, streaming, onStreamComplete, onReply }) {
  const operator = message.author === "operator" || message.author === "sen"
  return (
    <article className={`icma-chat-message${operator ? " is-operator" : ""}`} data-tone={agentTone(message.author)}>
      <div className="icma-chat-avatar" aria-hidden="true">
        {operator ? <UserRound size={14} /> : <Bot size={14} />}
      </div>
      <div className="icma-chat-message-content">
        <div className="icma-chat-byline">
          <strong>{message.author}</strong>
          <time dateTime={new Date(Number(message.createdAt) * 1000).toISOString()}>{formatTime(message.createdAt)}</time>
        </div>
        <div className="icma-chat-bubble">
          {reply && <div className="icma-chat-reply-quote"><MessageSquareReply size={12} /><span>{reply.author}: {reply.body}</span></div>}
          <StreamingText body={message.body} active={streaming} onComplete={onStreamComplete} />
        </div>
        <button className="icma-chat-message-action" type="button" onClick={() => onReply(message)} aria-label={`Reply to ${message.author}`} title="Reply">
          <MessageSquareReply size={12} /> Reply
        </button>
      </div>
    </article>
  )
}

function ToolCard({ event }) {
  const [open, setOpen] = useState(false)
  const confirmed = event.status === "confirmed" || event.status === "done"
  return (
    <article className={`icma-chat-tool${confirmed ? " is-complete" : ""}`}>
      <button type="button" className="icma-chat-tool-summary" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="icma-chat-tool-icon" aria-hidden="true">
          {confirmed ? <CheckCircle2 size={15} /> : event.kind === "finding" ? <CircleDot size={15} /> : <Wrench size={15} />}
        </span>
        <span className="icma-chat-tool-copy">
          <span className="icma-chat-tool-name">{event.tool}<span>({event.id.replace(`${event.kind}-`, "")})</span></span>
          <span className="icma-chat-tool-title">{event.title}</span>
        </span>
        <span className={`icma-chat-status is-${event.status}`}>{event.status}</span>
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>
      {open && (
        <div className="icma-chat-tool-detail">
          <div><Bot size={12} />{event.actor}<time>{formatTime(event.at)}</time></div>
          <p>{event.detail || "No detail has been recorded."}</p>
        </div>
      )}
    </article>
  )
}

function LoadingFeed() {
  return (
    <div className="icma-chat-loading" aria-label="Loading messages" aria-busy="true">
      {[0, 1, 2].map((item) => <div className="icma-chat-skeleton" key={item}><span /><div><i /><i /></div></div>)}
    </div>
  )
}

export default function ChatPanel({
  project = "icma-ide",
  thread = "topic:icma-ide",
  author = "operator",
  client,
  endpoint,
  pollInterval,
}) {
  const [activeThread, setActiveThread] = useState(thread)
  const [showTools, setShowTools] = useState(true)
  const [draft, setDraft] = useState("")
  const [replyTo, setReplyTo] = useState(null)
  const [unseen, setUnseen] = useState(0)
  const [sendError, setSendError] = useState("")
  const feedRef = useRef(null)
  const textRef = useRef(null)
  const stickToBottom = useRef(true)
  const previousCount = useRef(0)
  const board = useBoard({ project, client, endpoint, pollInterval })

  useEffect(() => setActiveThread(thread), [thread])

  const threads = useMemo(() => {
    const values = new Set([thread, activeThread, "topic:operator"])
    board.messages.forEach((message) => values.add(message.thread))
    return [...values].filter(Boolean).sort()
  }, [activeThread, board.messages, thread])

  const timeline = useMemo(() => {
    const messages = board.messages
      .filter((message) => message.thread === activeThread)
      .map((message) => ({ ...message, timelineType: "message", at: message.createdAt }))
    const events = showTools ? toolEvents(board.tasks, board.findings).map((event) => ({ ...event, timelineType: "tool" })) : []
    return [...messages, ...events].sort((left, right) => Number(left.at) - Number(right.at) || String(left.id).localeCompare(String(right.id), undefined, { numeric: true }))
  }, [activeThread, board.findings, board.messages, board.tasks, showTools])

  const orchestrator = board.config.find((item) => item.key === "orchestrator")?.value

  useEffect(() => {
    const feed = feedRef.current
    if (!feed) return
    if (stickToBottom.current) {
      feed.scrollTo({ top: feed.scrollHeight, behavior: previousCount.current ? "smooth" : "auto" })
      setUnseen(0)
    } else if (timeline.length > previousCount.current) {
      setUnseen((count) => count + timeline.length - previousCount.current)
    }
    previousCount.current = timeline.length
  }, [timeline.length])

  useEffect(() => {
    const textarea = textRef.current
    if (!textarea) return
    textarea.style.height = "0px"
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`
  }, [draft])

  const scrollToBottom = () => {
    stickToBottom.current = true
    setUnseen(0)
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" })
  }

  const onFeedScroll = () => {
    const feed = feedRef.current
    if (!feed) return
    const nearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 72
    stickToBottom.current = nearBottom
    if (nearBottom) setUnseen(0)
  }

  const chooseReply = (message) => {
    setReplyTo(message)
    textRef.current?.focus()
  }

  const submit = async () => {
    const clean = draft.trim()
    if (!clean || board.sending) return
    let target = activeThread
    let body = clean
    if (clean.startsWith("/ask ")) {
      target = "topic:operator"
      body = clean.slice(5).trim()
    }
    setSendError("")
    const sent = await board.sendMessage({ thread: target, author, body, replyTo: replyTo?.id || 0 })
    if (sent) {
      setDraft("")
      setReplyTo(null)
      stickToBottom.current = true
      window.setTimeout(scrollToBottom, 0)
    } else {
      setSendError("The message could not be written to the board. Your draft is preserved; check the connection and try again.")
    }
  }

  const onKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  const connected = board.status === "connected"

  return (
    <section className="icma-chat" aria-label="icma agent discussion">
      <header className="icma-chat-header">
        <div className="icma-chat-context">
          <MessagesSquare size={15} aria-hidden="true" />
          <select value={activeThread} onChange={(event) => { setActiveThread(event.target.value); setReplyTo(null); stickToBottom.current = true }} aria-label="Discussion channel">
            {threads.map((item) => <option value={item} key={item}>{threadName(item)}</option>)}
          </select>
        </div>
        <div className="icma-chat-header-actions">
          <button type="button" className={`icma-chat-tool-toggle${showTools ? " is-active" : ""}`} onClick={() => setShowTools((value) => !value)} aria-pressed={showTools} title="Show or hide tool events">
            <TerminalSquare size={13} /><span>Tools</span>
          </button>
          <span className={`icma-chat-connection is-${board.status}`} title={board.lastSync ? `Last synced: ${new Date(board.lastSync).toLocaleTimeString("en-US")}` : "Syncing with the board"}>
            <span />{connected ? "live" : board.status === "error" ? "offline" : "connecting"}
          </span>
          <button type="button" className="icma-chat-icon-button" onClick={() => board.refresh()} disabled={board.status === "loading"} aria-label="Refresh board feed" title="Refresh">
            <RefreshCw size={14} className={board.status === "loading" ? "is-spinning" : ""} />
          </button>
        </div>
      </header>

      <div className="icma-chat-subheader">
        <span>{project}</span>
        {orchestrator && <span>orchestrator: <strong>{orchestrator}</strong></span>}
      </div>

      {board.status === "error" && (
        <div className="icma-chat-alert" role="alert">
          <span>{board.error}. Retry the feed.</span>
          <button type="button" onClick={() => board.refresh()}><RefreshCw size={12} />Retry</button>
        </div>
      )}

      <div className="icma-chat-feed-wrap">
        <div className="icma-chat-feed" ref={feedRef} onScroll={onFeedScroll} role="log" aria-live="polite" aria-relevant="additions text">
          {board.status === "loading" && !timeline.length ? <LoadingFeed /> : timeline.length === 0 ? (
            <div className="icma-chat-empty">
              <MessagesSquare size={22} />
              <strong>No messages in this channel yet</strong>
              <p>Start the conversation. Agent replies and board events will appear here.</p>
            </div>
          ) : timeline.map((item) => item.timelineType === "message" ? (
            <Message
              key={`message-${item.id}`}
              message={item}
              reply={board.messages.find((message) => message.id === item.replyTo)}
              streaming={board.streamingIds.has(item.id)}
              onStreamComplete={() => board.finishStreaming(item.id)}
              onReply={chooseReply}
            />
          ) : <ToolCard key={item.id} event={item} />)}
        </div>
        {unseen > 0 && <button type="button" className="icma-chat-unseen" onClick={scrollToBottom}><ArrowDown size={13} />{unseen} new {unseen === 1 ? "event" : "events"}</button>}
      </div>

      <footer className="icma-chat-composer">
        {replyTo && (
          <div className="icma-chat-replying">
            <MessageSquareReply size={13} />
            <span><strong>{replyTo.author}</strong>{replyTo.body}</span>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply"><X size={13} /></button>
          </div>
        )}
        {sendError && <div className="icma-chat-send-error" role="alert">{sendError}</div>}
        <div className="icma-chat-input-row">
          <textarea
            ref={textRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Message the agents…"
            aria-label={`Message ${threadName(activeThread)}`}
            rows={1}
            disabled={board.sending}
          />
          <button type="button" className="icma-chat-send" onClick={submit} disabled={!draft.trim() || board.sending} aria-label="Send message" title="Send · Enter">
            {board.sending ? <RefreshCw size={15} className="is-spinning" /> : <Send size={15} />}
          </button>
        </div>
        <div className="icma-chat-composer-meta">
          <span><Clock3 size={11} />{activeThread === "topic:operator" ? "operator channel" : threadName(activeThread)}</span>
          <span><Check size={11} />Enter to send · Shift+Enter for a new line</span>
        </div>
      </footer>
    </section>
  )
}
