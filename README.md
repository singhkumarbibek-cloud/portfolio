# Bibek Kumar Singh — Personal Site

A fast, self-managed personal site built to run for free on **GitHub Pages**.

- Public page: hero, about, skills, projects, contact form
- Private editor at `/admin.html`: add / edit / hide / delete projects, change all page text, read contact messages
- Content lives in **Supabase** (free tier); the site itself is plain HTML/CSS/JS
- SEO-ready: proper title, meta description, Open Graph, JSON-LD, sitemap, robots.txt
- Light / dark theme, responsive, keyboard-accessible, no build step

---

## 1. Preview it locally

ES modules need a local server (opening `index.html` directly from disk won't work).

```bash
# from the project folder — pick whichever you have
python -m http.server 8080
# or
npx serve .
```

Then open <http://localhost:8080>. The site works immediately in **demo mode** with placeholder content.

---

## 2. Connect Supabase (enables editing + message inbox)

1. Create a free account at <https://supabase.com> and a new project.
2. Open **SQL Editor → New query**, paste the contents of
   [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   This creates the tables, security rules, and seeds your starting text.
3. Go to **Authentication → Users → Add user** and create your own login:
   - Email: the address you want to sign in with
   - Password: a strong password
   - Tick **Auto Confirm User**
   *(There is no public sign-up, so only this account can edit the site.)*
4. Go to **Project Settings → API** and copy:
   - **Project URL**
   - **anon public** key
5. Paste both into [`assets/js/config.js`](assets/js/config.js):

```js
export const CONFIG = {
  supabaseUrl: "https://YOUR-PROJECT.supabase.co",
  supabaseAnonKey: "YOUR-ANON-KEY",
  web3formsKey: "",
  siteUrl: "https://YOURNAME.github.io/portfolio",
};
```

6. Reload the site and open `/admin.html` → sign in. You're in.

> The anon key is designed to be public. Security is enforced by Row Level Security
> in `schema.sql`: anonymous visitors can only *read* published content and *send*
> messages — they cannot edit or delete anything.

### Get an email for every message (optional but recommended)

By default, messages are saved in your admin inbox. To also receive them by email:

1. Go to <https://web3forms.com>, enter your email, and copy the free **Access Key**.
2. Paste it into `CONFIG.web3formsKey` in `assets/js/config.js`.

No key? The contact form still works (messages appear under **Messages** in admin).

---

## 3. Publish on GitHub Pages

1. Create a repository on GitHub (e.g. `portfolio`).
2. Push this folder to it:

```bash
git init
git add .
git commit -m "Personal site"
git branch -M main
git remote add origin https://github.com/YOURNAME/portfolio.git
git push -u origin main
```

3. In the repo: **Settings → Pages → Build and deployment**
   - Source: **Deploy from a branch**
   - Branch: **main**, folder: **/ (root)**
   - Save.
4. Wait a minute. Your site is at
   `https://YOURNAME.github.io/portfolio/`
   (or `https://YOURNAME.github.io/` if you named the repo `YOURNAME.github.io`).

5. Update `CONFIG.siteUrl` in `assets/js/config.js`, plus `sitemap.xml` and
   `robots.txt` with that real address. (The canonical URL and `og:url` are
   generated automatically from `CONFIG.siteUrl`.)

---

## 4. Show up when someone searches your name

The page is already optimised for “Bibek Kumar Singh”:

- `<title>`, `<meta name="description">`, and JSON-LD `Person` markup
- Your name is in the `<h1>` and repeated in the about/facts sections
- Social preview tags for sharing links

To help Google index it:

1. Open [Google Search Console](https://search.google.com/search-console), add your
   site URL, and verify ownership (an HTML `<meta>` tag is easiest — add it to
   `index.html`'s `<head>`).
2. Submit `sitemap.xml` under **Indexing → Sitemaps**.
3. Optionally request indexing for the homepage.
4. Add your real GitHub / LinkedIn / X links in the admin panel — they become
   `rel="me"` links and strengthen the association with your name.

Search engines take days to weeks to index a new site. A custom domain, a few
inbound links, and consistent profiles all speed this up.

---

## 5. Everyday editing

Open `https://YOUR-SITE/admin.html` and sign in.

| Tab | What you can do |
| --- | --- |
| **Projects** | Add, edit, reorder, hide (unpublish) or delete project cards |
| **Page text** | Change your name, role, tagline, location, status, email, social links, and about text |
| **Messages** | Read contact-form messages, mark read, reply, delete |

Changes appear on the live site immediately (hard-refresh if needed).

**Images for projects:** in Supabase go to **Storage → site-images → Upload file**,
copy the public URL, and paste it into the project's **Image URL** field.

Skills chips are plain HTML in `index.html` — edit the `<ul class="tags">` lists there.

---

## 6. Custom domain (optional)

1. Buy a domain (e.g. `bibeksingh.com`).
2. In GitHub: **Settings → Pages → Custom domain**, enter the domain.
3. At your registrar, add the DNS records GitHub shows (usually an `A` record for
   the apex and a `CNAME` for `www`).
4. Tick **Enforce HTTPS** once the certificate is ready.

---

## Project structure

```
.
├── index.html              Public page
├── admin.html              Private editor (noindex)
├── favicon.svg
├── robots.txt
├── sitemap.xml
├── .nojekyll               Tells GitHub Pages to serve files as-is
├── assets/
│   ├── css/
│   │   ├── styles.css      Public site styles
│   │   └── admin.css       Admin panel styles
│   └── js/
│       ├── config.js       ← your keys & default text go here
│       ├── app.js          Public site logic
│       └── admin.js        Login + CRUD logic
└── supabase/
    └── schema.sql          Run once in Supabase
```

---

## Security notes

- Never put the **service_role** key in this project — only the **anon** key.
- Use a strong, unique password for your admin account (stored in Supabase Auth).
- Messages are capped at 4,000 characters and validated server-side; if spam becomes
  a problem, add a CAPTCHA (hCaptcha) or turn on Supabase rate limiting.
- `/admin.html` is marked `noindex`, but it is still publicly reachable — that is
  expected. Nothing loads until you sign in.
