import { useEffect, useState } from "react"
import { Check, CircleAlert, Copy, Search, X } from "lucide-react"
import { cx } from "./format"
import "./kit.css"

export function Bar({ children, search }) {
  return (
    <div className="kt-bar">
      <div className="kt-sum">{children}</div>
      {search}
    </div>
  )
}

export function Notice({ board }) {
  if (board.live) return null
  const text = board.error ? "Board unreachable · " + board.error + " · " + board.endpoint : "Connecting to board…"
  return (
    <div className="kt-off" role="status">
      <CircleAlert size={13} />
      <span>{text}</span>
    </div>
  )
}

export function SearchBox({ value, onChange, label }) {
  return (
    <span className="kt-search">
      <Search size={12} />
      <input value={value} placeholder="Filter" spellCheck={false} aria-label={label} onChange={(e) => onChange(e.target.value)} />
    </span>
  )
}

export function Tag({ tone, children }) {
  return <span className={cx("kt-tag", tone && "is-" + tone)}>{children}</span>
}

export function CopyButton({ value, children }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch (e) {}
  }
  return (
    <button type="button" className={cx("kt-copy", copied && "is-done")} onClick={copy} title={value}>
      {copied ? <Check size={11} /> : <Copy size={11} />}
      {children}
    </button>
  )
}

export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])
  return (
    <aside className="kt-sheet">
      <div className="kt-sheet-h">
        <span className="kt-sheet-t">{title}</span>
        <button type="button" className="kt-sheet-x" onClick={onClose} aria-label="Close">
          <X size={12} />
        </button>
      </div>
      <div className="kt-sheet-b">{children}</div>
    </aside>
  )
}

export function Field({ label, children }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}
