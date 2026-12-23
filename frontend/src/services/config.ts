const raw: string = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')
export const API_URL = raw.startsWith('http') && !raw.endsWith('/api') ? `${raw}/api` : raw
export const MAX_UPLOAD = 10 * 1024 * 1024
export const UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/webp']
