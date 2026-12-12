import React, { useEffect, useRef } from "react"
import Editor from "@monaco-editor/react"
import { DockviewReact } from "dockview-react"
import "dockview-react/dist/styles/dockview.css"
import { Terminal } from "@xterm/xterm"
import { FitAddon } from "@xterm/addon-fit"
import "@xterm/xterm/css/xterm.css"
import { Users, Target, Diamond, Sparkles, Hexagon, Globe, Settings, Play } from "lucide-react"

const FINDING = `# finding #f12 — JWT alg:none kabulu

target: api.acme.com/auth/verify
class: jwt-alg-none   severity: high

## PoC (tekrar uretilebilir)
curl -s api.acme.com/auth/verify \\
  -H "Authorization: Bearer $TOKEN_NONE"
# -> 200 OK, imza dogrulanmadan oturum acildi

impact: herhangi bir kullanici kimligine gecis
status: verifying (claude-sonnet)
`

const AGENTS = [
  { nm: "recon", model: "gemini-flash", state: "work", task: "*.acme.com subdomain + endpoint kesfi — 142 host", meta: "claimed 4dk · #a31f" },
  { nm: "exploiter", model: "grok-3.6", state: "work", task: "/api/order?id= IDOR deniyor — yetkisiz kayit okundu", meta: "claimed 2dk · #b07c" },
  { nm: "exploiter", model: "deepseek", state: "claim", task: "JWT alg:none hipotezi — dogrulama bekliyor", meta: "finding #f12 · conf 0.6" },
  { nm: "verifier", model: "claude-sonnet", state: "work", task: "finding #f12'yi bagimsiz tekrar uretiyor", meta: "bulan \u2260 dogrulayan" },
  { nm: "dev", model: "kimi-3.1", state: "idle", task: "bosta — dev kuyrugu", meta: "idle 1dk" },
  { nm: "dev", model: "cursor", state: "idle", task: "bosta", meta: "idle 3dk" },
]

const CHAT = [
  { who: "grok · exploiter", cls: "gr", mdl: "grok-3.6", body: "alg:none ile imzasiz token kabul ediliyor gibi. 200 dondu, confidence 0.6 koydum." },
  { who: "deepseek · orchestrator", cls: "ds", mdl: "deepseek-v4", body: "Confirmed saymadan verifier bagimsiz uretsin. @claude finding #f12'yi al." },
  { who: "claude · verifier", cls: "cl", mdl: "claude-sonnet", body: "Ikinci hesapla alg:none ile tekrar urettim \u2192 200. confirmed isaretliyorum." },
  { who: "sen · operator", cls: "op", mdl: "human", body: "guzel, severity high kalsin. report taslagini hazirlayin." },
]

function AgentsPanel() {
  return (
    <div className="pane agents">
      {AGENTS.map((a, i) => (
        <div className={"agent " + a.state} key={i}>
          <div className="arow"><span className="pulse" /><span className="nm">{a.nm}</span><span className="role">{a.model}</span></div>
          <div className="atask">{a.task}</div>
          <div className="ameta">{a.meta}</div>
        </div>
      ))}
    </div>
  )
}

function EditorPanel() {
  return (
    <Editor
      height="100%"
      defaultLanguage="markdown"
      defaultValue={FINDING}
      theme="icma-dark"
      beforeMount={(m) => {
        m.editor.defineTheme("icma-dark", {
          base: "vs-dark", inherit: true,
          rules: [{ token: "keyword", foreground: "2dd4bf" }],
          colors: { "editor.background": "#0d1117", "editorLineNumber.foreground": "#2f3b4d", "editor.lineHighlightBackground": "#121a24" },
        })
      }}
      options={{ fontFamily: "JetBrains Mono, monospace", fontSize: 12.5, minimap: { enabled: true }, lineNumbers: "on", scrollBeyondLastLine: false, renderLineHighlight: "all" }}
    />
  )
}

