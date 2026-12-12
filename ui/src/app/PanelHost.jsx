import React, { Component, Suspense } from "react"
import { byId, lazyPanel } from "./registry.js"
import { useShell } from "./shell.js"
import { boardUrl } from "./platform.js"
import Placeholder from "./Placeholder.jsx"

class Boundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="h-full overflow-auto bg-panel-2 p-4 font-mono text-xs text-destructive">
        <div className="mb-2 font-semibold">{this.props.id} paneli çöktü</div>
        <pre className="whitespace-pre-wrap text-muted-foreground">{String(this.state.error?.stack || this.state.error)}</pre>
        <button className="mt-3 cursor-pointer text-primary underline" onClick={() => this.setState({ error: null })}>
          yeniden dene
        </button>
      </div>
    )
  }
}

function Loading() {
  return <div className="grid h-full place-items-center bg-panel-2 font-mono text-[11px] text-dim">yükleniyor…</div>
}

export function makeHost(id) {
  function Host(props) {
    const shell = useShell()
    const def = byId[id]
    const Comp = lazyPanel(id)
    if (!Comp) return <Placeholder def={def} />
    return (
      <Boundary id={id}>
        <Suspense fallback={<Loading />}>
          <div className="h-full min-h-0 overflow-hidden bg-panel-2">
            <Comp
              project={shell.project}
              endpoint={boardUrl("/api/state")}
              shell={shell}
              panelApi={props.api}
              containerApi={props.containerApi}
              params={props.params}
            />
          </div>
        </Suspense>
      </Boundary>
    )
  }
  Host.displayName = `Panel(${id})`
  return Host
}
