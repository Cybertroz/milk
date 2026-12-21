# WordPress + Subdomain Setup Guide (`shop.limurudairy.co.ke`)

This keeps your WordPress website on your main domain (`https://www.limurudairy.co.ke`) while running the full Limuru Dairy storefront, M-Pesa STK Push, wholesale estimator, private cPanel, encrypted key vault, CSV exports, and audit log on a dedicated subdomain (`https://shop.limurudairy.co.ke`).

No PHP rewriting is needed—every feature keeps working as built.

---

## 1. Choose a Persistent Node.js Host

This app saves orders, site edits, audit logs, and encrypted integration keys inside its local `data/` directory. Choose a host with a **persistent disk/volume**:

- **Option A — Cloud Run / Railway / Render / DigitalOcean App Platform** with a mounted persistent disk at `./data`
- **Option B — Your own VPS (Ubuntu + Nginx + PM2 + Let's Encrypt SSL)**
- **Option C — cPanel Hosting with "Setup Node.js App" (Node 22+)**

> Avoid pure read-only/ephemeral serverless hosting for `data/` storage unless all persistence is moved to an external database.

---

## 2. Configure DNS & HTTPS

In your domain DNS manager (Cloudflare, Namecheap, Safaricom Domains, cPanel Zone Editor, etc.):

1. Add a **CNAME** (or **A** record for a VPS IP) for `shop`:
   - **Type:** `CNAME` (or `A`)
   - **Name / Host:** `shop`
   - **Target / Value:** Your Node host's target hostname (or VPS IPv4 address)
2. Enable **HTTPS / SSL** (AutoSSL / Let's Encrypt / Cloudflare Full Strict).
   - Required for Safaricom M-Pesa Daraja callbacks, WhatsApp webhooks, and secure login cookies.

---

## 3. Set Environment Variables

Copy `.env.example` to `.env` (or add them in your host's environment panel):

```env
NODE_ENV=production
APP_URL=https://shop.limurudairy.co.ke

# Generate two long random strings (32+ chars) and keep them safely backed up
SESSION_SECRET=replace-with-random-string
CREDENTIALS_ENCRYPTION_KEY=replace-with-another-random-string

# Private cPanel / CMD protection
ADMIN_PASSCODE=your-strong-passcode
ADMIN_EMAILS=nduurapeter@gmail.com
# Optional: set a custom private URL slug (defaults to maziwa-cmd-9k4p)
CMD_ROUTE_SLUG=
```

> Keeping `CREDENTIALS_ENCRYPTION_KEY` constant ensures your encrypted M-Pesa, SMTP, WhatsApp, and SMS keys stored via cPanel stay readable across restarts and redeployments.

---

## 4. Build & Start Commands

Run on your Node.js 22+ host:

```bash
npm install
npm run build
NODE_ENV=production node server.ts
```

Health check endpoint for uptime monitors / load balancers:

```
GET https://shop.limurudairy.co.ke/api/health
```

The server automatically serves:
- Subdomain-aware `https://shop.limurudairy.co.ke/robots.txt` (never exposes your private cPanel route)
- Subdomain-aware `https://shop.limurudairy.co.ke/sitemap.xml`
- Absolute `og:image`, `twitter:image`, `og:url`, and `canonical` URLs on the live HTML response for sharp WhatsApp & Facebook link previews

---

## 5. Link It From Your WordPress Menu

In **WordPress Admin → Appearance → Menus**:

1. Click **Custom Links**.
2. Add your storefront link(s):
   - **Shop Online:** `https://shop.limurudairy.co.ke/shop`
   - **Home / Showcase:** `https://shop.limurudairy.co.ke/`
   - **Extension Services:** `https://shop.limurudairy.co.ke/farmer-services`
   - **About Co-op:** `https://shop.limurudairy.co.ke/about`
   - **Gallery:** `https://shop.limurudairy.co.ke/gallery`
   - **Media Centre:** `https://shop.limurudairy.co.ke/media`
3. Do **not** add your private cPanel route to any public WordPress menu. Bookmark it privately instead.
4. Click **Save Menu**.

---

## 6. Configure M-Pesa & Notifications in Private cPanel

1. Open your private cPanel URL on the new subdomain:
   `https://shop.limurudairy.co.ke/<your-cmd-slug>`
2. Sign in with your admin passcode.
3. Open **M-Pesa & Keys**.
4. Enter your Safaricom Daraja credentials in **Sandbox** mode first:
   - Your callback URL automatically resolves to `https://shop.limurudairy.co.ke/api/mpesa/callback`
   - Click **Test M-Pesa Connection** to verify Daraja OAuth.
5. Add your SMTP Email, WhatsApp Cloud API, and SMS keys if using live alerts.
6. Switch M-Pesa mode to **Production** when ready to accept live Buy Goods Till / Paybill payments.

---

## 7. Quick Verification Checklist

- [ ] `https://shop.limurudairy.co.ke/api/health` returns `{"ok":true,"service":"limuru-dairy-api"}`
- [ ] `https://shop.limurudairy.co.ke/robots.txt` and `/sitemap.xml` show `https://shop.limurudairy.co.ke`
- [ ] Sharing `https://shop.limurudairy.co.ke/shop` on WhatsApp shows the Limuru Dairy preview card
- [ ] WordPress top navigation links cleanly to the subdomain over HTTPS
- [ ] Backup `./data` (orders, catalog edits, encrypted vault, audit log) regularly alongside Google Drive/CSV exports
