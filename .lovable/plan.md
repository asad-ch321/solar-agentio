## Migration Package: Lovable Cloud → Apna Supabase + Vercel

Tumhare project ka complete backend migration package banayenge `/mnt/documents/migration/` folder mein, jisko tum naye Supabase project + Vercel deploy ke liye use karoge.

### Pehle Confirmed Decisions
- **Existing users**: Delete (koi paid user nahi hai)
- **AI**: Tumhari apni Gemini API key use hogi (Lovable AI gateway hata denge)
- **Frontend**: GitHub → Vercel (tum khud handle karoge)
- **Backend**: Naya Supabase (jo tum khud connect karoge)

### Migration Package Contents

```
/mnt/documents/migration/
├── 01-schema.sql              (885 lines — saari tables, RLS, functions, triggers)
├── 02-data.sql                (175 lines — saara public data INSERT statements)
├── 03-storage-setup.sql       (chatbot-assets bucket + policies)
├── 04-storage-files/          (bucket ki saari files download)
├── edge-functions/            (12 functions — Gemini ke liye modified)
│   ├── chat/                  ← LOVABLE_API_KEY hata ke GEMINI_API_KEY
│   ├── lead/                  ← Same
│   ├── _shared/
│   ├── appointment/, bot-config/, crawl-site/, customer-portal/,
│   ├── delete-account/, get-paddle-price/, message-feedback/,
│   ├── parse-knowledge/, payments-webhook/
├── 05-secrets-checklist.md    (naye Supabase mein add karne wale secrets)
└── README.md                  (Urdu/English step-by-step guide)
```

### Steps Main Karunga

1. **Schema dump** (`pg_dump` se nikala — 885 lines ready hai)
2. **Data dump** (`pg_dump --data-only` se nikala — 175 lines ready hai)
3. **Storage bucket migration SQL** likhunga (bucket create + RLS policies)
4. **Storage files** download karunga `chatbot-assets` bucket se
5. **Edge functions** copy karunga + 3 files modify karunga jo Lovable AI use kar rahi hain:
   - `chat/index.ts` → Gemini direct API (`generativelanguage.googleapis.com`)
   - `lead/index.ts` → Gemini direct API
   - `_shared/paddle.ts` → check karke fix
6. **Secrets checklist** banaunga (Vercel + Supabase dono ke liye)
7. **README** likhunga Urdu/English mein — step by step kya kaha paste karna hai

### Tum Kya Karoge (README mein detail hoga)

1. **Naya Supabase project** banao
2. SQL Editor mein paste karo: `01-schema.sql` → `02-data.sql` → `03-storage-setup.sql`
3. **Storage files** upload karo `chatbot-assets` bucket mein (script provide karunga)
4. **Supabase CLI install** karke edge functions deploy karo (`supabase functions deploy`)
5. **Secrets add karo** naye Supabase mein:
   - `GEMINI_API_KEY` (tumhari)
   - `PADDLE_LIVE_API_KEY`, `PADDLE_SANDBOX_API_KEY`
   - `PAYMENTS_LIVE_WEBHOOK_SECRET`, `PAYMENTS_SANDBOX_WEBHOOK_SECRET`
6. **Google OAuth setup** Supabase dashboard se (callback URL change hoga)
7. **Paddle dashboard** mein webhook URL update karo naye edge function pe
8. **GitHub repo** Vercel se connect karo
9. **Vercel env vars** mein add karo: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
10. **Deploy** → live

### Jo Cheezein Migrate NAHI Hongi

| Cheez | Reason |
|------|--------|
| `auth.users` | User confirmed: dobara signup karenge |
| Google OAuth config | Naye project mein dashboard se manually |
| Lovable AI Gateway | Gemini direct API se replace ho raha hai |
| Paddle webhook URL | Manually Paddle dashboard se update |

### Technical Note

`pg_dump` se schema/data already nikal chuka hoon (885 + 175 lines). Bas baaki package banane ke liye **build mode** chahiye kyunke main `/mnt/documents/migration/` mein files likhne wala hoon aur 3 edge functions modify karunga.

**Build mode pe switch karke "Approve" karo, phir main complete package bana ke download link de doonga.**