import { createFalClient } from '@fal-ai/client'
import { createApp } from './app.js'
const key = process.env.FAL_KEY
const port = Number(process.env.PORT ?? 3001)
createApp(key ? createFalClient({ credentials: key }) : null)
  .listen(port, '127.0.0.1', () => console.log(`API on http://127.0.0.1:${port}${key ? '' : ' (FAL_KEY missing)'}`))
