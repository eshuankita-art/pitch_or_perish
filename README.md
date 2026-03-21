<<<<<<< HEAD
# pitch_or_perish
=======
# Pitch or Perish

AI startup idea generator + brutally honest startup chatbot.

Generate startup ideas, score them, review pros/cons, and ask follow-up strategy questions (pricing, customer segment, GTM, risks, etc.).

## Features

- AI-generated startup ideas from a domain/topic input
- Structured output: idea, score, pros, cons, verdict
- Startup chatbot with contextual Q&A based on the current idea
- Local idea history in browser storage
- Fallback responses when API quota is unavailable
- Responsive dark dashboard UI

## Tech Stack

- Frontend: HTML, CSS, Vanilla JavaScript
- Backend for production: Vercel Serverless Functions (`api/*`)
- Optional local backend: Node.js + Express (`server.js`)

## Project Structure

```txt
pitch-or-perish/
├── api/
│   ├── chat.js
│   ├── generate-idea.js
│   └── _lib/startup-ai.js
├── index.html
├── style.css
├── script.js
├── server.js
├── vercel.json
├── package.json
├── .gitignore
└── README.md
```

## Environment Variables

Create a local `.env` for local development:

```env
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4o-mini
```

For Vercel production, set the same variables in the Vercel project settings (do not rely on `.env` in production).

## Run Locally

1. Install dependencies:

```bash
npm install
```

2. Start local server:

```bash
npm start
```

3. Open:

`http://localhost:3000`

> On Windows PowerShell with execution policy errors, use `npm.cmd`:
>
> ```powershell
> & "C:\Program Files\nodejs\npm.cmd" install
> & "C:\Program Files\nodejs\npm.cmd" start
> ```

## Deploy to Vercel

### Option A: Vercel Dashboard (recommended)

1. Push this repo to GitHub.
2. Go to [Vercel](https://vercel.com/) and import the GitHub repository.
3. Add environment variables in Vercel project settings:
   - `OPENAI_API_KEY`
   - `OPENAI_MODEL` (optional, default `gpt-4o-mini`)
4. Deploy.

### Option B: Vercel CLI

```bash
npm i -g vercel
vercel
vercel --prod
```

Then set env vars (or via dashboard):

```bash
vercel env add OPENAI_API_KEY
vercel env add OPENAI_MODEL
```

## Push to GitHub

Run these commands from project root:

```bash
git init
git add .
git commit -m "Prepare app for Vercel deployment with serverless APIs and updated docs"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## Important Security Note

- `.env` is ignored via `.gitignore`, but if a key was ever exposed publicly, rotate it immediately in your OpenAI dashboard.
- Never commit secrets to GitHub.

## API Endpoints

- `POST /api/generate-idea`
  - body: `{ "domain": "ai healthcare" }`
- `POST /api/chat`
  - body: `{ "question": "...", "idea": { ... } }`

Both endpoints return fallback output if model calls fail.

## License

MIT
>>>>>>> a624a23 (Prepare Vercel deployment with serverless APIs and improved docs.)
