const DEFAULT_ENDPOINT = "/api/state"

async function readResponse(response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || `Board isteği başarısız (${response.status})`)
  }
  return data
}

function messageEndpoint(endpoint) {
  return endpoint.replace(/\/state\/?$/, "/messages")
}

export const boardClient = {
  async getUpdates({ project, since = 0, signal, endpoint = DEFAULT_ENDPOINT }) {
    const url = new URL(endpoint, window.location.origin)
    url.searchParams.set("project", project)
    url.searchParams.set("since", String(since))
    const response = await fetch(url, { signal, headers: { Accept: "application/json" } })
    return readResponse(response)
  },

  async postMessage({ project, thread, author, body, replyTo = 0, endpoint = DEFAULT_ENDPOINT }) {
    const input = { project, thread, author, body, replyTo }
    const invoke = window.__TAURI__?.core?.invoke
    if (invoke) {
      return invoke("post_message", { input })
    }
    const response = await fetch(messageEndpoint(endpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(input),
    })
    return readResponse(response)
  },
}
