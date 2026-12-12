import React, { useMemo } from "react"
import { DockviewReact } from "dockview-react"
import "dockview-react/dist/styles/dockview.css"
import { catalog } from "./registry.js"
import { makeHost } from "./PanelHost.jsx"
import { buildDefault, restoreLayout, saveLayout } from "./layout.js"

export default function Dock({ onApi, onActive }) {
  const components = useMemo(() => Object.fromEntries(catalog.map((p) => [p.id, makeHost(p.id)])), [])

  const onReady = ({ api }) => {
    if (!restoreLayout(api)) buildDefault(api)
    api.onDidLayoutChange(() => saveLayout(api))
    api.onDidActivePanelChange((p) => onActive?.(p?.id || null))
    onActive?.(api.activePanel?.id || null)
    onApi?.(api)
  }

  return <DockviewReact components={components} onReady={onReady} className="dockview-theme-icma" />
}
