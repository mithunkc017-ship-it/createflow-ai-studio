# CreateFlow

Chat-based image and video creation using the fal Agent SDK (`createFalClient().agent` in `@fal-ai/client@1.11.0-alpha.4`).

Needs Node 22.22+ and a fal key with the **AGENT** permission. Generation costs money.

## Windows PowerShell
Terminal 1:

    cd backend
    npm install
    Copy-Item .env.example .env
    notepad .env      # set FAL_KEY
    npm start

Terminal 2:

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173. Settings > Test connection checks that the server has a key (it does not validate it).

## Checks
`npm run typecheck` and `npm test` in backend; `npm run build` in frontend.

## Access code
The server will not start without `APP_ACCESS_CODE` (16+ characters), locally too. Put it in `backend/.env`, then enter the same value in the app under Settings. Generate one in PowerShell:

    [guid]::NewGuid().ToString('N')

## Deploy
**1. Backend on Render.** New > Blueprint > this repository (uses `render.yaml`). Set:

| Variable | Value |
| - | - |
| `FAL_KEY` | fal key with the AGENT permission |
| `APP_ACCESS_CODE` | your random code |
| `ALLOWED_ORIGIN` | the Vercel URL, e.g. `https://your-app.vercel.app` (no path) |
| `DAILY_LIMIT` | optional, default 50 generation requests |

`NODE_ENV` and `NODE_VERSION` come from the blueprint. Render sets `PORT`.

**2. Frontend on Vercel.** Import the repository, set Root Directory to `frontend`, and add `VITE_API_URL` = `https://YOUR-SERVICE.onrender.com/api`. Never add `FAL_KEY` or the access code to Vercel.

**3.** Put the final Vercel URL in `ALLOWED_ORIGIN` on Render and redeploy. Redeploy Vercel whenever `VITE_API_URL` changes. In the app, open Settings, enter the code and press Test connection (checks the code and that a key is set, not that the key is valid).

Limits: 10 generation requests a minute per address, a shared daily cap, and a lock after 10 wrong codes. Counters are in memory and reset on restart. The daily cap counts requests, not money. Preview deployments on other URLs are blocked by CORS.

## Flow
Browser > `/api` (Express) > fal Agent. The browser polls the response; questions and approvals resume the same response.
The API is protected by one shared access code, not user accounts. Anyone who has the code can spend your credit.
