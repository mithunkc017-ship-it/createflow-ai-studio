export const API_URL: string = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')
export const MAX_UPLOAD = 10 * 1024 * 1024
export const UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/webp']
