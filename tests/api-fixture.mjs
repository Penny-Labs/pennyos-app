import { createServer } from 'node:http'

// These are the exact plain-text bodies from PennyOS API Phase 0.
const responses = {
  ready: [200, 'OK'],
  'not-ready': [503, 'NOT READY'],
  malformed: [200, 'unexpected content'],
  empty: [200, ''],
}
let scenario = 'ready'

createServer((request, response) => {
  if (request.method === 'POST' && request.url?.startsWith('/scenario/')) {
    scenario = request.url.slice('/scenario/'.length)
    response.writeHead(204).end()
    return
  }
  if (request.method !== 'GET' || request.url !== '/readyz') {
    response.writeHead(404).end()
    return
  }
  if (scenario === 'unavailable') {
    response.destroy()
    return
  }
  if (scenario === 'timeout') {
    const timer = setTimeout(() => response.writeHead(200).end('OK'), 10_000)
    response.on('close', () => clearTimeout(timer))
    return
  }

  const [status, body] = responses[scenario]
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }).end(body)
}).listen(43129, '127.0.0.1')
