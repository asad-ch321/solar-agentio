# Self-hosting SolarChatbot AI

This guide walks you through running SolarChatbot AI on your own infrastructure
after exporting the project from Lovable to GitHub.

## 1. Prerequisites

- A free [Supabase](https://supabase.com) project (acts as the database, auth, storage, and edge function host).
- A [Google AI Studio](https://aistudio.google.com/app/apikey) API key for Gemini.
- Node 20+ and either `npm`, `bun`, or `pnpm` for the frontend.
- The [Supabase CLI](https://supabase.com/docs/guides/cli) for deploying edge functions.

## 2. Environment variables

### Frontend (`.env` in the project root)

```bash
VITE_SUPABASE_URL="https://YOUR-PROJECT.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-anon-key"        # used by the app
# Optional alias accepted by the embed widget:
VITE_SUPABASE_ANON_KEY="your-anon-key"
VITE_SUPABASE_PROJECT_ID="YOUR-PROJECT"
```

> The Supabase **anon / publishable** key is safe to ship in client code — it
> is enforced by Row Level Security on the database side.

### Edge functions (set as Supabase secrets, **never** committed)

```bash
supabase secrets set GEMINI_API_KEY="your-google-ai-studio-key"
# Optional — defaults to gemini-2.5-flash-lite
supabase secrets set GEMINI_MODEL="gemini-2.5-flash-lite"
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are
injected automatically by the Supabase Edge runtime — you do **not** need to
set them manually.

## 3. Database schema

Open the Supabase SQL editor and run the contents of
[`supabase/schema.sql`](supabase/schema.sql). The file is idempotent — it
creates every table, RLS policy, function, trigger, and storage bucket the
app needs.

If you prefer the Supabase CLI, the timestamped files in
`supabase/migrations/` will produce the same schema:

```bash
supabase link --project-ref YOUR-PROJECT
supabase db push
```

## 4. Authentication

1. In **Authentication → Providers**, enable **Email** (and optionally
   **Google**).
2. Add `http://localhost:8080` and your production domain to
   **Authentication → URL Configuration → Redirect URLs**.
3. The included database trigger automatically creates a `profiles` row for
   every new signup.

## 5. Deploy the edge functions

```bash
supabase functions deploy chat
supabase functions deploy bot-config
supabase functions deploy crawl-site
supabase functions deploy lead
```

## 6. Run the frontend

```bash
npm install     # or: bun install
npm run dev     # http://localhost:8080
```

For production, build with `npm run build` and host the `dist/` folder on
any static host (Vercel, Netlify, Cloudflare Pages, S3 + CloudFront, etc.).

## 7. Verify

- Sign up at `/auth`, then complete onboarding.
- Create a chatbot and paste a website URL — the `crawl-site` function fills
  the knowledge base.
- Open the chatbot tester. The first reply confirms `GEMINI_API_KEY` is
  wired up correctly.

## What changed from the Lovable Cloud version?

| Concern        | Lovable Cloud (previous)              | Self-hosted (now)                                   |
| -------------- | ------------------------------------- | --------------------------------------------------- |
| AI provider    | Lovable AI Gateway (`LOVABLE_API_KEY`) | Google Gemini API directly (`GEMINI_API_KEY`)       |
| Auth helper    | `@/integrations/lovable` for Google    | `supabase.auth.signInWithOAuth({ provider: "google" })` |
| Database       | Supabase managed by Lovable            | Your own Supabase project                           |
| Schema         | Lovable migrations                     | `supabase/schema.sql` (single file)                 |

No Lovable Cloud–specific APIs remain in the codebase.