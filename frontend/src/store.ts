import { useEffect, useRef, useState } from 'react'
import { agent, isDone } from './services/agent'
import type { Conversation, Message, Reply, Task } from './types'
const KEY = 'createflow.v1'
const load = (): Conversation[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }

export function useConversations() {
  const [items, setItems] = useState(load), [active, setActive] = useState<Record<string, boolean>>({}), [saveError, setSaveError] = useState(false)
  const runs = useRef(new Map<string, AbortController>()), files = useRef(new Map<string, File>())
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(items)); setSaveError(false) } catch { setSaveError(true) } }, [items])
  const patch = (cid: string, mid: string, p: Partial<Message>, remoteId?: string) =>
    setItems(all => all.map(c => c.id !== cid ? c : { ...c, updatedAt: Date.now(), remoteId: remoteId ?? c.remoteId, messages: c.messages.map(m => m.id === mid ? { ...m, ...p } : m) }))

  async function run(cid: string, mid: string, start: (s: AbortSignal) => Promise<Task>) {
    const ctl = new AbortController()
    runs.current.set(cid, ctl); setActive(a => ({ ...a, [cid]: true })); patch(cid, mid, { error: undefined })
    try {
      let task = await start(ctl.signal)
      patch(cid, mid, { task }, task.conversationId)
      const end = Date.now() + 30 * 60_000
      let misses = 0
      while (!isDone(task)) {
        if (Date.now() > end) throw new Error('Timed out waiting. The task may still be running.')
        await new Promise(r => setTimeout(r, 1500))
        try { task = await agent.get(task.id, ctl.signal); misses = 0 }
        catch (e) { if (ctl.signal.aborted || ++misses >= 5) throw e; continue }
        if (!ctl.signal.aborted) patch(cid, mid, { task })
      }
    } catch (e) { if (!ctl.signal.aborted) patch(cid, mid, { error: (e as Error).message }) }
    finally { if (runs.current.get(cid) === ctl) { runs.current.delete(cid); setActive(a => ({ ...a, [cid]: false })) } }
  }
  const submit = (c: Conversation, m: Message) => run(c.id, m.id, s => {
    const file = files.current.get(m.id)
    if (m.attachment && !file) return Promise.reject(new Error('The attachment is no longer in memory. Attach it again and resend.'))
    return agent.send({ prompt: m.prompt, mode: m.mode, idempotencyKey: m.id, conversationId: c.remoteId, artifactId: m.artifactId, file }, s)
  })
  return {
    items, active, saveError, run, submit,
    send(cid: string | undefined, m: Message, file?: File) {
      const c = items.find(x => x.id === cid) ?? { id: crypto.randomUUID(), title: m.prompt.slice(0, 40), updatedAt: Date.now(), messages: [] }
      const next = { ...c, updatedAt: Date.now(), messages: [...c.messages, m] }
      if (file) files.current.set(m.id, file)
      setItems(all => [next, ...all.filter(x => x.id !== c.id)])
      void submit(next, m)
      return c.id
    },
    reply(cid: string, m: Message, inputId: string, body: Reply) {
      const id = m.task!.id, text = JSON.stringify(body)
      const hash = [...text].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7) // same body, same key
      patch(cid, m.id, { reply: { inputId, body } })
      void run(cid, m.id, () => agent.answer(id, inputId, body, `${inputId}-${hash}`))
    },
    again(cid: string, m: Message) {
      this.send(cid, { ...m, id: crypto.randomUUID(), task: undefined, error: undefined }, files.current.get(m.id))
    },
    stop(c: Conversation) {
      runs.current.get(c.id)?.abort()
      const m = c.messages.at(-1)
      if (!m) return
      if (!m.task) return patch(c.id, m.id, { error: 'Stopped waiting. The server may still process this request.' })
      const id = m.task.id
      void run(c.id, m.id, () => agent.cancel(id))
    },
    remove(id: string) { runs.current.get(id)?.abort(); setItems(all => all.filter(c => c.id !== id)) },
    clear() { runs.current.forEach(r => r.abort()); setItems([]) },
  }
}
