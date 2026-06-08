# Self-Hosting Quickstart (Apna Supabase + Vercel)

Ye guide tab use karo jab tum is project ko Lovable Cloud se hata kar **apne Supabase project** aur **Vercel** pe deploy karna chahte ho.

## 1. Naye Supabase project mein schema banao

Supabase Dashboard → **SQL Editor** → New query → ye 2 files paste karke run karo (order important hai):

1. `migration/01-schema-public.sql`  — saari tables + RLS + functions
2. `migration/02-storage-and-auth-trigger.sql`  — storage bucket + signup trigger

> Agar `migration/` folder repo mein nahi hai, to Lovable chat se download karo (artifacts mein attached hain).

Verify:
```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema='public' ORDER BY 1;
```
Expected: `appointments, chatbots, knowledge_sources, leads, messages, profiles, rate_limits, subscriptions, transactions`.

## 2. Auth setup

Supabase Dashboard → **Authentication → Providers**:
- **Email** enable karo
- **Google** enable karo (Google Cloud Console se Client ID/Secret leke)

**Authentication → URL Configuration → Redirect URLs** mein add karo:
- `http://localhost:8080`
- Tumhara Vercel/production URL

## 3. Frontend env vars

Repo root mein `.env` banao (`.env.example` se copy karke):
```bash
VITE_SUPABASE_URL="https://YOUR-PROJECT.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-anon-key"
VITE_SUPABASE_PROJECT_ID="YOUR-PROJECT"
```

Vercel pe deploy karte waqt yehi 3 vars Vercel dashboard mein bhi add karo.

## 4. Edge functions deploy

```bash
npm install -g supabase
supabase login
supabase link --project-ref YOUR-PROJECT

# Required secret — Google AI Studio key (https://aistudio.google.com/app/apikey)
supabase secrets set GEMINI_API_KEY="your-gemini-key"

# Optional (only if Paddle billing use kar rahe ho)
supabase secrets set PADDLE_LIVE_API_KEY="..."
supabase secrets set PADDLE_SANDBOX_API_KEY="..."
supabase secrets set PAYMENTS_LIVE_WEBHOOK_SECRET="..."
supabase secrets set PAYMENTS_SANDBOX_WEBHOOK_SECRET="..."

# Deploy all functions
supabase functions deploy chat bot-config crawl-site lead appointment \
  parse-knowledge message-feedback delete-account customer-portal \
  get-paddle-price payments-webhook
```

> `chat/` aur `lead/` edge functions automatically `GEMINI_API_KEY` use karenge agar wo set hai. Lovable Cloud pe wahi code `LOVABLE_API_KEY` se fallback chalata hai — koi extra change nahi chahiye.

## 5. Run locally

```bash
npm install
npm run dev
```

Open http://localhost:8080 → signup karo → done.

## 6. Vercel deploy

- vercel.com → **Import GitHub repo**
- Environment Variables mein 3 `VITE_*` vars paste karo
- Deploy

## Note: Paddle webhooks

Agar Paddle billing use kar rahe ho, Paddle dashboard mein webhook URL update karna parega:
`https://YOUR-PROJECT.supabase.co/functions/v1/payments-webhook`