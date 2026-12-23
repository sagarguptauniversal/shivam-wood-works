# Shivam Wood Works — Website & Mobile-First ERP

Unified Next.js (App Router) application hosting:
- **Public Website (`/` & `/products/[slug]`):** Edge-cached, strictly **price-free** product catalogue with automatic live `In Stock` / `Out of Stock` / `Made to Order` and `Trending` tags synced from the ERP via `revalidateTag('public-catalog')`.
- **Private ERP (`/erp/*`):** Mobile-first business management & employee portal with PostgreSQL Row-Level Security (RLS), auto-generated Employee IDs (`SWW-001`) & owner-visible temporary passwords, independent Half-Day/Overtime attendance with owner overrides, Quick Billing (last-rate memory, Tempo Bhada, Preview/Download/Share PDF invoices), Industrial Order Book, Workshop Expenses, Payroll & Payslip PDFs, Reports, CSV/JSON Backups, and a **Gemini ↔ Groq** failover AI assistant.

## Live Setup (Supabase Mumbai `ap-south-1`)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a free **Supabase** project in **Mumbai (`ap-south-1`)** (co-located with Vercel `bom1`).
3. Run these SQL files in order inside the Supabase **SQL Editor**:
   - `supabase/migrations/0001_init.sql`
   - `supabase/migrations/0002_phase2_rpcs.sql`
   - `supabase/migrations/0003_phase3_rpcs.sql`
   - `supabase/migrations/0004_vyapar_upgrade.sql`
   - `supabase/migrations/0005_advanced_ems.sql`
   - `supabase/seed.sql`
4. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(server-only)*
   - `TEMP_PASSWORD_ENCRYPTION_KEY` *(generate via `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)*
   - `REVALIDATE_SECRET` *(any random string)*
   - `GEMINI_API_KEY` & `GROQ_API_KEY` *(optional — free tier; server-only)*
5. Create your Owner login in **Supabase Auth → Users**, then run:
   ```sql
   insert into public.profiles (id, role, employee_code, full_name, is_active)
   values ('<YOUR_AUTH_USER_UUID>', 'owner', 'OWNER-01', 'Ajay Gupta', true);
   ```
6. Start locally:
   ```bash
   npm run dev
   ```

## Deploy to Vercel (`shivamwoodworks.vercel.app`)

1. Push this repo to GitHub and import into Vercel (`vercel.json` pins deployment to **`bom1` Mumbai**).
2. Add all environment variables from `.env.local` inside **Vercel → Project Settings → Environment Variables**.
3. Deploy — then verify:
   - `/` and `/products/[slug]` show **zero prices** and load instantly from edge cache.
   - `/erp/login` signs in Owner (`email`) → `/erp` and Workers (`SWW-001`) → `/erp/me`.
   - On Android Chrome, open `/erp` → Menu → **Add to Home screen** to install as a fast PWA app.
   - Periodically tap **Business Settings → Download Backup** to keep a local JSON copy of all records.

## All 5 Phases Completed

- [x] **Phase 1 — Foundation & Public Catalogue** (Schema + RLS + RPCs, Employee ID & encrypted temp password APIs, price-free public website, ERP shell, Worker Portal, Business Settings sync)
- [x] **Phase 2 — Core Billing & Stock** (Products CRUD, Simple Inventory, Parties/Udhaar, Atomic Billing with last-rate memory, Tempo Bhada, Preview/Download/Share PDF invoices)
- [x] **Phase 3 — Orders, Expenses & Full Payroll** (Order Book → Convert to Bill, Workshop Expenses, Live Worker Attendance & Owner Overrides, Advances & Salary Slips)
- [x] **Phase 4 — Analytics, Reports & AI Layer** (Yearly/Monthly Sales & Expense bar charts, Top Customers, Best-Selling Products, CSV exports, Gemini ↔ Groq AI Router)
- [x] **Phase 5 — Polish, Backup & Go-Live** (One-click full JSON backup excluding passwords, Payslip Preview/Download PDF, PWA service worker, loading skeletons, error & 404 boundaries)
