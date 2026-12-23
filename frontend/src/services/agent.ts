import { api } from './api'
import type { Answer, Mode, Task } from '../types'
export interface SendInput { prompt: string; mode: Mode; idempotencyKey: string; conversationId?: string; artifactId?: string; file?: File }
export interface AgentService {
  send(input: SendInput, signal: AbortSignal): Promise<Task>
  get(id: string, signal: AbortSignal): Promise<Task>
  answer(id: string, inputId: string, reply: { answers: Answer[] } | { decision: 'approve' | 'reject' }, key: string): Promise<Task>
  cancel(id: string): Promise<Task>
}
const post = (body: unknown, key: string): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify(body) })
export const agent: AgentService = {
  send({ file, idempotencyKey, ...fields }, signal) {
    const form = new FormData()
    Object.entries(fields).forEach(([k, v]) => v && form.append(k, v))
    if (file) form.append('file', file)
    return api('/agent/responses', { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey }, body: form, signal })
  },
  get: (id, signal) => api(`/agent/responses/${encodeURIComponent(id)}`, { signal }),
  answer: (id, inputRequestId, reply, key) => api(`/agent/responses/${encodeURIComponent(id)}/answer`, post({ inputRequestId, ...reply }, key)),
  cancel: id => api(`/agent/responses/${encodeURIComponent(id)}/cancel`, post({}, crypto.randomUUID())),
}
export const isDone = (t: Task) => t.stalled || t.phase === 'waiting_for_input' || ['completed', 'incomplete', 'failed', 'cancelled'].includes(t.status)
