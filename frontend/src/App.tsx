import { useEffect, useState } from 'react'
import { Clapperboard, Camera, Video, Mountain, Search, Image } from 'lucide-react'
import { Sidebar, Header, Composer, Btn, go } from './ui'
import Samples, { SAMPLES } from './Samples'
import Chat from './Chat'
import { useConversations } from './store'
import { API_URL, MAX_UPLOAD, UPLOAD_TYPES } from './services/config'
import { api, getCode, setCode } from './services/api'
import type { Attachment, Mode } from './types'

const cards = [[Clapperboard, 'Create a cinematic poster', 'Dramatic 2:3 sci-fi key art with rain-slicked brutalist architecture and moody lighting.'], [Camera, 'Generate a product advertisement', 'Studio-lit obsidian fragrance bottle on wet volcanic stone with crisp specular highlights.'], [Video, 'Turn a photo into a video', 'Upload a still frame and animate a slow, stabilized 5-second camera push-in.'], [Mountain, 'Create a futuristic environment', 'Wide-angle twilight skyline with soft atmospheric haze and architectural depth.']] as const
const pref = () => { try { return localStorage.getItem('createflow.mode') === 'Video' ? 'Video' : 'Image' } catch { return 'Image' as const } }
async function thumb(f: File) {
  const b = await createImageBitmap(f), k = 96 / Math.max(b.width, b.height), c = document.createElement('canvas')
  c.width = b.width * k; c.height = b.height * k; c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.8)
}

