# Tidal Calendar - Boat Scrubbing Planner

A UK tidal prediction app with monthly calendar view and boat scrubbing day planner.

## Features

- **Monthly Calendar View** - Navigate through months with tide times for each day
- **Scrubbing Day Planner** - Identifies optimal days for boat scrubbing based on morning high water times
- **Harmonic Predictions** - Uses M2/S2 tidal constituents to predict beyond the 7-day API limit
- **Configurable Time Window** - Set your preferred high water window (default 06:30-09:00)

## Deploy to Railway

### Option 1: One-Click Deploy

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template)

### Option 2: Manual Deploy

1. **Push to GitHub**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/YOUR_USERNAME/tidal-calendar.git
   git push -u origin main
   ```

2. **Connect to Railway**
   - Go to [railway.app](https://railway.app)
   - Click "New Project" → "Deploy from GitHub repo"
   - Select your repository
   - Railway will auto-detect the Vite project and deploy

3. **Get your URL**
   - Go to Settings → Domains
   - Generate a Railway domain or add your custom domain
   - Your app will be at `https://your-app.up.railway.app`

### Option 3: Railway CLI

```bash
npm install -g @railway/cli
railway login
railway init
railway up
```

## Embed in Wix

Once deployed, embed in your Wix site:

1. In Wix Editor: **Add (+)** → **Embed Code** → **Embed HTML**
2. Paste this code:
   ```html
   <iframe 
     src="https://your-app.up.railway.app/?embed=1&station=0240&view=scrubbing" 
     width="100%" 
     height="900" 
     frameborder="0"
     style="border-radius: 12px; border: none;">
   </iframe>
   ```
3. The widget automatically posts its height via `postMessage` with `{ type: 'tidal-calendar:resize', height }`. You can listen for it in Wix to adjust the iframe height dynamically, or start with 900px as a safe default.

### Embeddable widget options

Add query parameters to customise the widget:

| Parameter | Example | Purpose |
|-----------|---------|---------|
| `embed` or `widget` | `1` | Enables the compact embed UI |
| `station` | `0240` | Station ID (or name) to load automatically |
| `view` | `scrubbing` | `monthly` (tide times) or `scrubbing` (suitability list) |
| `theme` | `dark` | `light` (default) or `dark` |
| `accent` | `%230ea5e9` | Hex colour for highlights (URL-encoded `#`) |
| `compact` | `1` | Trims padding for tighter embeds |

Example:

```html
<iframe
  src="https://your-app.up.railway.app/?embed=1&station=0452&view=monthly&accent=%2322c55e&compact=1"
  width="100%"
  height="760"
  frameborder="0"
  style="border: none; border-radius: 12px;">
</iframe>
```

## Configuration

### Transactional Email (Resend)

Set these environment variables (Railway-friendly, no SMTP):

| Variable | Required | Description |
| --- | --- | --- |
| `RESEND_API_KEY` | ✅ | Resend API key for sending transactional emails. |
| `EMAIL_FROM` | ➖ | From address (default: `BoatScrubCalendar <hello@boatscrubcalendar.com>`). Keep the same address as `CONTACT_EMAIL` in `src/seo/content.js`; every email also carries it as reply-to, so hello@boatscrubcalendar.com is the only address customers see. |
| `PUBLIC_APP_URL` | ✅ | Base URL for building reset links (e.g. `https://myapp.com`). |
| `RESEND_USE_TEMPLATES` | ➖ | Set to `true` to use Resend templates. |
| `RESEND_WELCOME_TEMPLATE_ID` | ➖ | Template id for welcome email (required if templates enabled). |
| `RESEND_RESET_TEMPLATE_ID` | ➖ | Template id for password reset email (required if templates enabled). |

Template switching:

- Inline HTML emails are sent by default.
- Set `RESEND_USE_TEMPLATES=true` to send using template ids + variables.

### Local development

```bash
npm install
npm run dev
```

For local testing without a database, you can temporarily set `USE_IN_MEMORY_RESET_STORE=true` (reset tokens will not persist).

### Railway configuration

1. Add the environment variables above in Railway → Service → Variables.
2. Ensure the Railway Postgres plugin is attached and `DATABASE_URL` is injected.

### Adding Stations

Edit `src/App.jsx` and modify the `DEMO_STATIONS` array:

```javascript
const DEMO_STATIONS = [
  { 
    id: '0001', 
    name: 'Aberdeen', 
    country: 'Scotland',
    mhws: 4.3,  // Mean High Water Springs
    mhwn: 3.4,  // Mean High Water Neaps
    mlwn: 1.3,  // Mean Low Water Neaps
    mlws: 0.5   // Mean Low Water Springs
  },
  // Add more stations...
];
```

