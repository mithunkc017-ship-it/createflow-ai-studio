import { useState } from 'react'
import { Image, Hourglass, CircleAlert, CircleCheck, RotateCw } from 'lucide-react'
import { User, Agent, Result, Btn, go } from './ui'

function Clarify() {
  const [pick, setPick] = useState([0, 0])
  const qs = [['1. Which aspect ratio do you want?', '16:9 Widescreen', '2:3 Theatrical Poster', '1:1 Square'], ['2. Which lighting accent fits best?', 'Electric violet + steel blue', 'Warm amber + slate', 'Monochrome silver']]
  return <div className="space-y-3 rounded-xl border border-line bg-card p-3">
    <div className="flex justify-between text-[11px]">Clarification needed<span className="font-mono text-muted">2 quick picks</span></div>
    {qs.map(([q, ...o], i) => <div key={q}><b>{q}</b><div className="mt-2 flex flex-wrap gap-2">{o.map((l, j) => <Btn key={l} primary={pick[i] === j} onClick={() => setPick(p => p.map((v, k) => k === i ? j : v))}>{l}</Btn>)}</div></div>)}
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-muted">Or type custom instructions below<span className="text-white"><Btn primary onClick={() => go('loading')}>Generate with selections</Btn></span></div>
  </div>
}

export const SAMPLES = ['poster', 'active', 'clarify', 'loading', 'video']
export default function Samples({ screen }: { screen: string }) {
  return <>
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2 text-[11px] text-muted"><span className="mr-auto">Design sample. Nothing here was generated.</span>{SAMPLES.map(s => <Btn key={s} primary={s === screen} onClick={() => go(s)}>{s}</Btn>)}</div>
        {screen === 'active' && <>
          <User><div className="mb-2 flex items-center gap-2"><img src="/demo/bottle.jpg" alt="" className="size-9 rounded object-cover" /><span className="font-mono text-[10px]">ref-bottle-01.jpg<br />Reference image</span></div>Create a luxury product hero shot using this bottle silhouette on wet volcanic basalt stone with subtle violet and soft blue rim lighting.</User>
          <Agent><p>Here is the 4:3 studio hero shot matching your bottle silhouette, set on wet basalt with cool blue fill and electric violet edge highlights.</p><Result src="bottle" meta="1280 × 960 • PNG" prompt="Matte black glass perfume bottle resting on wet dark basalt stone, soft blue and violet studio rim light, water droplets, commercial product photography." /></Agent>
          <User>Nice. Can you make the mist behind the bottle slightly denser and warm up the key light?</User>
          <Agent><p className="animate-pulse text-blue-300">Adjusting lighting prompt and preparing variation...</p></Agent></>}
        {screen === 'clarify' && <><User>Design a moody sci-fi poster with a lone traveler in a brutalist canyon at twilight.</User><Agent><p>Before I render the scene, confirm two details so the framing and atmosphere land on the first pass:</p><Clarify /></Agent></>}
        {screen === 'loading' && <><User>16:9 widescreen with electric violet and steel blue lighting.</User><Agent>
          <div className="space-y-2.5 rounded-xl border border-line bg-card p-3"><div className="flex items-center gap-2"><Image size={13} /><b className="mr-auto">Image generation</b><span className="rounded-full bg-sky px-2 font-mono text-[10px]">16:9 • Rendering</span></div>
            <div className="h-1 overflow-hidden rounded bg-bubble"><div className="h-1 w-2/5 animate-pulse rounded bg-violet" /></div><p className="text-blue-300">Synthesizing 16:9 keyframe on Flux Pro...</p>
            <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-lg border border-line bg-side text-muted"><Hourglass size={18} />Preview will appear here when ready</div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-muted">Prompt: Lone traveler in a monumental brutalist canyon at twilight, electric violet and steel blue lighting.<Btn onClick={() => go('clarify')}>Cancel</Btn></div></div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-red-300/30 bg-card p-3"><CircleAlert size={15} className="text-red-300" /><div className="flex-1"><b>Previous video pass timed out</b><div className="text-[11px] text-muted">The render worker disconnected before returning a frame. No credits were deducted.</div></div><button disabled title="Sample only" className="flex items-center gap-1.5 rounded-full bg-red-800 opacity-40 px-3 py-1.5"><RotateCw size={12} />Retry generation</button></div></Agent></>}
        {(screen === 'poster' || screen === 'video') && <>
          <User>{screen === 'video' ? 'Turn this rainy rooftop dusk scene into a 5-second slow forward dolly shot with gentle rain ripples and soft neon reflections.' : '16:9 widescreen with electric violet and steel blue lighting.'}</User>
          <Agent><div className="flex items-center gap-2"><span className="flex items-center gap-1 rounded-full bg-emerald-800 px-2 py-0.5 text-[11px]"><CircleCheck size={11} />{screen === 'video' ? 'Video' : 'Image'} ready</span><span className="text-muted">{screen === 'video' ? '5.0s • 24fps • 1080p' : 'Generated in 6.4s'}</span></div>
            {screen === 'video' ? <Result video src="rooftop" meta="1920 × 1080 • MP4" prompt="Slow forward dolly shot across a rain-slicked rooftop overlooking a misty skyline at dusk, subtle rain ripples, soft blue and violet reflections, anamorphic lens flare." />
              : <Result src="poster" meta="1344 × 768 • 16:9 • PNG" prompt="Cinematic sci-fi film still of a lone traveler standing in a monumental brutalist canyon at twilight, subtle volumetric mist, electric violet and soft steel blue atmospheric lighting, 35mm film grain." />}</Agent></>}
  </>
}
