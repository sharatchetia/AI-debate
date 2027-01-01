export async function request(path, body, signal, token = '') {
  const res = await fetch('/api' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body),
    signal,
  })
  const data = await res.json().catch(() => ({ error: 'Server unavailable. Start AI Arena and reload.' }))
  if (!res.ok || data.error)
    throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status })
  return data
}