### Connecting to Live API

To use real Admiralty API data for the first 7 days:

1. Get an API key from [Admiralty Developer Portal](https://admiraltyapi.portal.azure-api.net)
2. Subscribe to "UK Tidal API - Discovery" (free tier)
3. Add your key in the app interface

## URL structure, SEO and AI discoverability

Every public page is served by the Node server as a complete HTML document with
route-specific metadata, JSON-LD structured data and pre-rendered content, so
search engines and AI crawlers that do not execute JavaScript still see real
text and links. The React app then mounts over the pre-rendered markup.

| URL | Page | Indexed |
| --- | --- | --- |
| `/` | Calendar and scrubbing planner (home) | ✅ |
| `/tides` | A–Z index of every UK tide station, grouped by country | ✅ |
| `/tides/<name>-<id>` | Station page, e.g. `/tides/southampton-0240`: next 7 days of tides, scrubbing mornings, geo structured data | ✅ |
| `/blog`, `/blog/<slug>` | Blog index and articles (`BlogPosting` structured data) | ✅ |
| `/about` | Plans and pricing | ✅ |
| `/vs/<competitor>` | Comparison pages (static, FAQ structured data) | ✅ |
| `/clubs` | Club tier: tide-aligned scrub-window booking for sailing clubs (static, `Service` + FAQ structured data) | ✅ |
| `/scrubbing-grids-uk` | Category page: scrubbing grids and drying out in the UK, linking the Solent and East Coast stations found in the live catalogue (`Article` + FAQ structured data) | ✅ |
| `/author/<slug>` | Author page for the site's own articles (`ProfilePage` + `Person`); 404 until `OPERATOR.name` is set | ✅ |
| `/account`, `/club`, `/admin` | Private dashboards | ❌ noindex |
| `/sitemap.xml` | Generated from the live station catalogue and blog posts. `<lastmod>` is the real change date (`CONTENT_LAST_UPDATED` for site copy, the article's edit date for posts, none for station pages), never the build date | – |
| `/llms.txt` | Generated summary for AI crawlers, with station and article links (not listed in the sitemap: it is a text file, not a page) | – |
| `/api/stations.json` | Cached, normalised station catalogue (no auth, no database required) | – |

Non-canonical URLs redirect (301) to the canonical form: trailing slashes are
stripped, `/index.html` → `/`, and mis-cased or mis-spelt station and blog
slugs redirect to the correct slug. Unknown paths return a `noindex` 404 page.

The routing table is shared between server and client in `src/seo/routes.js`;
the server renderer lives in `src/seo/render.js`. Pricing copy, the product
screenshot, testimonials, the operator block and the `/vs/` comparison pages
are all driven from `src/seo/content.js`, so a copy change is made once for
both the pre-rendered pages and the React app.

Positioning, the price strip (`PLANS`) and the clubs page copy (`CLUBS_PAGE`) also live in
`src/seo/content.js`: the home page leads with the scrubbing job ("Find the mornings you can scrub
off"), prints Free / £5 a year / clubs with a checkout path, and links to `/clubs`.

Rules the renderer enforces (from the HeyCatch SEO audit):

- **Titles** render at 30-60 characters. `pageTitle()` tries candidates in order and appends
  ` | BoatScrubCalendar` only where it fits; over-long titles are logged, never cut.
- **Organization** JSON-LD (`@id` `https://boatscrubcalendar.com/#organization`) is on every page and
  is the `publisher` everywhere. Add the company's profiles to `ORGANIZATION.sameAs` in `content.js`.
- **Proof slots** in `content.js` render nothing until filled, so nothing is invented: `TESTIMONIALS`
  (named-owner quotes, shown between pricing and the club pitch on `/` and under the Subscribers
  tier on `/about`), `USER_PROOF` (an owner count under the price strip), `CLUB_PROOF` (named clubs)
  and `OPERATOR.sameAs` (profile links in "Who runs this").
- **Rendered pages** are cached for a minute and then served stale while a fresh render runs in the
  background; the landing pages are rendered once at start-up and `/` is re-rendered every 45 s, so
  no visitor waits on a cold render of the home page.
- **Author**: fill in `OPERATOR` (`name`, `slug`, `role`, `story`, `experience`, `sameAs`, `photoUrl`)
  and the site's own articles get a byline linking to `/author/<slug>`, a `Person` author node with
  `url` and `sameAs`, and an author page listing their pieces. HeyCatch articles keep their own byline.
- **Images** in articles get `width`/`height` (probed once from the file header and cached, see
  `src/seo/imageMeta.js`), `loading="lazy"`, and a WebP `<picture>` source for CDNs that convert on
  the fly (Unsplash `fm=webp`). The article API returns `coverImageWidth/Height/Webp` for the client.
- **Copy** keeps sentences at 10-25 words and ends blocks with punctuation; `tests/seo.test.js`
  checks the average on every page type. Bump `CONTENT_LAST_UPDATED` when you change page copy.
- **Headers**: `server.js` sends `Strict-Transport-Security` (on https responses), redirects
  forwarded http to https in production, and sets `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy` and a `Content-Security-Policy-Report-Only`. Watch the browser console for CSP
  reports for a week, then move the policy to the enforcing `Content-Security-Policy` header.

Run the tests with:

```bash
npm test
```

## Analytics (HeyCatch)

HeyCatch is installed per [heycatch.ai/agents.md](https://heycatch.ai/agents.md):

- `src/analytics/app.js` calls `analytics.init` at module scope and is the first import in
  `src/main.jsx`; `src/analytics/static.js` does the same (with `requestBatching: false`) for the
  server-rendered `/vs/` pages, which load `/assets/analytics.js` instead of the app bundle.
- The project key lives in `src/analytics/config.js` (it is publishable). The init is tagged
  `site: 'landing'` and gated behind the cookie banner's Analytics category
  (`optOutCapturingByDefault: true`; `public/index.html` calls `optInCapturing()` on accept).
- `server.js` initialises the server entry and sends the business events the backend knows about:
  `signup_completed`, `subscription_started`, `pdf_tide_booklet_purchased`, `club_scrub_window_booked`.
  The browser sets identity after sign-in and resets it on sign-out.
- Single-character paths (`/a`–`/z`, `/0`–`/9`) are HeyCatch channel links: platform letters
  (`f` Facebook, `x` X, `l` LinkedIn, …) 302 to `/?utm_source=<platform>&utm_campaign=heycatch&utm_content=<char>`,
  every other character to `/?utm_campaign=heycatch&utm_content=<char>`.
- The SDK requires Node 22 (`.nvmrc`, `engines`).

## Headings, titles and the editorial note

Every page has exactly one `<h1>`, and it is the page's subject, not the brand: the brand in the header
is a `<p class="pr-brand">`. Each `<title>` carries the main phrase of that h1 (SEO audit finding
c_title_h1_match), and the React app mirrors the same h1 per view so the page reads the same before
and after hydration. The cookie banner's heading is an `<h2>` for the same reason.

Every article ends with "How this article was made" (`EDITORIAL_PROCESS` in `src/seo/content.js`): the
AI-assisted drafting is disclosed and the reviewer named. Until `OPERATOR.name` is set it names the
role ("the BoatScrubCalendar editor"), not a person.

`varyRepeatedPhrases()` in `src/blog/overrides.js` gives each article its own wording for the handful
of phrases the article generator repeats across the corpus (the 06:30 to 09:00 window and friends),
chosen from the slug so a given article always reads the same way.

## Article structure varies across the corpus

The article generator gave every piece the same shape: "Key takeaways" list, table of contents,
seven to nine question-shaped h2s, "FAQ" last (SEO audit finding a_ai_slop). `src/blog/variety.js`
decides each article's shape from its slug at read time: whether the takeaways stay at the top, close
the piece as "In short" or are dropped (the standfirst already answers); whether the questions section
sits at the end, after the second section, or is folded into bold-lead paragraphs; whether question
headings are rewritten as statements (only where a rule makes grammatical sense); and whether the table
of contents is a headed list, one inline line, or absent. A given article always renders the same way.
Pieces without the template blocks (the site's own hand-edited articles) are left untouched. Nothing
the author wrote is removed except the takeaways list, which repeats the standfirst.

## Club tier pricing

The club price is a published sum, not a quote behind a mailbox: `CLUB_PRICING` and `clubQuote()` in
`src/seo/content.js` hold the inputs (per-boat rate at half the individual subscription, a floor, a cap
at a third of the volunteer hours saved) and the worked examples. The clubs page, the plans card, the
comparison table's club column and the Service schema's price range all read from them, so a change
to the rate, floor or hour value is one edit.

## Blog (HeyCatch)

Articles are written by HeyCatch and read live from its API. The HeyCatch project that held the
first 23 articles was deleted on 2026-12-30; their last API copies live in
`content/heycatch-articles-backup/<slug>.json` and `src/blog/archive.js` serves them through the
same pipeline as a live article (a live article with the same slug wins, so re-importing them into
HeyCatch needs no code change). Articles are read live from the API, following
[heycatch.ai/blog-agents.md](https://heycatch.ai/blog-agents.md):

- Set `HEYCATCH_API_KEY` (the publishable `hck_lv_…` blog key) in the environment. It is sent as
  the `key` query parameter only; without it the blog shows local posts only and logs a warning.
- `src/blog/heycatch.js` lists every article (following `total` across pages), fetches one article
  by slug, sanitises `content_html` with `sanitize-html` (keeping `h2` ids), inserts a table of
  contents after the Key takeaways list, and caches for 120 s with last-good fallback. Errors never
  throw; 404 renders the site's 404 page; 429 is retried once after `Retry-After`.
- `/blog` lists title, date and read time only; `/blog/<slug>` renders the title as the page's only
  `<h1>`, `meta_description` in meta tags only, an absolute canonical, the article's own JSON-LD,
  and `lang`/`dir` when the language differs. Both are server-rendered; the React page fetches
  article content from `/api/blog-posts/by-slug/<slug>`.
- Posts created earlier through the admin editor stay available and are merged into the same index.
  New articles should come from HeyCatch; nothing from the API is copied into the database.
- Wording fixes that cannot yet be made at source live in `src/blog/overrides.js`, keyed by slug and
  applied at read time to HeyCatch articles (before sanitising) and to the site's own database posts
  (the stored article is untouched). A rule is `[find, replace]`, or `{ when, replaceWith }` to
  re-issue a whole article from `src/blog/articles/` while the stored body still contains the `when`
  marker. Remove a slug's rules once the article is corrected at source.
- Every article opens with a direct answer of 40-60 words (SEO audit finding `g_answer_first`),
  kept in `src/blog/answers.js` keyed by slug and added at read time as the first paragraph
  (`<p class="standfirst">`) ahead of HeyCatch's "Key takeaways" and any introduction. The
  standfirst is only added while the stored body does not already contain it, so an article later
  edited at source to open with the same text needs no change here. Add an entry for each new
  article; a slug without one renders as stored and logs a warning once. Article pages omit the
  header kicker and tagline so the title and the answer are the first text on the page.
- Every article carries a byline (`By <a rel="author">…</a>`) and an `author` node inside its
  Article JSON-LD (SEO audit finding `a_byline`). The author is the named operator once
  `OPERATOR.name` is set in `src/seo/content.js` (byline links to `/author/<slug>`); until then it
  is the organisation itself, with its own author page at `/author/boatscrubcalendar`, which
  redirects to the person's page once one is named. `siteAuthor()` in `content.js` is the single
  source for both the server-rendered pages and the app.
- The sitemap lists every article with `<lastmod>` from `updated`. The Blog nav link hides while the
  list is empty (`/api/blog-posts/status`), though `/blog` stays reachable.

## Model Context Protocol (MCP)

This repo includes a standalone MCP server that proxies the existing HTTP API so other agents can use Tidal Calendar tools without modifying the main app.

### Run the MCP server

1. Start the web server (so the MCP server can reach it):
   ```bash
   npm run dev
   ```
2. In a separate terminal, run:
   ```bash
   npm run mcp
   ```

### MCP environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `TIDAL_API_BASE_URL` | ➖ | Base URL for the Tidal Calendar API (default: `http://localhost:3000`). |
| `TIDAL_SESSION_COOKIE` | ➖ | Pre-authenticated `tc_session` cookie value (e.g. `tc_session=...`). |
| `TIDAL_EMAIL` | ➖ | Email used to log in when no session cookie is provided. |
| `TIDAL_PASSWORD` | ➖ | Password used to log in when no session cookie is provided. |

Authenticated MCP tools (profile updates, bookings, PDF generation) require either `TIDAL_SESSION_COOKIE` or `TIDAL_EMAIL`/`TIDAL_PASSWORD`.

## Tech Stack

- React 18
- Vite 5
- Harmonic tidal prediction algorithms
- UK Admiralty Tidal API (optional)

## Tidal Prediction Algorithm

Beyond the 7-day API limit, the app uses simplified harmonic analysis:

- **M2 Constituent**: 12.42-hour lunar semi-diurnal cycle
- **Lunar Phase**: 29.53-day synodic month
- **Spring/Neap Factor**: Varies tidal range based on moon phase
- **2-Day Lag**: Accounts for delay between moon phase and maximum effect

## Licence

Data model based on UK Hydrographic Office tidal predictions.
Crown Copyright applies to tidal data.
