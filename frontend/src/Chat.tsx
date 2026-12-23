import { useState } from 'react'
import { CircleAlert, Hourglass, RotateCw } from 'lucide-react'
import { User, Agent, Result, Btn } from './ui'
import { agent } from './services/agent'
import type { useConversations } from './store'
import type { Answer, Conversation, Message, PendingInput } from './types'

function Questions({ input, onSubmit }: { input: PendingInput; onSubmit: (r: { answers: Answer[] } | { decision: 'approve' | 'reject' }) => void }) {
  const [pick, setPick] = useState<Record<string, string[]>>({}), [typed, setTyped] = useState<Record<string, string>>({})
  if (input.kind === 'approval') return <div className="space-y-2 rounded-xl border border-line bg-card p-3"><p>{input.prompt}</p><p className="text-muted">Approving may use fal credit.</p><div className="flex gap-2">{(input.accepted ?? ['approve', 'reject']).map(d => <Btn key={d} primary={d === 'approve'} onClick={() => onSubmit({ decision: d })}>{d === 'approve' ? 'Approve' : 'Reject'}</Btn>)}</div></div>
  return <div className="space-y-3 rounded-xl border border-line bg-card p-3"><div className="text-[11px]">Clarification needed</div>
    {input.questions.map(q => <div key={q.id}><b>{q.text}</b><div className="mt-2 flex flex-wrap gap-2">{q.options.map(o => <Btn key={o.id} primary={pick[q.id]?.includes(o.id)} onClick={() => setPick(p => { const cur = p[q.id] ?? []; return { ...p, [q.id]: !q.multiple ? [o.id] : cur.includes(o.id) ? cur.filter(x => x !== o.id) : [...cur, o.id] } })}>{o.label}</Btn>)}</div>{q.allowText && <input aria-label={q.text} placeholder="Or type your answer" maxLength={2000} onChange={e => setTyped(t => ({ ...t, [q.id]: e.target.value }))} className="mt-2 w-full rounded-lg border border-line bg-side px-2 py-1.5 outline-none" />}</div>)}
    <Btn primary disabled={!input.questions.every(q => pick[q.id]?.length || typed[q.id]?.trim())} onClick={() => onSubmit({ answers: input.questions.map(q => ({ questionId: q.id, optionIds: pick[q.id] ?? [], text: typed[q.id]?.trim() })) })}>Generate with selections</Btn></div>
}

export default function Chat({ c, store, onEdit }: { c: Conversation; store: ReturnType<typeof useConversations>; onEdit: (artifactId: string) => void }) {
  const busy = !!store.active[c.id]
  const again = (m: Message) => store.again(c.id, m)
  return <>{c.messages.map(m => {
    const t = m.task, failed = m.error ?? t?.error ?? (t?.status === 'failed' ? 'Generation failed.' : t?.status === 'incomplete' ? 'The agent stopped before finishing.' : undefined)
    const stale = !busy && !failed && (!t || !['completed', 'cancelled'].includes(t.status) && t.phase !== 'waiting_for_input')
    return <div key={m.id} className="space-y-4">
      <User>{m.attachment && <div className="mb-2 flex items-center gap-2">{m.attachment.preview && <img src={m.attachment.preview} alt="" className="size-9 rounded object-cover" />}<span className="font-mono text-[10px]">{m.attachment.name}</span></div>}<span className="whitespace-pre-wrap">{m.prompt}</span></User>
      <Agent>
        {t?.text && <p className="whitespace-pre-wrap">{t.text}</p>}
        {busy && m === c.messages.at(-1) && <p role="status" className="flex items-center gap-2 text-blue-300"><Hourglass size={13} className="animate-pulse" />{!t ? 'Submitting request...' : t.phase === 'queued' ? 'Waiting in queue...' : t.progress ?? 'Processing...'}</p>}
        {t?.media.map(x => <Result key={x.id} src={x.url} video={x.type === 'video'} prompt={m.prompt} meta={x.type} onRegenerate={busy ? undefined : () => again(m)} onEdit={() => onEdit(x.id)} />)}
        {t?.phase === 'waiting_for_input' && t.pending.map(p => <Questions key={p.id} input={p} onSubmit={body => { if (!busy) store.reply(c.id, m, p.id, body) }} />)}
        {t?.status === 'cancelled' && <p className="text-muted">Cancelled.</p>}
        {(failed || stale) && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-300/30 bg-card p-3"><CircleAlert size={15} className="text-red-300" /><span className="flex-1">{failed ?? 'This request was interrupted.'}</span>
          <Btn disabled={busy} onClick={() => !t ? store.submit(c, m) : t.stalled && m.reply ? store.reply(c.id, m, m.reply.inputId, m.reply.body) : ['completed', 'failed', 'incomplete', 'cancelled'].includes(t.status) ? again(m) : store.run(c.id, m.id, s => agent.get(t.id, s))}><RotateCw size={12} />Retry</Btn></div>}
      </Agent></div>
  })}</>
}
