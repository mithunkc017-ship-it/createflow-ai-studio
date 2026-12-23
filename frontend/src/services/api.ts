import { API_URL } from './config'
const CODE = 'createflow.code'
export const getCode = () => { try { return localStorage.getItem(CODE) ?? '' } catch { return '' } }
export const setCode = (v: string) => { try { localStorage.setItem(CODE, v.trim()) } catch { /* storage blocked */ } }
const withCode = (init?: RequestInit): RequestInit => ({ ...init, headers: { ...(init?.headers as Record<string, string>), 'X-Access-Code': getCode() } })

/** A plain link cannot send the access code, so fetch the file and save the blob. */
export async function download(url: string) {
  const res = await fetch(`${API_URL}/download?url=${encodeURIComponent(url)}`, withCode())
  if (!res.ok) throw new Error('Download failed')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(await res.blob())
  a.download = new URL(url).pathname.split('/').pop() || 'createflow-media'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}
export class ApiError extends Error {}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try { res = await fetch(API_URL + path, withCode(init)) } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError('Cannot reach the backend. Check that it is running.')
  }
  const json = res.headers.get('content-type')?.includes('json') ? await res.json() : null
  if (!res.ok || !json) throw new ApiError(json?.error ?? (res.status === 404 || res.ok ? 'The agent backend is not connected yet.' : `Request failed (${res.status})`))
  return json as T
}
