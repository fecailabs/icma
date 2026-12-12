import React from "react"
import { createRoot } from "react-dom/client"
import * as monaco from "monaco-editor"
import { loader } from "@monaco-editor/react"
import editorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker"
import "./styles.css"
import App from "./App.jsx"

self.MonacoEnvironment = { getWorker: () => new editorWorker() }
loader.config({ monaco })

createRoot(document.getElementById("root")).render(<App />)
