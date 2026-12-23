import { download } from './services/api'
import type { Attachment, Conversation, Mode } from './types'
import { ReactNode, useState } from 'react'
import { Plus, Compass, History, Settings, PanelLeft, SlidersHorizontal, Share, Trash2, Paperclip, Image, Video, ArrowUp, Square, X, Sparkles, Download, RotateCw, Pencil, Gem } from 'lucide-react'

export const go = (s: string) => { location.hash = s }
export const Btn = ({ children, primary, onClick, disabled }: { children: ReactNode; primary?: boolean; onClick?: () => void; disabled?: boolean }) =>
  <button onClick={onClick} disabled={disabled} title={disabled ? 'Unavailable here' : undefined} className={`disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${primary ? 'bg-violet' : 'bg-bubble'} hover:brightness-125`}>{children}</button>

export function Sidebar({ screen, open, close, items }: { screen: string; open: boolean; close: () => void; items: Conversation[] }) {
  const nav = (s: string) => { go(s); close() }
  return <aside className={`${open ? 'flex fixed inset-y-0 left-0 z-20' : 'hidden'} md:flex md:static w-[216px] overflow-y-auto shrink-0 flex-col border-r border-line bg-side p-2.5 text-[13px] ${screen === 'empty' ? 'bg-linear-to-b from-side via-[#1b1530] to-[#122428]' : ''}`}>
    <div className="flex items-center gap-2 px-1 py-1.5"><span className="rounded-md bg-violet/20 p-1.5 text-violet"><Gem size={14} /></span><b className="flex-1 text-sm">CreateFlow</b><button aria-label="Close sidebar" onClick={close}><PanelLeft size={15} /></button></div>
    <button onClick={() => nav('empty')} className="my-2 flex items-center justify-center gap-2 rounded-lg bg-violet py-2 font-medium"><Plus size={15} />New Chat</button>
    {([['Explore', Compass, 'poster'], ['History', History, 'history'], ['Settings', Settings, 'settings']] as const).map(([l, I, s]) =>
      <button key={l} onClick={() => nav(s)} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-muted hover:bg-card ${l !== 'Explore' && screen === s ? 'bg-card text-white' : ''}`}><I size={14} />{l === 'Explore' ? 'Sample screens' : l}</button>)}
    <div className="mt-2 border-t border-line px-3 pt-3 pb-1 text-[11px] text-muted">Recent</div>
    {!items.length && <span className="px-3 py-2 text-xs text-muted">No conversations yet</span>}
    {items.slice(0, 8).map(c => <button key={c.id} onClick={() => nav('c/' + c.id)} className={`rounded-lg px-3 py-2 text-left text-xs text-muted hover:bg-card ${screen === 'c/' + c.id ? 'bg-card text-white' : ''}`}><span className="block truncate">{c.title}</span></button>)}
    <div className="mt-auto flex items-center gap-2.5 border-t border-line px-1 pt-3"><span className="size-7 rounded-full bg-sky" /><div className="flex-1 text-[11px] leading-tight">Local workspace<div className="text-muted">Saved in this browser</div></div><button aria-label="Settings" onClick={() => nav('settings')}><SlidersHorizontal size={14} /></button></div>
  </aside>
}

export const Header = ({ title, tag, menu, onShare, onDelete }: { title: string; tag?: ReactNode; menu: () => void; onShare?: () => void; onDelete?: () => void }) =>
  <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-5">
    <button aria-label="Toggle sidebar" onClick={menu}><PanelLeft size={18} /></button>
    <b className="truncate text-[13px]">{title}</b>{tag}
    <span className="ml-auto hidden md:block"><Btn onClick={onShare} disabled={!onShare}><Share size={12} />Copy chat</Btn></span>
    <button aria-label="Delete conversation" title="Delete conversation" disabled={!onDelete} onClick={onDelete} className="ml-auto rounded-lg bg-card p-1.5 disabled:opacity-40 md:ml-0"><Trash2 size={15} /></button>
    <button aria-label="New chat" onClick={() => go('empty')} className="rounded-lg bg-card p-1.5 md:hidden"><Plus size={15} /></button>
  </header>

export function Composer({ mode, setMode, text, setText, file, onFile, onSend, onStop, busy, big }: { mode: Mode; setMode: (m: Mode) => void; text: string; setText: (t: string) => void; file?: Attachment; onFile: (f?: File) => void; onSend: () => void; onStop: () => void; busy?: boolean; big?: boolean }) {
  const can = !busy && !!text.trim()
  return <div className={`mx-auto mb-5 w-[calc(100%-24px)] rounded-2xl border border-line bg-card p-3 ${big ? 'max-w-[660px]' : 'max-w-[588px]'}`}>
    {file && <span className="mb-2 inline-flex items-center gap-2 rounded-full bg-sky px-3 py-1 text-xs">{file.preview && <img src={file.preview} alt="" className="size-6 rounded object-cover" />}{file.name}<button aria-label="Remove attachment" onClick={() => onFile()}><X size={12} /></button></span>}
    <textarea value={text} onChange={e => setText(e.target.value)} disabled={busy} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (can) onSend() } }} rows={big ? 2 : 1} placeholder={busy ? 'Waiting for current generation to finish...' : 'Describe what you want to create...'} className="w-full resize-none bg-transparent px-1 text-[13px] outline-none placeholder:text-muted/70" />
    <div className="flex items-center gap-2 border-t border-line pt-2.5">
      <label aria-label="Attach image" className="cursor-pointer rounded-lg bg-bubble/50 p-2"><Paperclip size={14} /><input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} /></label>
      <div className="flex rounded-lg border border-line bg-side p-0.5 text-xs">{[['Image', Image], ['Video', Video]].map(([l, I]: any) =>
        <button key={l} disabled={busy} onClick={() => setMode(l)} className={`flex items-center gap-1.5 rounded-md px-3 py-1 ${mode === l ? (l === 'Video' ? 'bg-sky' : 'bg-violet') : 'text-muted'}`}><I size={12} />{l}</button>)}</div>
      {big && <span className="ml-auto hidden text-[11px] text-muted sm:block">Enter to send • Shift+Enter for new line</span>}
      <button aria-label={busy ? 'Stop' : 'Send'} disabled={!busy && !can} onClick={busy ? onStop : onSend} className={`rounded-lg p-2 ${big && 'sm:ml-2'} ${big ? '' : 'ml-auto'} ${can ? 'bg-violet' : 'bg-bubble'}`}>{busy ? <Square size={14} /> : <ArrowUp size={14} />}</button>
    </div>
  </div>
}

export const User = ({ children }: { children: ReactNode }) => <div className="ml-auto w-fit max-w-[392px] rounded-2xl bg-bubble px-4 py-3 text-xs leading-relaxed">{children}</div>
export const Agent = ({ children }: { children: ReactNode }) => <div className="flex flex-col gap-2 md:flex-row md:gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-violet/25 text-violet"><Sparkles size={13} /></span><div className="min-w-0 flex-1 space-y-3 text-xs leading-relaxed">{children}</div></div>

export function Result({ src, prompt, meta, video, onRegenerate, onEdit }: { src: string; prompt: string; meta: string; video?: boolean; onRegenerate?: () => void; onEdit?: () => void }) {
  const [failed, setFailed] = useState(false)
  const sample = !src.startsWith('http'), url = sample ? `/demo/${src}.jpg` : src
  return <div className="overflow-hidden rounded-xl border border-line bg-card">
    <div className="relative">{video && !sample ? <video src={url} controls className="w-full" /> : <img src={url} alt={prompt} className="w-full" />}
      {video && sample && <div className="absolute inset-x-2 bottom-2 font-mono text-[11px]"><div className="h-1 rounded bg-bubble"><div className="h-1 w-2/5 rounded bg-blue-300" /></div><div className="mt-2">▶  00:02 / 00:05</div></div>}</div>
    <div className="p-3"><div className="text-[11px] text-muted">Prompt used</div><p className="text-[11px] text-muted">{prompt}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2"><span className="mr-auto font-mono text-[10px] text-muted">{meta}</span>
        {sample ? <a href={url} download><Btn><Download size={12} />{video ? 'Download preview' : 'Download'}</Btn></a> : <Btn onClick={() => { setFailed(false); download(url).catch(() => setFailed(true)) }}><Download size={12} />{failed ? 'Retry download' : 'Download'}</Btn>}
        <Btn primary={video} onClick={onRegenerate} disabled={!onRegenerate}><RotateCw size={12} />Regenerate</Btn>{!video && <Btn primary onClick={onEdit} disabled={!onEdit}><Pencil size={12} />Continue editing</Btn>}</div></div>
  </div>
}
