import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'

const snapshot = { id: 'r1', status: 'completed', output: [], output_text: 'done', error: null, fal: { conversation_id: 'c1', phase: 'finished' }, pending_inputs: [], artifacts: [{ id: 'a1', media_type: 'image', files: [{ url: 'https://v3.fal.media/x.png', mime_type: 'image/png' }] }] }
async function call(fal: any, path: string, init?: RequestInit) {
  const s = createApp(fal).listen(0)
  try { const r = await fetch(`http://127.0.0.1:${(s.address() as any).port}${path}`, init); return { status: r.status, body: await r.json() as any } } finally { s.close() }
}
const form = (o: Record<string, string | Blob>) => { const f = new FormData(); for (const k in o) f.append(k, o[k]); return { method: 'POST', headers: { 'Idempotency-Key': 'k' }, body: f } }

test('missing key', async () => assert.equal((await call(null, '/api/health')).status, 503))
test('empty prompt', async () => assert.equal((await call({}, '/api/agent/responses', form({ prompt: '  ', mode: 'Image' }))).status, 400))
test('spoofed image', async () => assert.equal((await call({}, '/api/agent/responses', form({ prompt: 'x', mode: 'Image', file: new Blob(['nope'], { type: 'image/png' }) }))).status, 400))
test('create sends follow-up and maps media', async () => {
  let sent: any
  const fal = { agent: { responses: { create: async (req: any) => (sent = req, snapshot) } } }
  const r = await call(fal, '/api/agent/responses', form({ prompt: 'warmer', mode: 'Image', conversationId: 'c1', artifactId: 'a0' }))
  assert.equal(sent.conversation, 'c1')
  assert.equal(sent.input[0].content[1].artifact_id, 'a0')
  assert.equal(r.body.media[0].url, 'https://v3.fal.media/x.png')
})
test('approval answer', async () => {
  let sent: any
  const fal = { agent: { responses: { answer: async (_: string, b: any) => (sent = b, snapshot) } } }
  await call(fal, '/api/agent/responses/r1/answer', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'k' }, body: JSON.stringify({ inputRequestId: 'i', decision: 'approve' }) })
  assert.deepEqual(sent.answer, { kind: 'approval', decision: 'approve' })
})
test('network failure is reported', async () => {
  const r = await call({ agent: { responses: { retrieve: async () => { throw new Error('ECONNRESET') } } } }, '/api/agent/responses/r1')
  assert.equal(r.status, 500); assert.match(r.body.error, /retry/i)
})
test('download blocks other hosts', async () => assert.equal((await call({}, '/api/download?url=https://evil.com/fal.media')).status, 400))

test('health with a key', async () => assert.equal((await call({}, '/api/health')).status, 200))
test('incomplete snapshot does not crash', async () => {
  const r = await call({ agent: { responses: { retrieve: async () => ({ id: 'r1', status: 'queued' }) } } }, '/api/agent/responses/r1')
  assert.equal(r.status, 200); assert.deepEqual([r.body.media, r.body.pending, r.body.phase], [[], [], 'queued'])
})
test('clarification maps and answers', async () => {
  let sent: any
  const waiting = { ...snapshot, pending_inputs: [{ id: 'i', kind: 'clarification', prompt: 'Style?', questions: [{ id: 'q', text: 'Style?', multiple: false, allow_text: true, options: [] }] }] }
  const fal = { agent: { responses: { retrieve: async () => waiting, answer: async (_: string, b: any) => (sent = b, snapshot) } } }
  assert.equal((await call(fal, '/api/agent/responses/r1')).body.pending[0].questions[0].allowText, true)
  await call(fal, '/api/agent/responses/r1/answer', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'k' }, body: JSON.stringify({ inputRequestId: 'i', answers: [{ questionId: 'q', optionIds: [], text: 'noir' }] }) })
  assert.deepEqual(sent.answer.answers, [{ question_id: 'q', selected_option_ids: [], text: 'noir' }])
})
test('cancel', async () => {
  const r = await call({ agent: { responses: { cancel: async () => ({ ...snapshot, status: 'cancelled' }) } } }, '/api/agent/responses/r1/cancel', { method: 'POST' })
  assert.equal(r.body.status, 'cancelled')
})
test('upload is sent once per retry key', async () => {
  let uploads = 0, sent: any
  const app = createApp({ storage: { upload: async () => (uploads++, 'https://v3.fal.media/ref.png') }, agent: { responses: { create: async (q: any) => (sent = q, snapshot) } } } as any).listen(0)
  const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' })
  for (let i = 0; i < 2; i++) assert.equal((await fetch(`http://127.0.0.1:${(app.address() as any).port}/api/agent/responses`, form({ prompt: 'x', mode: 'Video', file: png }))).status, 200)
  app.close()
  assert.equal(uploads, 1); assert.equal(sent.input[0].content[1].type, 'input_image')
})
test('download streams fal media', async (t) => {
  const real = globalThis.fetch
  t.mock.method(globalThis, 'fetch', (u: any, i: any) => String(u).includes('fal.media/x') && !String(u).startsWith('http://127') ? Promise.resolve(new Response('bytes')) : real(u, i))
  const app = createApp({} as any).listen(0)
  const r = await fetch(`http://127.0.0.1:${(app.address() as any).port}/api/download?url=${encodeURIComponent('https://v3.fal.media/x.png')}`)
  assert.equal(await r.text(), 'bytes'); assert.match(r.headers.get('content-disposition')!, /x\.png/); app.close()
})

const CODE = 'test-access-code-123456', ORIGIN = 'https://app.example.com'
async function secured(options: object, run: (base: string) => Promise<void>) {
  const s = createApp({ agent: { responses: { create: async () => snapshot, retrieve: async () => snapshot } } } as any, { accessCode: CODE, allowedOrigin: ORIGIN, ...options }).listen(0)
  try { await run(`http://127.0.0.1:${(s.address() as any).port}/api`) } finally { s.close() }
}
const auth = { 'X-Access-Code': CODE }
const create = (base: string) => fetch(`${base}/agent/responses`, { ...form({ prompt: 'x', mode: 'Image' }), headers: { ...auth, 'Idempotency-Key': 'k' } })
test('access code is required, then wrong guesses lock out', () => secured({}, async base => {
  assert.equal((await fetch(`${base}/agent/responses/r1`)).status, 401)
  assert.equal((await fetch(`${base}/download?url=https://v3.fal.media/x`)).status, 401)
  assert.equal((await fetch(`${base}/agent/responses/r1`, { headers: auth })).status, 200)
  for (let i = 0; i < 8; i++) await fetch(`${base}/auth`)
  assert.equal((await fetch(`${base}/auth`, { headers: auth })).status, 429)
}))
test('CORS allows only the configured origin', () => secured({}, async base => {
  const ok = await fetch(`${base}/auth`, { method: 'OPTIONS', headers: { Origin: ORIGIN } })
  assert.deepEqual([ok.status, ok.headers.get('access-control-allow-origin')], [204, ORIGIN])
  const bad = await fetch(`${base}/auth`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } })
  assert.deepEqual([bad.status, bad.headers.get('access-control-allow-origin')], [403, null])
}))
test('per-minute generation limit', () => secured({ paidPerMinute: 1 }, async base => {
  assert.equal((await create(base)).status, 200); assert.equal((await create(base)).status, 429)
}))
test('daily generation cap', () => secured({ dailyLimit: 1 }, async base => {
  assert.equal((await create(base)).status, 200); assert.equal((await create(base)).status, 429)
}))