export default function App() {
  const read = () => location.hash.slice(1) || 'empty'
  const [screen, setScreen] = useState(read), [open, setOpen] = useState(false), [hidden, setHidden] = useState(false)
  const [text, setText] = useState(''), [mode, setMode] = useState<Mode>(pref), [q, setQ] = useState(''), [filter, setFilter] = useState('All')
  const [upload, setUpload] = useState<{ file: File; info: Attachment }>(), [artifactId, setArtifact] = useState<string>(), [notice, setNotice] = useState(''), [confirm, setConfirm] = useState(false)
  const store = useConversations()
  const c = store.items.find(x => 'c/' + x.id === screen), sample = SAMPLES.includes(screen), busy = !!c && !!store.active[c.id]
  useEffect(() => { const f = () => { setScreen(read()); setOpen(false); setNotice(''); setConfirm(false); setArtifact(undefined); setUpload(undefined); setText('') }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])

  async function onFile(file?: File) {
    setNotice(''); setUpload(undefined)
    if (!file) return
    if (!UPLOAD_TYPES.includes(file.type) || file.size > MAX_UPLOAD) return setNotice('Use a PNG, JPEG or WebP image up to 10 MB.')
    try { setUpload({ file, info: { name: file.name, size: file.size, mime: file.type, preview: await thumb(file) } }) } catch { setNotice('That image could not be read.') }
  }
  function send() {
    if (!text.trim() || busy) return
    const id = store.send(c?.id, { id: crypto.randomUUID(), prompt: text.trim(), mode, attachment: upload?.info, artifactId }, upload?.file)
    if (c) { setText(''); setUpload(undefined); setArtifact(undefined) } else go('c/' + id)
  }
  const title = c?.title ?? (screen === 'history' ? 'Conversation History' : screen === 'settings' ? 'Settings' : sample ? 'Sample screens' : 'Untitled Session')
  const found = store.items.filter(x => (filter === 'All' || x.messages.some(m => m.mode + 's' === filter)) && (x.title + x.messages.map(m => m.prompt).join(' ')).toLowerCase().includes(q.toLowerCase()))

  return <div className="flex h-dvh font-sans">
    {open && <div onClick={() => setOpen(false)} className="fixed inset-0 z-10 bg-black/60 md:hidden" />}
    <div className={hidden ? 'contents md:hidden' : 'contents'}><Sidebar screen={screen} open={open} items={store.items} close={() => innerWidth < 768 ? setOpen(false) : setHidden(true)} /></div>
    <main className="flex min-w-0 flex-1 flex-col">
      <Header title={title} menu={() => innerWidth < 768 ? setOpen(true) : setHidden(h => !h)}
        tag={<span className="whitespace-nowrap rounded-full border border-violet/40 bg-violet/15 px-2.5 py-0.5 text-[11px]">{sample ? 'Sample' : screen === 'history' ? `${store.items.length} saved` : '✦ Studio Agent • Auto'}</span>}
        onShare={c && (() => navigator.clipboard.writeText(c.messages.map(m => `You: ${m.prompt}\nAgent: ${m.task?.text ?? ''} ${m.task?.media.map(x => x.url).join(' ') ?? ''}`).join('\n\n')).then(() => setNotice('Conversation copied.'), () => setNotice('Copy was blocked by the browser.')))}
        onDelete={c && (() => setConfirm(true))} />
      <section className="flex-1 overflow-y-auto px-3 py-5"><div className="mx-auto max-w-[660px] space-y-4">
        {confirm && c && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2 text-xs"><span className="mr-auto">Delete this conversation?</span><Btn onClick={() => setConfirm(false)}>Keep</Btn><Btn primary onClick={() => { store.remove(c.id); go('empty') }}>Delete</Btn></div>}
        {store.saveError && <p role="alert" className="text-xs text-red-300">History could not be saved in this browser.</p>}
        {!c && !sample && screen !== 'history' && screen !== 'settings' && <div className="pt-[14vh] text-center">
          <h1 className="text-[34px] font-semibold leading-tight">What would you like to create?</h1>
          <p className="mx-auto mt-2 max-w-[480px] text-[13px] leading-relaxed text-muted">Describe an image or video in plain language. I can ask clarifying questions, work from your reference uploads, and refine any result step by step.</p>
          <div className="mt-6 grid gap-2.5 text-left sm:grid-cols-2">{cards.map(([I, t, d]) => <button key={t} onClick={() => { setText(d); setMode(I === Video ? 'Video' : 'Image') }} className="rounded-xl border border-line bg-card p-3.5 text-left hover:border-violet"><b className="flex items-center gap-2 text-[13px]"><I size={14} className="text-violet" />{t}</b><span className="mt-1 block text-xs text-muted">{d}</span></button>)}</div>
        </div>}
        {c && <Chat c={c} store={store} onEdit={id => { setArtifact(id); document.querySelector('textarea')?.focus() }} />}
        {sample && <Samples screen={screen} />}
        {screen === 'history' && <>
          <div className="flex flex-wrap items-center gap-2"><label className="mr-auto flex w-80 items-center gap-2 rounded-lg border border-line bg-card px-3 py-2"><Search size={13} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search conversations or prompts..." className="w-full bg-transparent text-xs outline-none" /></label>
            {['All', 'Images', 'Videos'].map(f => <Btn key={f} primary={filter === f} onClick={() => setFilter(f)}>{f}</Btn>)}</div>
          {!found.length && <p className="text-xs text-muted">{store.items.length ? 'No matches.' : 'Your conversations will appear here.'}</p>}
          {found.map(x => <button key={x.id} onClick={() => go('c/' + x.id)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-card p-2 text-left text-xs"><span className="flex h-8 w-10 items-center justify-center rounded bg-bubble">{x.messages.at(-1)?.mode === 'Video' ? <Video size={13} /> : <Image size={13} />}</span><span className="min-w-0 flex-1"><b className="block truncate">{x.title}</b><span className="block truncate text-muted">{x.messages.at(-1)?.prompt}</span></span><span className="font-mono text-[10px] text-muted">{new Date(x.updatedAt).toLocaleDateString()}</span></button>)}
        </>}
        {screen === 'settings' && <div className="space-y-3 text-xs">
          <div className="rounded-xl border border-line bg-card p-3"><b>Default mode</b><div className="mt-2 flex gap-2">{(['Image', 'Video'] as const).map(m => <Btn key={m} primary={mode === m} onClick={() => { setMode(m); try { localStorage.setItem('createflow.mode', m) } catch { setNotice('Could not save the setting.') } }}>{m}</Btn>)}</div></div>
          <div className="rounded-xl border border-line bg-card p-3"><b>Backend</b><p className="my-2 text-muted">{API_URL}. The fal key is set on the server, never here.</p><input type="password" aria-label="Access code" placeholder="Access code" defaultValue={getCode()} onChange={e => setCode(e.target.value)} className="mb-2 block w-full rounded-lg border border-line bg-side px-3 py-2 outline-none" /><Btn onClick={() => api('/auth').then(() => setNotice('Backend is reachable.'), e => setNotice(e.message))}>Test connection</Btn></div>
          <div className="rounded-xl border border-line bg-card p-3"><b>History</b><div className="mt-2 flex gap-2">{confirm ? <><Btn primary onClick={() => { store.clear(); setConfirm(false) }}>Delete all</Btn><Btn onClick={() => setConfirm(false)}>Keep</Btn></> : <Btn disabled={!store.items.length} onClick={() => setConfirm(true)}>Clear history</Btn>}</div></div></div>}
      </div></section>
      {notice && <p role="status" className="px-4 pb-2 text-center text-xs text-blue-300">{notice}</p>}
      {artifactId && <p className="pb-2 text-center text-xs text-muted">Editing a previous result <button className="underline" onClick={() => setArtifact(undefined)}>cancel</button></p>}
      {(c || screen === 'empty') && <Composer {...{ mode, setMode, text, setText, onFile, busy }} file={upload?.info} onSend={send} onStop={() => c && store.stop(c)} big={!c} />}
    </main>
  </div>
}
