# Campus Canteen POS

A simple point-of-sale web app for a campus canteen with **3 counters**. All counters share one Next.js app and one Supabase database. If Counter 1 sells an item, the stock change is visible to the other counters.

## What it does

- Admin dashboard (today’s sales, orders, items sold, low stock, totals by counter)
- POS screen for fast cashier sales
- Product and category management
- Inventory with stock additions
- Sales history and receipts (80mm thermal-printer-friendly, browser print dialog)
- Cashier users assigned to Counter 1, 2, or 3

Cashiers can only use POS and view their own sales. Admins can manage catalog, inventory, users, and reports.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Supabase Auth + PostgreSQL
- Deploy to Vercel

---

## 1. Create a Supabase project

1. Go to [https://supabase.com](https://supabase.com) and create a project.
2. Wait until the database is ready.
3. Open **Project Settings → API** and copy:
   - Project URL
   - `anon` `public` key
   - `service_role` key (server only — never expose this in the browser)

## 2. Configure environment variables

Copy `.env.example` to `.env.local` (already created in this repo) and fill in real values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

`.env.local` is gitignored. Do not commit real keys.

## 3. Run the database schema

In the Supabase dashboard, open **SQL Editor**.

1. Paste and run `supabase/schema.sql`.
2. (Optional) paste and run `supabase/seed.sql` for sample categories and products.

This creates tables, foreign keys, RLS policies, realtime stock updates, and the `complete_sale` function. That function locks product rows, writes the sale and line items, then reduces stock in one transaction so two counters cannot sell the last item at the same time.

## 4. Configure Supabase Auth

1. Open **Authentication → Providers** and keep **Email** enabled.
2. Open **Authentication → Settings**.
3. For a canteen (no public signup), turn **off** “Allow new users to sign up” if you only want admins to create cashiers from the Users page.
4. Optionally turn **off** “Confirm email” so the first admin can log in immediately. If you leave confirmation on, confirm the admin user in **Authentication → Users**.

## 5. Create the first admin

1. Open **Authentication → Users → Add user**.
2. Create a user with email + password (auto-confirm the email if asked).
3. The first user is promoted to **admin** automatically by a database trigger.

If the profile did not become admin (for example a cashier was created first), run this in the SQL Editor:

```sql
UPDATE public.profiles
SET role = 'admin', counter_id = NULL
WHERE email = 'admin@yourcanteen.com';
```

## 6. Counters

There is no separate counters table. Counters are fixed:

- Counter 1
- Counter 2
- Counter 3

Assign a cashier to one of these when you create the user.

## 7. Create cashier accounts

1. Log in as admin.
2. Open **Users**.
3. Create three cashiers, each assigned to a different counter.

The service role key is used only on the server to create Auth users.

## 8. Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- Admin → Dashboard
- Cashier → POS (their counter is shown in the header)

## 9. Deploy to Vercel

1. Push this project to GitHub (without `.env.local`).
2. Import the repo in [Vercel](https://vercel.com).
3. Set the same environment variables as `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Deploy.
5. In Supabase **Authentication → URL Configuration**, add your Vercel URL to **Site URL** and **Redirect URLs**.

Production should use the same (or a dedicated production) Supabase project after you have run `schema.sql` there.

---

## Roles

**Admin:** Dashboard, POS, Products, Categories, Inventory, Sales, Users.

**Cashier:** POS, My Sales.

Every sale stores `counter_id` and `cashier_id`. Prices and totals are calculated on the server from current database prices, not from the browser.




 a short usage note or blank line tweak

---

## Printing receipts

After a sale, the receipt page opens. Click **Print** and choose an 80mm thermal printer in the browser print dialog. The app does not talk to the printer directly.
