import { createFalClient } from '@fal-ai/client'
import { createApp } from './app.js'
const { FAL_KEY: key, APP_ACCESS_CODE: accessCode, ALLOWED_ORIGIN: allowedOrigin, NODE_ENV, RENDER } = process.env
const fail = (message: string) => { console.error(message); process.exit(1) }
// Fail closed: never start an API that anyone could use to spend credit.
if (!accessCode || accessCode.length < 16) fail('Set APP_ACCESS_CODE to at least 16 characters.')
if ((NODE_ENV === 'production' || RENDER) && !allowedOrigin?.startsWith('https://')) fail('Set ALLOWED_ORIGIN to your https:// frontend origin.')
const port = Number(process.env.PORT || 3001)
createApp(key ? createFalClient({ credentials: key }) : null, { accessCode, allowedOrigin, dailyLimit: Number(process.env.DAILY_LIMIT) || 50 })
  .listen(port, '0.0.0.0', () => console.log(`API listening on port ${port}${key ? '' : ' (FAL_KEY missing)'}`))
