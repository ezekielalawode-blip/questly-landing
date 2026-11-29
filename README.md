# Questly waitlist site

**Live:** https://questly-landing-seven.vercel.app · Privacy policy at `/privacy`

The landing page (`index.html`) saves every signup to your own Supabase database. Each person gets an invite link, and people who bring friends move up the list.

Vercel redeploys automatically on every push to `main`.

## Launch switch
When the app is live, add **`APP_URL`** (e.g. `https://questly-app.vercel.app`) under Vercel → Settings → Environment Variables for this project, then **Redeploy**. Every waitlist form becomes a **"Start free"** button pointing to `APP_URL/signup`, and "Early access" becomes "Open beta". Remove `APP_URL` and redeploy to switch back. The waitlist table keeps its data either way.

## What's in here

| File | What it does |
|---|---|
| `index.html` | The landing page. This is also the version published as the Claude artifact preview. |
| `supabase/waitlist.sql` | Creates the `waitlist` table and the `join_waitlist()` function the form calls. |
| `build.mjs` | Builds `dist/index.html` for hosting and fills in your Supabase settings. |
| `vercel.json` | Tells Vercel how to build and serve the site (clean URLs such as `/privacy`). |
| `public/` | Files copied to the site as they are: `privacy.html`, `og.png` (the share image), `favicon.svg` and `apple-touch-icon.png`. |

## Go live in about 15 minutes

### 1. Create the database (5 min)
1. Sign up at supabase.com and create a project. Pick the region closest to your audience (for example `eu-west` for Europe and Africa).
2. In the project, open **SQL Editor → New query**. Paste in all of `supabase/waitlist.sql` and click **Run**.
3. Open **Project Settings → API** and copy two things:
   - the **Project URL** (`https://xxxx.supabase.co`)
   - the **anon / publishable key**. It is safe to use in a web page: the database only lets visitors call `join_waitlist()`, and nobody can read the list.
   - **Never** use the `service_role` / secret key here.

### 2. Put the site online (5 min)
1. Push this folder to a GitHub repo.
2. On vercel.com: **Add New → Project →** choose the repo.
3. Under **Environment Variables**, add:
   - `SUPABASE_URL`: your Project URL
   - `SUPABASE_ANON_KEY`: your anon / publishable key
   - `SITE_URL` (optional): your domain, e.g. `https://questly.ai`. Without it, the build uses Vercel's production address, which becomes your custom domain once you add one. Invite links and the share image use this address.
4. Click **Deploy**. Then connect your domain under **Settings → Domains**.

To test on your own computer instead:

```bash
SUPABASE_URL=https://xxxx.supabase.co SUPABASE_ANON_KEY=... SITE_URL=http://localhost:8080 node build.mjs
npx serve dist -l 8080
```

### 3. See your signups
In Supabase, open **Table Editor → waitlist**. Each row has the email, role, the person's own invite code, who referred them, which form they used (`hero` or `cta`), and when they joined. Click **Export → CSV** to load the list into Loops, Mailchimp, Resend or a spreadsheet.

A ranked view, with referrals counted (run it in the SQL Editor):

```sql
select w.email, w.role, w.created_at, count(r.id) as referrals
from waitlist w left join waitlist r on r.referred_by = w.ref_code
group by w.id order by referrals desc, w.created_at;
```

## How the place in line works
- People are ranked by **number of friends referred** first, then by **who joined first**.
- A friend counts when they sign up through `yoursite.com/?ref=CODE`. Unknown codes are ignored.
- Signing up again with the same email doesn't create a duplicate. It shows the person their current place and invite link.

## Before you promote it widely
- **Spam protection:** both forms have a hidden trap field that stops simple bots. Add Cloudflare Turnstile (free) once traffic grows.
- **Privacy:** `public/privacy.html` is live at `/privacy`, and both forms link to it. Its contact shows **hello@questly.ai** but the email link goes to the founder's Gmail. Once you own questly.ai, set up free forwarding from hello@ to that Gmail (Cloudflare Email Routing or ImprovMX), so copied addresses don't bounce. Update the policy when you add an email-sending service (such as Resend or Loops). It's a plain-English starting point, not legal advice.
- **Small privacy tradeoff:** anyone who types an email that is already on the list sees that person's place and invite link. That's normal for waitlists. If you'd rather avoid it, the fix is to send confirmation by email instead.
- **Social preview image:** `public/og.png` (1200×630) is wired in. To change it, replace the file and keep the same size.
- **Welcome email:** connect a Supabase Database Webhook to Resend or Loops to send a welcome email to each new row.

## The Claude artifact preview
The published Claude artifact always runs in **preview mode**. Pages hosted on Claude can't send data to outside services, so the form there shows the success screen with a clear "nothing was saved" note. Only the deployed site saves signups.
