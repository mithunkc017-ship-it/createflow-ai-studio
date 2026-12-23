import { API_URL } from './config'
export class ApiError extends Error {}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try { res = await fetch(API_URL + path, init) } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError('Cannot reach the backend. Check that it is running.')
  }
  const json = res.headers.get('content-type')?.includes('json') ? await res.json() : null
  if (!res.ok || !json) throw new ApiError(json?.error ?? (res.status === 404 || res.ok ? 'The agent backend is not connected yet.' : `Request failed (${res.status})`))
  return json as T
}
