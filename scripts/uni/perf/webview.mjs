const connect = async target => {
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve,reject) => { socket.onopen = resolve; socket.onerror = reject })
  let seq = 0
  const pending = new Map()
  socket.onmessage = e => {
    const {id, result, error} = JSON.parse(e.data)
    if (!pending.has(id)) return
    const {resolve, reject} = pending.get(id)
    pending.delete(id)
    if (error) reject(Error(error.message))
    else resolve(result)
  }
  function send(method, params) {
    return new Promise((resolve,reject) => {
      pending.set(++seq, {resolve,reject})
      socket.send(JSON.stringify({id:seq,method,params}))
    })
  }
  async function run(expression) {
    const r = await send('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true})
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || 'Evaluation failed')
    return r.result.value
  }
  return {socket,send,run}
}

export async function withBench(port, measure) {
  return withPage(port, "document.querySelector('.roam-page') && window.GlassRoam?.revision", measure)
}

// Only the dedicated tabs check may interact with the normal app. Never let a
// component benchmark remount that page or overwrite a saved trip.
export async function withProductionRoam(port, measure) {
  return withPage(port, "document.querySelector('.roam-page .brand small')?.innerText==='ROAM' && !window.GlassRoam?.revision && !document.hidden", measure)
}

async function withPage(port, selector, measure) {
  const targets = await (await fetch('http://127.0.0.1:' + Number(port) + '/json/list')).json()
  let matched = false
  for (const target of targets) {
    const client = await connect(target)
    try {
      const revision = await client.run(selector)
      if (!revision) continue
      matched = true
      await measure(client,revision)
      break
    } finally { client.socket.close() }
  }
  if (!matched) throw Error('No matching Roam build on this forwarded port')
}
