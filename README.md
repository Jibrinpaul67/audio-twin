# Audio Twin

Find the real person behind your Wrapped "audio twin" card. Users enter what their card said (their twin's location, Spotify age, username, a song from the twin's library, and the song they both played) plus their own details. The API cross-checks everyone in both directions and shows each person their most likely twin.

Every user also gets a **shareable link** (`yoursite.com/t/k3m9x2qa`). It shows their twin card with a Wrapped-style preview image in WhatsApp, X, iMessage and similar apps. Anyone who opens it can tap **"That's me"**, and their form is pre-filled with the sharer's details.

```
apps/api   NestJS REST API + PostgreSQL (schema in apps/api/sql/schema.sql, applied on boot)
apps/web   Next.js 15 (App Router): home page, /t/[code] share pages, dynamic OG images
```

## Run it locally

**With Docker (easiest):**
```bash
docker compose up --build
# open http://localhost:3000
```

**Without Docker** (needs Node 20+ and a Postgres database):
```bash
npm install
cp apps/api/.env.example apps/api/.env      # set DATABASE_URL
cp apps/web/.env.example apps/web/.env.local
npm run dev:api    # http://localhost:4000
npm run dev:web    # http://localhost:3000
```

## Get a public, shareable link

### Option A: Render (everything in one place)
1. Push this folder to a GitHub repo.
2. In Render: **New → Blueprint**, then pick the repo. `render.yaml` creates the database, the API and the website.
3. When it finishes, Render gives you two URLs (for example `audiotwin-web.onrender.com` and `audiotwin-api.onrender.com`). Set:
   - API → `WEB_ORIGIN` = the web URL
   - Web → `NEXT_PUBLIC_API_URL` = the API URL, and `NEXT_PUBLIC_SITE_URL` = the web URL
4. Redeploy both. Your site is now live at the web URL; share that link.

### Option B: Vercel (web) + Railway or Render (API + Postgres)
- **API:** deploy `apps/api` with a Postgres add-on. Set `DATABASE_URL`, `WEB_ORIGIN`, and `DATABASE_SSL=true` if your provider requires SSL.
- **Web:** import the repo into Vercel with **Root Directory = `apps/web`**. Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SITE_URL`.

**Custom domain** (for example `audiotwin.app`): add it on the web host, then update `NEXT_PUBLIC_SITE_URL` and add it to the API's `WEB_ORIGIN`. Share links and preview images pick it up automatically.

## API

| Method | Path | Auth | What it does |
|---|---|---|---|
| POST | `/session` | — | Creates an anonymous session and returns a token (5 per minute per IP) |
| GET | `/entries/me` | Bearer | Returns your entry, including its `share_code` |
| PUT | `/entries/me` | Bearer | Creates or updates your entry (validated; the share code stays the same) |
| DELETE | `/entries/me` | Bearer | Deletes your entry; your share link stops working |
| GET | `/matches` | Bearer | Your ranked twins with score, reasons, and whether the match is mutual |
| GET | `/share/:code` | — | The public card behind a share link (never includes contact) |
| GET | `/feed` · `/stats` | — | Live ticker and counter (cached) |
| GET | `/health` | — | Health check |

There are no passwords. The browser keeps a random token, and the server stores only its SHA-256 hash.

## Why it scales
- **Stateless API.** Run as many NestJS instances as you like behind a load balancer. Schema setup uses a Postgres advisory lock, so instances booting together don't collide.
- **Indexed matching.** Usernames, cities, songs and ages are normalised into generated key columns with B-tree indexes. `find_twins()` collects candidates from five capped index probes before scoring, so the cost per search stays flat from hundreds of users to millions.
- **Cheap public reads.** Share pages use Next.js ISR (rendered once a minute per link) and send `Cache-Control` headers, so a CDN can absorb viral traffic. The feed and counter are cached in memory, and the counter switches to Postgres's row estimate past 20,000 rows.
- **Guard rails.** There are per-IP rate limits (`@nestjs/throttler`), strict DTO validation with unknown fields rejected, length checks in the database, a 5 s statement timeout, Helmet headers and a CORS allow-list.
- **When you outgrow one box:** add a read replica for `/matches` and `/share`, put PgBouncer in front of Postgres, and move throttler storage to Redis so limits are shared across instances.

## How the matching works
| Clue | Points |
|---|---|
| They're the username your card showed | 45 |
| Their card showed *your* username | 35 |
| Same "song you both played" | 20 (+5 if the artist matches too) |
| Their library song = the one your card showed (and vice versa) | 8 each |
| They're in the city your card named (and vice versa) | 6 each |
| Their Spotify age = your twin's (and vice versa) | 6 each |

The total is capped at 100%. **Confirmed both ways** means each person named the other, and that's the only time contact details are revealed.

To start a new year, change `WRAPPED_YEAR` and `NEXT_PUBLIC_WRAPPED_YEAR`. Entries are stored per year.

---
Audio Twin is an independent fan project and isn't affiliated with Spotify. Keep the footer notice, and don't use Spotify's logo or wordmark.