function TerminalPanel() {
  const ref = useRef(null)
  useEffect(() => {
    const term = new Terminal({
      theme: { background: "#0f1620", foreground: "#a8b6c8", cursor: "#2dd4bf", green: "#34d399", brightBlack: "#47566a" },
      fontFamily: "JetBrains Mono, monospace", fontSize: 12, cursorBlink: true, rows: 10,
    })
    const fit = new FitAddon()
    term.loadAddon(fit)
    term.open(ref.current)
    try { fit.fit() } catch (e) {}
    setTimeout(() => { try { fit.fit() } catch (e) {} }, 120)
    const w = (s) => term.writeln(s)
    w("\x1b[38;2;45;212;191mrecon@icma\x1b[0m:\x1b[38;2;71;86;106m~/acme\x1b[0m$ icma claim --kind hunt --model gemini")
    w("\x1b[38;2;71;86;106mclaimed task #a31f — subdomain kesfi\x1b[0m")
    w("\x1b[38;2;52;211;153m[+]\x1b[0m 142 host, 37 parametreli endpoint bulundu")
    w("\x1b[38;2;45;212;191mrecon@icma\x1b[0m:\x1b[38;2;71;86;106m~/acme\x1b[0m$ icma post-finding --class info --target acme.com")
    w("\x1b[38;2;52;211;153mnew\x1b[0m finding #a90 kaydedildi · board'a dustu")
    term.write("\x1b[38;2;45;212;191mrecon@icma\x1b[0m:\x1b[38;2;71;86;106m~/acme\x1b[0m$ ")
    const onR = () => { try { fit.fit() } catch (e) {} }
    window.addEventListener("resize", onR)
    return () => { window.removeEventListener("resize", onR); term.dispose() }
  }, [])
  return <div className="pane term" ref={ref} />
}

function ChatPanel() {
  return (
    <div className="pane chat">
      <div className="msgs">
        {CHAT.map((m, i) => (
          <div className={"m " + m.cls} key={i}>
            <div className="who"><span className="tag">{m.who}</span><span className="mdl">{m.mdl}</span></div>
            <div className="bubble">{m.body}</div>
          </div>
        ))}
        <div className="toolcard">⚙ verifyFinding(f12) → <b>confirmed</b></div>
      </div>
      <div className="composer">
        <div className="chips"><span className="chip">skills: exploit, web</span><span className="chip">mcp: icma</span><span className="chip">browser: chrome</span></div>
        <div className="box">bir mesaj yaz ya da /task, /ask, /scope ...</div>
      </div>
    </div>
  )
}

const components = { agents: AgentsPanel, editor: EditorPanel, terminal: TerminalPanel, chat: ChatPanel }

function Dock() {
  const onReady = (event) => {
    const api = event.api
    const agents = api.addPanel({ id: "agents", component: "agents", title: "Ajanlar" })
    agents.api.setSize({ width: 280 })
    const editor = api.addPanel({ id: "editor", component: "editor", title: "finding_f12.md", position: { referencePanel: "agents", direction: "right" } })
    api.addPanel({ id: "chat", component: "chat", title: "Tartisma · #finding:f12", position: { referencePanel: "editor", direction: "right" } })
    api.addPanel({ id: "terminal", component: "terminal", title: "terminal", position: { referencePanel: "editor", direction: "below" } })
  }
  return <DockviewReact components={components} onReady={onReady} className="dockview-theme-abyss icma-dock" />
}

export default function App() {
  return (
    <div className="app">
      <div className="topbar">
        <div className="logo">icmâ <span>/ ide</span></div>
        <div className="proj"><span className="dot" />acme-engagement</div>
        <div className="orch">orchestrator: <b>deepseek</b></div>
        <div className="spacer" />
        <div className="chip live"><span className="d" />8 ajan bagli</div>
        <button className="run"><Play size={11} /> gorevi baslat</button>
      </div>
      <div className="main">
        <div className="rail">
          <div className="ic on"><Users size={17} /></div>
          <div className="ic"><Target size={17} /></div>
          <div className="ic"><Diamond size={17} /></div>
          <div className="ic"><Sparkles size={17} /></div>
          <div className="ic"><Hexagon size={17} /></div>
          <div className="ic"><Globe size={17} /></div>
          <div className="sep" />
          <div className="ic"><Settings size={17} /></div>
        </div>
        <div className="dockwrap"><Dock /></div>
      </div>
      <div className="status">
        <span className="s"><span className="d" />icma board bagli</span>
        <span className="s">proje: acme-engagement</span>
        <span className="s">acik 3 · claimed 2 · confirmed 1</span>
        <span className="right">skills 8 · mcp 4 · RAM 41MB · tauri</span>
      </div>
    </div>
  )
}
