import express, { type NextFunction, type Request, type Response } from 'express'
import multer from 'multer'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createHash } from 'node:crypto'
import type { Task } from '../../frontend/src/types.js'
import { AgentRequestError, type FalClient, type AgentResponseView } from '@fal-ai/client'

import { cors, guard, type Security } from './security.js'

const TYPES = ['image/png', 'image/jpeg', 'image/webp']
class HttpError extends Error { constructor(public status: number, message: string) { super(message) } }
const str = (v: unknown, max = 200) => typeof v === 'string' && v.length > 0 && v.length <= max ? v : undefined
const need = (v: unknown, name: string, max?: number) => { const s = str(v, max); if (!s) throw new HttpError(400, `${name} is missing or too long.`); return s }
const looksLike = (f: Express.Multer.File) => f.mimetype === 'image/png' ? f.buffer.subarray(1, 4).toString() === 'PNG' : f.mimetype === 'image/jpeg' ? f.buffer[0] === 0xff && f.buffer[1] === 0xd8 : f.buffer.subarray(0, 4).toString() === 'RIFF' && f.buffer.subarray(8, 12).toString() === 'WEBP'

/** Maps the SDK snapshot to the frontend's Task type, so the compiler checks both sides. */
export function toTask(r: AgentResponseView): Task {
  const output = r.output ?? []
  const op = output.filter(o => o.type === 'fal.operation').at(-1)
  const stalled = r.fal?.pending_submission
  return {
    id: r.id, conversationId: r.fal?.conversation_id, status: r.status, phase: r.fal?.phase ?? 'queued', text: r.output_text ?? '',
    progress: op?.status === 'in_progress' ? op.progress?.message ?? op.name : undefined,
    error: r.error?.message ?? stalled?.error?.message ?? (op?.status === 'failed' ? op.error?.message ?? 'A generation step failed.' : undefined),
    stalled: !!stalled,
    media: (r.artifacts ?? []).flatMap(a => {
      const type = a.media_type
      if (type !== 'image' && type !== 'video') return []
      const files = (a.files ?? []).filter(f => f.url && f.mime_type?.startsWith(type))
      const file = files.find(f => !/thumb|preview|poster/i.test(f.role ?? '')) ?? files[0]
      return file ? [{ id: a.id, type, url: file.url }] : []
    }),
    pending: (r.pending_inputs ?? []).map(p => p.kind === 'approval'
      ? { id: p.id, prompt: p.prompt, kind: 'approval' as const, accepted: p.accepted_answers, questions: [] }
      : { id: p.id, prompt: p.prompt, kind: 'question' as const, questions: (p.questions ?? []).map(q => ({ id: q.id, text: q.text, multiple: q.multiple, allowText: q.allow_text, options: q.options ?? [] })) }),
  }
}

