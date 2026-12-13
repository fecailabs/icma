import React, { useCallback, useMemo, useState } from "react"
import Dock from "./Dock.jsx"
import TopBar from "./TopBar.jsx"
import ActivityRail from "./ActivityRail.jsx"
import StatusBar from "./StatusBar.jsx"
import { ShellContext } from "./shell.js"
import { useBoardState } from "./useBoardState.js"
import { buildDefault, clearLayout, openPanel } from "./layout.js"

function initialProject() {
  const q = new URLSearchParams(window.location.search).get("project")
  return q || localStorage.getItem("icma.project") || "icma-ide"
}

export default function App() {
  const [project, setProjectState] = useState(initialProject)
  const [api, setApi] = useState(null)
  const [active, setActive] = useState(null)
  const board = useBoardState(project)

  const setProject = useCallback((p) => {
    localStorage.setItem("icma.project", p)
    setProjectState(p)
  }, [])

  const open = useCallback((id) => api && openPanel(api, id), [api])

  const reset = useCallback(() => {
    if (!api) return
    clearLayout()
    buildDefault(api)
  }, [api])

  const shell = useMemo(() => ({ project, setProject, board, api, open }), [project, setProject, board, api, open])

  return (
    <ShellContext.Provider value={shell}>
      <div className="grid h-screen grid-rows-[38px_1fr_24px]">
        <TopBar />
        <div className="grid min-h-0 grid-cols-[48px_1fr]">
          <ActivityRail active={active} onOpen={open} onReset={reset} />
          <main className="relative min-w-0">
            <Dock onApi={setApi} onActive={setActive} />
          </main>
        </div>
        <StatusBar />
      </div>
    </ShellContext.Provider>
  )
}
