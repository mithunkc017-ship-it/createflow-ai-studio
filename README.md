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

## Flow
Browser > `/api` (Express) > fal Agent. The browser polls the response; questions and approvals resume the same response.
The server listens on localhost only and has no login: do not expose it publicly, anyone could spend your credit.