export function createApp(fal: FalClient | null, security: Security = {}) {
  const app = express()
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 8, fieldSize: 20_000, parts: 10 } })
  const uploaded = new Map<string, Promise<string>>() // a retry must send the same URL; newest 100 kept
  const opts = { timeoutMs: 60_000 }
  const client = () => { if (!fal) throw new HttpError(503, 'FAL_KEY is not set on the server.'); return fal }
  app.disable('x-powered-by')
  app.set('trust proxy', 1) // Render's proxy supplies the client address
  app.use((_req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }); next() })
  app.use(cors(security.allowedOrigin))
  app.get('/api/health', (_req, res) => { client(); res.json({ ok: true }) })
  app.use('/api', guard(security)) // everything below needs the access code
  app.use(express.json({ limit: '50kb' }))
  app.get('/api/auth', (_req, res) => { client(); res.json({ ok: true }) })

  app.post('/api/agent/responses', upload.single('file'), async (req, res) => {
    const f = client(), key = need(req.header('Idempotency-Key'), 'Idempotency-Key')
    const prompt = need(req.body?.prompt?.trim?.(), 'Prompt', 5000), mode = req.body.mode
    if (mode !== 'Image' && mode !== 'Video') throw new HttpError(400, 'Mode must be Image or Video.')
    const content: any[] = [{ type: 'input_text', text: `${prompt}\n\n(Requested output: ${mode.toLowerCase()}. Ask me if important details are missing.)` }]
    if (req.file) {
      if (!TYPES.includes(req.file.mimetype) || !looksLike(req.file)) throw new HttpError(400, 'Use a PNG, JPEG or WebP image.')
      const id = `${key}:${createHash('sha256').update(req.file.buffer).digest('hex')}`
      let pending = uploaded.get(id)
      if (!pending) {
        uploaded.set(id, pending = f.storage.upload(new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype })))
        pending.catch(() => uploaded.delete(id))
        if (uploaded.size > 100) uploaded.delete(uploaded.keys().next().value!)
      }
      const url = await pending
      content.push({ type: 'input_image', image_url: url })
    }
    const artifact = str(req.body.artifactId)
    if (artifact) content.push({ type: 'fal.input_artifact', artifact_id: artifact })
    const conversation = str(req.body.conversationId)
    res.json(toTask(await f.agent.responses.create({ input: [{ role: 'user', content }], ...(conversation && { conversation }) }, { ...opts, idempotencyKey: key })))
  })

  app.get('/api/agent/responses/:id', async (req, res) => { res.json(toTask(await client().agent.responses.retrieve(String(req.params.id), opts))) })
  app.post('/api/agent/responses/:id/cancel', async (req, res) => { res.json(toTask(await client().agent.responses.cancel(String(req.params.id), opts))) })
  app.post('/api/agent/responses/:id/answer', async (req, res) => {
    const f = client(), { inputRequestId, answers, decision } = req.body ?? {}
    const input_request_id = need(inputRequestId, 'inputRequestId')
    let answer: any
    if (decision === 'approve' || decision === 'reject') answer = { kind: 'approval', decision }
    else if (Array.isArray(answers) && answers.length && answers.length <= 20 && answers.every((a: any) => !a?.optionIds || a.optionIds.length <= 20)) answer = { kind: 'answers', answers: answers.map((a: any) => ({ question_id: need(a?.questionId, 'questionId'), selected_option_ids: Array.isArray(a.optionIds) ? a.optionIds.map((o: unknown) => need(o, 'optionId')) : [], ...(str(a.text, 2000) && { text: a.text }) })) }
    else throw new HttpError(400, 'Send answers or a decision.')
    res.json(toTask(await f.agent.responses.answer(String(req.params.id), { input_request_id, answer }, { ...opts, idempotencyKey: need(req.header('Idempotency-Key'), 'Idempotency-Key') })))
  })

  // Same-origin download. Only fal media hosts, so this cannot be used to reach other servers.
  app.get('/api/download', async (req, res) => {
    let url: URL
    try { url = new URL(String(req.query.url)) } catch { throw new HttpError(400, 'Invalid URL.') }
    if (url.protocol !== 'https:' || !/(^|\.)fal\.media$/.test(url.hostname) || url.port || url.username) throw new HttpError(400, 'Only fal media can be downloaded.')
    const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(60_000) })
    if (!r.ok || !r.body) throw new HttpError(502, 'The file is unavailable. It may have expired.')
    res.attachment(url.pathname.split('/').pop() || 'createflow-media')
    await pipeline(Readable.fromWeb(r.body as any), res).catch(() => res.destroy())
  })

  app.use('/api', (_req, res) => { res.status(404).json({ error: 'Unknown API route.' }) })
  app.use((e: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = e instanceof HttpError ? e.status : e instanceof multer.MulterError ? 400 : e instanceof AgentRequestError ? e.status ?? 502 : e.status ?? 500
    const message = e instanceof HttpError ? e.message : e instanceof multer.MulterError ? 'The upload must be one image up to 10 MB.'
      : status === 401 || status === 403 ? 'fal rejected the key. It needs the AGENT permission.' : status === 402 ? 'The fal account needs credit.'
      : status === 404 ? 'That request was not found.' : status === 409 ? 'The request conflicts with an earlier one. Send it as a new message.'
      : status === 400 ? 'The request was not accepted.' : status === 429 ? 'fal is rate limiting requests. Try again shortly.' : 'The agent request failed. Please retry.'
    if (status >= 500) console.error(e.name, status) // no request bodies or keys
    res.status(!(e instanceof HttpError) && (status === 401 || status === 403) ? 502 : status).json({ error: message }) // 401 means our access code only
  })
  return app
}
