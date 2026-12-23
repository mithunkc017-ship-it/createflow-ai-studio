import type { RequestHandler } from 'express'
import { createHash, timingSafeEqual } from 'node:crypto'

export interface Security { accessCode?: string; allowedOrigin?: string; paidPerMinute?: number; dailyLimit?: number }
const hash = (s: string) => createHash('sha256').update(s).digest()

export const cors = (origin?: string): RequestHandler => (req, res, next) => {
  const allowed = !!origin && req.header('Origin') === origin.replace(/\/$/, '')
  res.vary('Origin')
  if (allowed) res.set({ 'Access-Control-Allow-Origin': req.header('Origin'), 'Access-Control-Allow-Headers': 'Content-Type, Idempotency-Key, X-Access-Code', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '600' })
  if (req.method === 'OPTIONS') { res.sendStatus(allowed ? 204 : 403); return }
  next()
}

/** Fixed-window counter held in memory: it resets when the server restarts. */
function counter(windowMs: number) {
  const hits = new Map<string, { n: number; reset: number }>()
  return (key: string, add = 1) => {
    const now = Date.now()
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k)
    let h = hits.get(key)
    if (!h || h.reset < now) hits.set(key, h = { n: 0, reset: now + windowMs })
    return (h.n += add)
  }
}

export function guard({ accessCode, paidPerMinute = 10, dailyLimit = 50 }: Security): RequestHandler {
  const failures = counter(15 * 60_000), all = counter(60_000), paid = counter(60_000), daily = counter(24 * 60 * 60_000)
  return (req, res, next) => {
    const ip = req.ip ?? 'unknown', deny = (status: number, error: string) => { res.status(status).json({ error }) }
    if (accessCode) {
      if (failures(ip, 0) >= 10) return deny(429, 'Too many wrong access codes. Try again in 15 minutes.')
      if (!timingSafeEqual(hash(req.header('X-Access-Code') ?? ''), hash(accessCode))) { failures(ip); return deny(401, 'Enter a valid access code in Settings.') }
    }
    if (all(ip) > 300) return deny(429, 'Too many requests. Wait a minute.')
    // create and answer are the calls that can spend fal credit
    if (req.method === 'POST' && /\/agent\/responses(\/[^/]+\/answer)?\/?$/i.test(req.path)) {
      if (paid(ip) > paidPerMinute) return deny(429, 'Too many generation requests. Wait a minute.')
      if (daily('all') > dailyLimit) return deny(429, 'The daily generation limit has been reached.')
    }
    next()
  }
}
