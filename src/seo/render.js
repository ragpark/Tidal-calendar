// Server-side SEO renderer (Node only).
//
// Produces, for every public URL, a fully formed HTML document: route-specific
// <title>/meta/canonical/Open Graph tags, JSON-LD structured data and a
// pre-rendered, crawlable body inside #root. The React bundle then mounts over
// the pre-rendered markup, so users get the interactive app while search
// engines and AI crawlers (many of which do not execute JavaScript) see real
// content and real links.

import { SEED_STATIONS, normalizeStationList } from './stations.js';
import { SITE_NAME, SITE_ORIGIN, normalizePathname, parseRoute, pathForPage, slugify, stationPath } from './routes.js';
import { CLUBS_PAGE, CLUB_PITCH, CLUB_PRICING, CLUB_PROOF, clubQuote, COMPARISONS, CONTACT_EMAIL, CONTENT_LAST_UPDATED, EDITORIAL_PROCESS, editorialReviewer, HOME_FAQ, OPERATOR, ORG_AUTHOR_SLUG, siteAuthor, ORGANIZATION, PLANS, PLAN_COMPARISON, POSITIONING, PRICING, PRODUCT_SHOT, SCRUBBING_GRIDS_PAGE, TESTIMONIALS, USER_PROOF } from './content.js';
import { createImageProbe, decorateArticleImages } from './imageMeta.js';

const DEFAULT_DESCRIPTION = 'Find the best tide windows to scrub your boat. UK tide times for every Admiralty station, a monthly tide calendar and a boat scrubbing day planner built for UK boat owners.';
const SOCIAL_IMAGE = `${SITE_ORIGIN}/social-card.svg`;
const SCRUB_WINDOW = { startMinutes: 6 * 60 + 30, endMinutes: 9 * 60 };

export const escapeHtml = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

export const escapeXml = escapeHtml;

// The home title carries the h1's phrase (c_title_h1_match): 'Find the mornings you can scrub off.'
const HOME_TITLE = ['Find the Mornings You Can Scrub Off: UK Tide Calendar', 'Find the Mornings You Can Scrub Off'];
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

const truncate = (value = '', max = 160) => {
  const text = String(value).replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};

const londonDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' });
const londonTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
const londonDateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });

const ensureUtc = (value) => {
  if (typeof value !== 'string') return value;
  if (!value.includes('T')) return value;
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(value)) return value;
  return `${value}Z`;
};

const londonMinutes = (date) => {
  const [h, m] = londonTime.format(date).split(':').map(Number);
  return h * 60 + m;
};

/** Group Admiralty tidal events by London calendar day. */
export const groupEventsByDay = (events = []) => {
  const days = new Map();
  for (const event of events) {
    const date = new Date(ensureUtc(event.DateTime));
    if (Number.isNaN(date.getTime())) continue;
    const key = londonDateKey.format(date);
    if (!days.has(key)) days.set(key, { key, label: londonDate.format(date), events: [], scrubbable: false });
    const day = days.get(key);
    const isHigh = event.EventType === 'HighWater';
    const minutes = londonMinutes(date);
    const inWindow = isHigh && minutes >= SCRUB_WINDOW.startMinutes && minutes <= SCRUB_WINDOW.endMinutes;
    if (inWindow) day.scrubbable = true;
    day.events.push({ type: isHigh ? 'HW' : 'LW', time: londonTime.format(date), height: Number(event.Height), inWindow });
  }
  return [...days.values()];
};

// ---------------------------------------------------------------------------
// Caching data layer
// ---------------------------------------------------------------------------

const createTtlCache = () => {
  const store = new Map();
  return {
    get(key) {
      const hit = store.get(key);
      if (!hit) return undefined;
      if (hit.expires < Date.now()) { store.delete(key); return undefined; }
      return hit.value;
    },
    set(key, value, ttlMs) { store.set(key, { value, expires: Date.now() + ttlMs }); return value; },
  };
};

/**
 * @param {object} deps
 * @param {() => Promise<any>} deps.fetchStations   resolves to Admiralty station list (GeoJSON or array)
 * @param {(stationId: string) => Promise<any[]>} deps.fetchTidalEvents  resolves to 7-day tidal events
 * @param {() => Promise<any[]>} deps.fetchBlogPosts  resolves to blog posts [{slug,title,excerpt,contentHtml,publishedAt,updatedAt,coverImageUrl}]
 * @param {string} deps.template  index.html template containing <!--SEO_HEAD--> and <!--SEO_BODY--> markers
 */
export const createSeoRenderer = ({ fetchStations, fetchTidalEvents, fetchBlogPosts, fetchBlogPost = null, template, logger = console, imageProbe = null, imageRoot = null }) => {
  const cache = createTtlCache();
  const probe = imageProbe || createImageProbe({ localRoot: imageRoot, logger });

  // Titles render at 30-60 characters, with the " | BoatScrubCalendar" suffix where it fits. Candidates
  // are tried in order: the first that fits with the suffix wins, then the first that fits on its own.
  // Nothing is cut silently: an over-long title is logged so it can be shortened at source.
  const TITLE_SUFFIX = ` | ${SITE_NAME}`;
  const pageTitle = (candidates, { source = '' } = {}) => {
    const list = (Array.isArray(candidates) ? candidates : [candidates]).map((c) => String(c || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    for (const own of list) {
      const full = `${own}${TITLE_SUFFIX}`;
      if (full.length >= 30 && full.length <= 60) return full;
    }
    for (const own of list) if (own.length >= 30 && own.length <= 60) return own;
    const first = list[0] || SITE_NAME;
    if (first.length < 30) return `${first}${TITLE_SUFFIX}`;
    logger.warn(`SEO: title is ${first.length} characters, over the 60-character limit${source ? ` (${source})` : ''}: "${first}"`);
    return first;
  };
  const STATIONS_TTL = 24 * 60 * 60 * 1000;
  const EVENTS_TTL = 6 * 60 * 60 * 1000;
  const BLOG_TTL = 5 * 60 * 1000;
  let stationsInflight = null;

  const getStations = async () => {
    const cached = cache.get('stations');
    if (cached) return cached;
    if (!stationsInflight) {
      stationsInflight = (async () => {
        try {
          const list = normalizeStationList(await fetchStations());
          if (list.length === 0) throw new Error('empty station list');
          return cache.set('stations', list, STATIONS_TTL);
        } catch (err) {
          logger.warn('SEO: station catalogue unavailable, using bundled seed list:', err.message);
          return cache.set('stations', normalizeStationList(SEED_STATIONS), 5 * 60 * 1000);
        } finally {
          stationsInflight = null;
        }
      })();
    }
    return stationsInflight;
  };

  const getStation = async (stationId) => {
    if (!stationId) return null;
    const stations = await getStations();
    const wanted = String(stationId).toUpperCase();
    return stations.find((s) => String(s.id).toUpperCase() === wanted) || null;
  };

  const getEvents = async (stationId) => {
    const key = `events:${stationId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    try {
      const events = await fetchTidalEvents(stationId);
      return cache.set(key, Array.isArray(events) ? events : [], EVENTS_TTL);
    } catch (err) {
      logger.warn(`SEO: tidal events unavailable for ${stationId}:`, err.message);
      return cache.set(key, [], 15 * 60 * 1000);
    }
  };

  const getBlogPosts = async () => {
    const cached = cache.get('blog');
    if (cached) return cached;
    try {
      const posts = await fetchBlogPosts();
      return cache.set('blog', Array.isArray(posts) ? posts : [], BLOG_TTL);
    } catch (err) {
      logger.warn('SEO: blog posts unavailable:', err.message);
      return cache.set('blog', [], 60 * 1000);
    }
  };

  /** One post with content: via fetchBlogPost when provided (HeyCatch articles carry content only per article). */
  const getBlogPost = async (slug) => {
    if (fetchBlogPost) {
      const key = `blogpost:${slug}`;
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      try {
        const post = await fetchBlogPost(slug);
        return cache.set(key, post || null, BLOG_TTL);
      } catch (err) {
        logger.warn(`SEO: blog post ${slug} unavailable:`, err.message);
        return null;
      }
    }
    const posts = await getBlogPosts();
    return posts.find((p) => p.slug === slug) || null;
  };

  // -------------------------------------------------------------------------
  // Shared chrome
  // -------------------------------------------------------------------------

  const NAV_LINKS = [
    ['/', 'Calendar'],
    ['/tides', 'Tide stations'],
    ['/blog', 'Blog'],
    ['/clubs', 'Clubs'],
    ['/about', 'Plans'],
    ['/account', 'Account'],
  ];

  const chrome = (inner, { active = '/', showBlogLink = true, positioning = true } = {}) => `
<div class="prerender">
  <header class="pr-header">
    ${positioning ? `<p class="pr-kicker">${escapeHtml(POSITIONING.kicker)}</p>` : ''}
    <p class="pr-brand"><a href="/">Scrubbing off Calendar</a></p>
    ${positioning ? `<p class="pr-tagline">${escapeHtml(POSITIONING.tagline)}</p>` : ''}
    <nav class="pr-nav" aria-label="Primary">
      ${NAV_LINKS.filter(([href]) => showBlogLink || href !== '/blog').map(([href, label]) => `<a href="${href}"${href === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
    </nav>
  </header>
  <main class="pr-main">${inner}</main>
  <footer class="pr-footer">
    <p>Tide data from the <a href="https://admiraltyapi.portal.azure-api.net" rel="noopener noreferrer">UK Hydrographic Office</a>. Extended predictions use harmonic algorithms (M2/S2 constituents).</p>
    <p><a href="/tides">All UK tide stations</a> · <a href="/blog">Blog</a> · <a href="/clubs">For sailing clubs</a> · <a href="${SCRUBBING_GRIDS_PAGE.path}">Scrubbing grids in the UK</a> · <a href="/about">Plans and pricing</a> · <a href="/about#who-runs-this">Who runs this</a> · <a href="/datasets/">Open datasets</a> · <a href="/llms.txt">llms.txt</a></p>
    <p>Compare: <a href="/vs/easytide">BoatScrubCalendar vs EasyTide</a> · <a href="/vs/neaps">BoatScrubCalendar vs Neaps</a></p>
    <p>© Crown Copyright. Times shown in UK local time. Heights in metres above Chart Datum. Predictions beyond 7 days are estimates. They are not a substitute for official navigational publications.</p>
  </footer>
</div>`;

  const breadcrumbs = (items) => jsonLd({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_ORIGIN}${url}` })),
  });

  // The business behind the site. One node, one spelling of the name, referenced by @id from every
  // publisher field and emitted on every page so the brand here and the brand elsewhere are one entity.
  const ORG_ID = `${SITE_ORIGIN}/#organization`;
  const organization = {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
    logo: { '@type': 'ImageObject', url: SOCIAL_IMAGE },
    email: CONTACT_EMAIL,
    ...(ORGANIZATION.sameAs.length ? { sameAs: ORGANIZATION.sameAs } : {}),
  };
  const organizationLd = () => jsonLd({ '@context': 'https://schema.org', ...organization });

  // The author of the site's own articles: a Person with a page on this site and profile links, so a
  // byline attaches to someone a machine can look up. Nothing renders until OPERATOR.name is set.
  // Every article carries a byline and an author node (a_byline). The named operator when set,
  // otherwise the organisation itself under /author/boatscrubcalendar.
  const siteAuthorId = siteAuthor();
  const authorSlug = siteAuthorId.slug;
  const authorPath = siteAuthorId.path;
  const person = OPERATOR.name ? {
    '@type': 'Person',
    '@id': `${SITE_ORIGIN}${authorPath}#person`,
    name: OPERATOR.name,
    url: `${SITE_ORIGIN}${authorPath}`,
    ...(OPERATOR.role ? { jobTitle: OPERATOR.role } : {}),
    ...(OPERATOR.story ? { description: OPERATOR.story } : {}),
    ...(OPERATOR.photoUrl ? { image: OPERATOR.photoUrl } : {}),
    ...(OPERATOR.email ? { email: OPERATOR.email } : {}),
    worksFor: { '@id': ORG_ID },
    ...(OPERATOR.sameAs.length ? { sameAs: OPERATOR.sameAs } : {}),
  } : null;
  const author = person || { '@type': 'Organization', '@id': ORG_ID, name: SITE_NAME, url: `${SITE_ORIGIN}${authorPath}` };
  // Disclosed on every article (a_author_diversity): how the piece was made and who reviewed it.
  const editorialSection = () => `<section class="pr-editorial"><h2>${escapeHtml(EDITORIAL_PROCESS.heading)}</h2><p>${escapeHtml(EDITORIAL_PROCESS.text(editorialReviewer()))} Corrections: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p></section>`;
  const bylineHtml = () => `<span class="byline">By <a href="${authorPath}" rel="author">${escapeHtml(author.name)}</a></span>`;

  // -------------------------------------------------------------------------
  // Shared content blocks
  // -------------------------------------------------------------------------

  const productFigure = ({ caption = 'The monthly calendar for Southampton. Green markers are the mornings with a high water in the 06:30-09:00 scrubbing window.', eager = false } = {}) => `
<figure class="pr-shot">
  <picture>
    <source type="image/webp" srcset="${PRODUCT_SHOT.webpSrcset}" sizes="${PRODUCT_SHOT.sizes}">
    <img src="${PRODUCT_SHOT.src}" srcset="${PRODUCT_SHOT.srcset}" sizes="${PRODUCT_SHOT.sizes}" width="${PRODUCT_SHOT.width}" height="${PRODUCT_SHOT.height}" alt="${escapeHtml(PRODUCT_SHOT.alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">
  </picture>
  <figcaption>${escapeHtml(caption)}</figcaption>
</figure>`;

  const testimonialsSection = () => {
    if (!TESTIMONIALS.length) return '';
    return `<section class="pr-quotes"><h2>What owners say</h2><ul>${TESTIMONIALS.map((t) => `<li><blockquote><p>“${escapeHtml(t.quote)}”</p><footer>${t.photoUrl ? `<img src="${escapeHtml(t.photoUrl)}" alt="${escapeHtml(t.name)}" width="40" height="40" loading="lazy">` : ''}<strong>${escapeHtml(t.name)}</strong>${t.boatOrClub ? `, ${escapeHtml(t.boatOrClub)}` : ''}</footer></blockquote></li>`).join('')}</ul></section>`;
  };

  // "linkedin.com/in/jane" reads as "LinkedIn"; anything else as its host.
  const profileLabel = (url) => {
    try {
      const host = new URL(url).hostname.replace(/^www\./, '');
      if (/linkedin\.com$/.test(host)) return 'LinkedIn';
      if (/^(x|twitter)\.com$/.test(host)) return 'X';
      if (/github\.com$/.test(host)) return 'GitHub';
      if (/youtube\.com$/.test(host)) return 'YouTube';
      return host;
    } catch { return url; }
  };

  // Owner count (D3.1). Nothing until USER_PROOF.count is set.
  const userProofLine = () => (USER_PROOF.count > 0 ? `<p class="pr-user-proof"><strong>${USER_PROOF.count.toLocaleString('en-GB')} ${escapeHtml(USER_PROOF.noun)}</strong> plan their scrub mornings here.</p>` : '');

  const whoRunsThis = () => `
<section class="pr-who" id="who-runs-this">
  <h2>Who runs this</h2>
  ${OPERATOR.photoUrl ? `<img src="${escapeHtml(OPERATOR.photoUrl)}" alt="${escapeHtml(OPERATOR.name || 'The person who runs BoatScrubCalendar')}" width="96" height="96" loading="lazy">` : ''}
  ${OPERATOR.name ? `<p><strong>${authorPath ? `<a href="${authorPath}" rel="author">${escapeHtml(OPERATOR.name)}</a>` : escapeHtml(OPERATOR.name)}</strong>${OPERATOR.role ? `, ${escapeHtml(OPERATOR.role)}` : ''}</p>` : ''}
  ${OPERATOR.story ? `<p>${escapeHtml(OPERATOR.story)}</p>` : ''}
  ${(OPERATOR.sameAs || []).length ? `<p class="pr-profiles">${OPERATOR.sameAs.map((url) => `<a href="${escapeHtml(url)}" rel="me noopener noreferrer">${escapeHtml(profileLabel(url))}</a>`).join(' · ')}</p>` : ''}
  <p>BoatScrubCalendar is an independent UK site, not part of the UK Hydrographic Office. Tide data is licensed from the Admiralty Tidal API and shown with Crown Copyright. Payments are handled by ${escapeHtml(PRICING.paymentProcessor)}; we never see your card details.</p>
  <p>Questions, data corrections or a club enquiry: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>. Emails are read by the person who builds and runs the site.</p>
</section>`;

  const clubProofLine = () => {
    const named = (CLUB_PROOF.clubs || []).filter((c) => c && c.name);
    if (named.length) {
      return `<p><strong>Clubs publishing their scrub windows here:</strong> ${named.map((c) => (c.url ? `<a href="${escapeHtml(c.url)}">${escapeHtml(c.name)}</a>` : escapeHtml(c.name))).join(', ')}.</p>`;
    }
    if (CLUB_PROOF.count > 0) {
      return `<p><strong>${CLUB_PROOF.count === 1 ? 'One club now publishes its' : `${CLUB_PROOF.count} clubs now publish their`} scrub windows here.</strong></p>`;
    }
    return '';
  };

  const subscriberOfferBlock = () => `
<section class="pr-price" id="subscribe" aria-label="Recommended plan">
  <p class="pr-plan-badge">${escapeHtml(PLANS.find((p) => p.featured)?.badge || 'Recommended')}</p>
  <h3>Subscribers - ${escapeHtml(PRICING.priceLabel)}</h3>
  <p class="pr-period">${escapeHtml(PRICING.periodLine)}</p>
  <ul>
    <li>Official Admiralty tide predictions for the whole year at your home port, not just the next 7 days.</li>
    <li>The scrubbing day finder across all 365 days, so you can book the grid months ahead.</li>
    <li>A downloadable PDF tide booklet for your home port.</li>
    <li>Priority support for club administrators.</li>
  </ul>
  <p><a class="pr-cta" href="/account#subscribe">Subscribe - ${escapeHtml(PRICING.priceLabel)}</a></p>
  <p class="pr-note">${escapeHtml(PRICING.guaranteeLine)} Payments by ${escapeHtml(PRICING.paymentProcessor)}; no card needed for the free tiers.</p>
  <p class="pr-anchor">${escapeHtml(PRICING.anchorLine)}</p>
</section>`;

  // Visible price with a checkout path: the category convention, and already true of the Offer schema.
  const plansStrip = ({ heading = 'What it costs' } = {}) => `
<section class="pr-plans" id="pricing" aria-labelledby="pricing-heading">
  <h2 id="pricing-heading">${escapeHtml(heading)}</h2>
  <ul>
    ${PLANS.map((plan) => `<li class="pr-plan${plan.featured ? ' pr-plan-featured' : ''}"${plan.featured ? ' aria-label="Recommended plan"' : ''}>
      ${plan.badge ? `<p class="pr-plan-badge">${escapeHtml(plan.badge)}</p>` : ''}
      <h3>${escapeHtml(plan.name)}</h3>
      <p class="pr-plan-price">${escapeHtml(plan.price)}</p>
      <p class="pr-plan-period">${escapeHtml(plan.period)}</p>
      <ul>${plan.points.map((pt) => `<li>${escapeHtml(pt)}.</li>`).join('')}</ul>
      <p><a class="${plan.featured ? 'pr-cta' : 'pr-cta pr-cta-quiet'}" href="${plan.ctaHref}">${escapeHtml(plan.ctaLabel)}</a></p>
    </li>`).join('')}
  </ul>
  <p class="pr-note">${escapeHtml(PRICING.guaranteeLine)} Payments by ${escapeHtml(PRICING.paymentProcessor)}.</p>
  ${userProofLine()}
  ${planComparisonTable()}
</section>`;

  // Guest, signed-in and subscriber side by side (D4.B). Clubs are set up by email and live on /clubs.
  const planComparisonTable = () => `
<div class="pr-scroll"><table class="pr-table pr-tiers">
  <caption>What each tier includes. The club price is worked out in the open: <a href="/clubs#club-pricing">how the club tier is priced</a>.</caption>
  <thead><tr><th scope="col"></th>${PLAN_COMPARISON.columns.map((c, i) => `<th scope="col"${i === 2 ? ' class="pr-tier-featured"' : ''}>${escapeHtml(c)}</th>`).join('')}</tr></thead>
  <tbody>${PLAN_COMPARISON.rows.map(([k, ...cells]) => `<tr><th scope="row">${escapeHtml(k)}</th>${cells.map((c, i) => `<td${i === 2 ? ' class="pr-tier-featured"' : ''}>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody>
</table></div>`;

  const clubsTeaser = () => `
<section class="pr-clubs-teaser" id="for-clubs">
  <h2>For sailing clubs: scrub windows booked against the real tide</h2>
  <p>${escapeHtml(CLUBS_PAGE.lead)}</p>
  ${clubProofLine()}
  <p><a class="pr-cta" href="/clubs">How the club tier works</a> <a class="pr-cta pr-cta-quiet" href="mailto:${CONTACT_EMAIL}?subject=Club%20enquiry">Email ${CONTACT_EMAIL}</a></p>
</section>`;

  // -------------------------------------------------------------------------
  // Page builders. Each returns { title, description, canonicalPath, ogType, jsonLd: [], body, status, noindex }
  // -------------------------------------------------------------------------

  const stationCard = (station) => `<li><a href="${stationPath(station)}">${escapeHtml(station.name)}</a> <small>${escapeHtml(station.country)}</small></li>`;

  const homePage = async () => {
    const stations = await getStations();
    const featured = stations.filter((s) => SEED_STATIONS.some((seed) => seed.id === s.id));
    const posts = (await getBlogPosts()).slice(0, 4);
    const body = chrome(`
      <section class="pr-hero">
        <h1>${escapeHtml(POSITIONING.headline)}</h1>
        <p class="pr-lede">${escapeHtml(POSITIONING.subhead)}</p>
        <p class="pr-not-for">${escapeHtml(POSITIONING.notFor)}</p>
        <p class="pr-hero-cta"><a class="pr-cta" href="/tides">Choose your tide station</a> <a class="pr-cta pr-cta-quiet" href="#pricing">Free, or ${escapeHtml(PRICING.priceLabel)}</a></p>
        <ul class="pr-proof">${POSITIONING.proofPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}<li>${escapeHtml(POSITIONING.openData.text)} - <a href="${POSITIONING.openData.href}">${escapeHtml(POSITIONING.openData.linkText)}</a>.</li></ul>
        ${productFigure({ eager: true })}
        <p class="pr-note">${escapeHtml(POSITIONING.differentiator)} <a href="/vs/easytide">Compare with EasyTide</a> · <a href="/vs/neaps">Compare with Neaps</a>.</p>
      </section>
      <section>
        <h2>How the scrubbing day planner works</h2>
        <ul>
          <li><strong>Monthly tide calendar.</strong> High and low water times and heights for every day of the month at your home port.</li>
          <li><strong>Scrubbing day finder.</strong> Days with a morning high water inside your preferred window are flagged. You can float on, dry out and scrub before the afternoon flood.</li>
          <li><strong>Official data plus harmonic predictions.</strong> The next 7 days use official UK Hydrographic Office tidal events. Later dates use M2/S2 harmonic estimates, with year-long Admiralty data for subscribers.</li>
          <li><strong>Club booking and reminders.</strong> Sailing clubs publish their scrub windows against the real tide and members book them online. Nobody has to ask by email and wait on the clubhouse diary. Members also get maintenance reminders by email.</li>
        </ul>
      </section>
      ${plansStrip()}
      ${testimonialsSection()}
      ${clubsTeaser()}
      <section>
        <h2>Popular tide stations</h2>
        <ul class="pr-grid">${featured.map(stationCard).join('')}</ul>
        <p><a href="/tides">Browse all ${stations.length} UK tide stations →</a></p>
      </section>
      ${posts.length ? `<section><h2>From the blog</h2><ul>${posts.map((p) => `<li><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a> – ${escapeHtml(truncate(p.excerpt, 140))}</li>`).join('')}</ul></section>` : ''}
      <section>
        <h2>Frequently asked questions</h2>
        <h3>What is the best tide for scrubbing a boat?</h3>
        <p>Most owners want a high water around 06:30 to 09:00. The boat goes on the grid or posts at the top of the tide and dries out through the morning ebb. It is scrubbed and antifouled before the flood returns in the afternoon. Spring tides give more time and a bigger drop.</p>
        <h3>Is the tide data official?</h3>
        <p>The first 7 days come directly from the UK Hydrographic Office Admiralty Tidal API. Beyond that the calendar shows harmonic estimates, clearly marked as approximate. Subscribers get official Admiralty predictions for the whole year.</p>
        <h3>Will this still be here next season?</h3>
        <p>The scrub-window data is published as <a href="/datasets/">open JSON and CSV datasets</a>, and the station API is public, so the calendar outlives the website. If the site ever closed, the datasets and the station list would still be there to download, and a year’s subscription is £${PRICING.subscriberPriceGbp}, so there is no large prepayment at risk.</p>
        <h3>Which ports are covered?</h3>
        <p>Every standard and secondary port in the Admiralty UK station list, from Aberdeen to Plymouth. See the <a href="/tides">full station index</a>. Owners on a grid or posts: read <a href="${SCRUBBING_GRIDS_PAGE.path}">scrubbing grids and drying out in the UK</a>.</p>
        <h3>What does it cost?</h3>
        <p>The 7-day official tide view, the monthly harmonic calendar and the scrubbing day finder are free, with no card and no sign-in. A subscription is ${escapeHtml(PRICING.priceLabel)}, billed once. It buys official Admiralty predictions across the whole year and a PDF tide booklet. Cancel any time. <a href="/about">Plans and pricing</a>.</p>
        <h3>How is this different from EasyTide or Neaps?</h3>
        <p>EasyTide is a 7-day tide lookup. Neaps is a per-port day planner billed monthly. BoatScrubCalendar is a scrubbing planner with a monthly calendar, flagged scrubbing mornings and club booking, on one yearly subscription. Read <a href="/vs/easytide">BoatScrubCalendar vs EasyTide</a> and <a href="/vs/neaps">BoatScrubCalendar vs Neaps</a>.</p>
      </section>`, { active: '/' }); // the product definition is the h1, not the brand

    return {
      title: pageTitle(HOME_TITLE),
      description: DEFAULT_DESCRIPTION,
      canonicalPath: '/',
      body,
      jsonLd: [
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: SITE_NAME,
          url: `${SITE_ORIGIN}/`,
          inLanguage: 'en-GB',
          publisher: organization,
          potentialAction: { '@type': 'SearchAction', target: `${SITE_ORIGIN}/tides?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
        }),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: SITE_NAME,
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Web',
          url: `${SITE_ORIGIN}/`,
          description: DEFAULT_DESCRIPTION,
          offers: [
            { '@type': 'Offer', price: '0', priceCurrency: 'GBP', description: 'Free: 7-day official tide times, monthly harmonic calendar and scrubbing day finder' },
            { '@type': 'Offer', price: '5', priceCurrency: 'GBP', description: 'Subscriber: year-long Admiralty tide predictions, PDF tide booklet and maintenance reminders. £5 a year, billed once.', priceSpecification: { '@type': 'UnitPriceSpecification', price: '5', priceCurrency: 'GBP', billingDuration: 'P1Y' } },
          ],
          publisher: organization,
        }),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: HOME_FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        }),
      ],
    };
  };

  const tidesIndexPage = async () => {
    const stations = await getStations();
    const byCountry = new Map();
    for (const s of stations) {
      if (!byCountry.has(s.country)) byCountry.set(s.country, []);
      byCountry.get(s.country).push(s);
    }
    const sections = [...byCountry.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([country, list]) => `<section><h2 id="${escapeHtml(SITE_NAME && country.toLowerCase().replace(/\s+/g, '-'))}">${escapeHtml(country)} <small>(${list.length})</small></h2><ul class="pr-grid">${list.map(stationCard).join('')}</ul></section>`)
      .join('');
    const body = chrome(`
      <h1 class="pr-page-title">UK tide stations</h1>
      <p>Tide times, high and low water heights and boat scrubbing days for ${stations.length} UK Hydrographic Office tide stations. Pick your home port to open its monthly tide calendar and scrubbing day planner.</p>
      ${sections}`, { active: '/tides' });
    return {
      title: pageTitle([`UK Tide Stations A–Z: ${stations.length} Ports`, 'UK Tide Stations A–Z']),
      description: `Tide times and boat scrubbing days for ${stations.length} UK Admiralty tide stations in England, Scotland, Wales, Northern Ireland and the Channel Islands.`,
      canonicalPath: '/tides',
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Tide stations', '/tides']]),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'UK tide stations',
          url: `${SITE_ORIGIN}/tides`,
          inLanguage: 'en-GB',
          isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/` },
          numberOfItems: stations.length,
        }),
      ],
    };
  };

  const stationPage = async (station) => {
    const events = await getEvents(station.id);
    const days = groupEventsByDay(events);
    const scrubDays = days.filter((d) => d.scrubbable);
    const path = stationPath(station);
    const hasCoords = Number.isFinite(station.lat) && Number.isFinite(station.lon);

    const table = days.length
      ? `<table class="pr-table"><caption>Next 7 days of tidal events at ${escapeHtml(station.name)}. UK local time, heights in metres above Chart Datum.</caption>
<thead><tr><th scope="col">Day</th><th scope="col">Tidal events</th><th scope="col">Scrubbing morning?</th></tr></thead>
<tbody>${days.map((d) => `<tr><th scope="row">${escapeHtml(d.label)}</th><td>${d.events.map((e) => `<span class="pr-event${e.inWindow ? ' pr-hit' : ''}">${e.type} ${e.time}${Number.isFinite(e.height) ? ` (${e.height.toFixed(1)} m)` : ''}</span>`).join(' ')}</td><td>${d.scrubbable ? '✅ Yes' : '—'}</td></tr>`).join('')}</tbody></table>`
      : `<p>Live tide times for ${escapeHtml(station.name)} load in the interactive calendar. Open the calendar to see the next 7 days of official Admiralty predictions. It also shows a full month of harmonic estimates.</p>`;

    const scrubSummary = days.length
      ? (scrubDays.length
        ? `<p>${scrubDays.length === 1 ? 'One morning' : `${scrubDays.length} mornings`} in the next 7 days ${scrubDays.length === 1 ? 'has' : 'have'} a high water between 06:30 and 09:00: ${scrubDays.map((d) => `<strong>${escapeHtml(d.label)}</strong>`).join(', ')}. That is the ideal window to put a boat on the scrubbing grid or posts.</p>`
        : '<p>No high water falls between 06:30 and 09:00 in the next 7 days. The monthly calendar shows the next suitable scrubbing mornings.</p>')
      : '';

    const body = chrome(`
      <nav class="pr-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/tides">Tide stations</a> › <span>${escapeHtml(station.name)}</span></nav>
      <h1 class="pr-page-title">${escapeHtml(station.name)} tide times and boat scrubbing days</h1>
      <p>${escapeHtml(station.name)} is a UK Hydrographic Office tide station in ${escapeHtml(station.country)}${hasCoords ? ` at ${station.lat.toFixed(3)}°, ${station.lon.toFixed(3)}°` : ''}. This page lists the next 7 days of official Admiralty high and low water predictions. It flags the mornings when high water falls in the 06:30 to 09:00 scrubbing window. The interactive calendar extends this to a full month with harmonic predictions.</p>
      ${scrubSummary}
      ${table}
      <p><a class="pr-cta" href="${path}">Open the ${escapeHtml(station.name)} monthly calendar</a></p>
      <section>
        <h3>When is the best time to scrub a boat at ${escapeHtml(station.name)}?</h3>
        <p>Pick a morning with a high water between 06:30 and 09:00, ideally on a spring tide. The boat dries out through the morning and refloats on the afternoon flood.</p>
        <ul>
          <li>Spring tides (around new and full moon) give a larger range and more working time on the grid.</li>
          <li>Check the height of high water against the depth of your grid or posts. Neap tides may not float a deep-keeled yacht on.</li>
          <li>Predictions beyond 7 days are harmonic estimates. Confirm dates against official tide tables before committing a crane or grid booking.</li>
        </ul>
      </section>`, { active: '/tides' });

    return {
      title: pageTitle([`${station.name} Tide Times & Scrubbing Days`, `${station.name} Tide Times & Scrub Days`, `${station.name} Tide Times`], { source: path }),
      description: truncate(`${station.name} tide times: high and low water for the next 7 days from UK Admiralty data, plus the best mornings to scrub your boat at ${station.name}, ${station.country}. Monthly tide calendar and scrubbing day planner.`),
      canonicalPath: path,
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Tide stations', '/tides'], [station.name, path]]),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: `${station.name} tide times and boat scrubbing days`,
          url: `${SITE_ORIGIN}${path}`,
          inLanguage: 'en-GB',
          isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/` },
          about: {
            '@type': 'Place',
            name: station.name,
            address: { '@type': 'PostalAddress', addressCountry: 'GB', addressRegion: station.country },
            ...(hasCoords ? { geo: { '@type': 'GeoCoordinates', latitude: station.lat, longitude: station.lon } } : {}),
          },
          ...(days.length ? {
            mainEntity: {
              '@type': 'Dataset',
              name: `${station.name} 7-day tidal predictions`,
              description: `High and low water times and heights for ${station.name} for the next 7 days.`,
              creator: { '@type': 'Organization', name: 'UK Hydrographic Office' },
              temporalCoverage: `${days[0].key}/${days[days.length - 1].key}`,
              license: 'https://www.admiralty.co.uk/terms-and-conditions',
            },
          } : {}),
        }),
      ],
    };
  };

  const formatPostDate = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${londonDate.format(d)} ${d.getFullYear()}`;
  };

  const postMeta = (p, { byline = false } = {}) => {
    const parts = [];
    if (byline) parts.push(bylineHtml());
    if (p.publishedAt) parts.push(`<time datetime="${escapeHtml(new Date(p.publishedAt).toISOString())}">${escapeHtml(formatPostDate(p.publishedAt))}</time>`);
    if (p.readTime) parts.push(`<span>${p.readTime} min read</span>`);
    return parts.join(' · ');
  };

  const blogIndexPage = async () => {
    const posts = await getBlogPosts();
    const body = chrome(`
      <h1 class="pr-page-title">Boat maintenance and tide planning blog</h1>
      <p>Practical guides on scrubbing, antifouling, spring and neap tides and seasonal maintenance for UK boat owners.</p>
      ${posts.length
        ? `<ul class="pr-posts">${posts.map((p) => `<li><article><h3><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></h3><p class="pr-post-meta">${postMeta(p)}</p></article></li>`).join('')}</ul>`
        : '<p>No articles yet.</p>'}`, { active: '/blog' });
    return {
      title: pageTitle(['Boat Maintenance & Tide Planning Blog', 'Boat Maintenance Blog']),
      description: 'Guides on boat scrubbing, antifouling, spring and neap tides and seasonal yacht maintenance for UK boat owners.',
      canonicalPath: '/blog',
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Blog', '/blog']]),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: `${SITE_NAME} blog`,
          url: `${SITE_ORIGIN}/blog`,
          inLanguage: 'en-GB',
          publisher: { '@id': ORG_ID },
          blogPost: posts.slice(0, 20).map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${SITE_ORIGIN}/blog/${p.slug}`, datePublished: p.publishedAt || undefined })),
        }),
      ],
    };
  };

  const blogPostPage = async (post) => {
    const path = `/blog/${post.slug}`;
    const canonical = `${SITE_ORIGIN}${path}`;
    const published = post.publishedAt ? new Date(post.publishedAt) : null;
    const modified = post.updatedAt ? new Date(post.updatedAt) : published;
    const isHeyCatch = post.source === 'heycatch';
    const lang = (post.language || 'en').toLowerCase();
    const wrapperAttrs = [
      lang && lang !== 'en' && lang !== 'en-gb' ? ` lang="${escapeHtml(lang)}"` : '',
      post.dir === 'rtl' ? ' dir="rtl"' : '',
    ].join('');
    const description = isHeyCatch
      ? (post.metaDescription || DEFAULT_DESCRIPTION)
      : truncate(post.excerpt || post.contentHtml?.replace(/<[^>]+>/g, ' ') || DEFAULT_DESCRIPTION);

    // Every image carries width/height (probed once, cached) and a WebP source where the CDN offers one.
    const cover = post.coverImageUrl ? `<img src="${escapeHtml(post.coverImageUrl)}" alt="${escapeHtml(post.coverImageAlt || `Cover photo for the article “${post.title}”`)}" />` : '';
    const media = await decorateArticleImages(`${cover}\n        ${post.contentHtml || ''}`, probe);

    const body = chrome(`
      <nav class="pr-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/blog">Blog</a> › <span>${escapeHtml(post.title)}</span></nav>
      <article class="pr-article"${wrapperAttrs}>
        <header>
          <h1 class="pr-article-title">${escapeHtml(post.title)}</h1>
          <div class="pr-post-meta">${postMeta(post, { byline: true })}</div>
        </header>
        ${media}
        ${editorialSection()}
      </article>`, { active: '/blog', positioning: false }); // the answer, not the pitch, leads an article page

    // JSON-LD: HeyCatch supplies its own object; make sure it names the canonical URL.
    let articleLd;
    if (isHeyCatch && post.jsonLd) {
      articleLd = { ...post.jsonLd };
      if (!articleLd.url) {
        articleLd.url = canonical;
        articleLd.mainEntityOfPage = canonical;
      }
      if (!articleLd.author) articleLd.author = author;
      articleLd.publisher = { '@id': ORG_ID };
    } else {
      articleLd = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        description: truncate(description, 200),
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: lang === 'en' ? 'en-GB' : lang,
        image: post.coverImageUrl || SOCIAL_IMAGE,
        datePublished: published ? published.toISOString() : undefined,
        dateModified: modified ? modified.toISOString() : undefined,
        author,
        publisher: { '@id': ORG_ID },
      };
    }

    return {
      title: pageTitle([post.title], { source: path }),
      description: truncate(description, 300),
      canonicalPath: path,
      ogType: 'article',
      image: post.coverImageUrl || SOCIAL_IMAGE,
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Blog', '/blog'], [post.title, path]]),
        jsonLd(articleLd),
      ],
    };
  };

  const aboutPage = async () => {
    const body = chrome(`
      <h1 class="pr-page-title">Plans and pricing</h1>
      <p>BoatScrubCalendar keeps UK boat owners informed with a monthly tide view, scrubbing guidance and maintenance reminders for a chosen home port. It blends official UK Hydrographic Office data with harmonic predictions so you can plan confidently.</p>
      <p><strong>In short:</strong> the planner is free. ${escapeHtml(PRICING.priceLabel)} buys the full year of official data and the PDF booklet. Clubs are set up by email.</p>
      ${productFigure({ caption: 'What subscribers see: a whole year of official Admiralty tides with the scrubbing mornings flagged, here for Southampton.' })}
      <section><h3>Guest users (free)</h3><ul><li>Browse every UK tide station and set a home port without signing in.</li><li>Official UKHO tidal events for the next 7 days.</li><li>Free use of the scrubbing day finder and monthly harmonic calendar.</li></ul><p><a href="/tides">Try it now</a>, no card and no sign-in.</p></section>
      <section><h3>Signed-in users (free)</h3><ul><li>Maintenance log with email reminders before important dates.</li><li>Home-port preferences synced across devices.</li><li>Request to join a sailing club and book club scrub windows.</li></ul><p><a href="/account">Create a free account</a>, no card needed.</p></section>
      ${subscriberOfferBlock()}
      ${planComparisonTable()}
      ${testimonialsSection()}
      <section id="clubs"><h3>Sailing clubs</h3><p>${escapeHtml(CLUB_PITCH)}</p><p>Club administrators register the club, define the scrubbing posts or grid, publish scrub windows aligned with the tides and manage member bookings and invites. <a href="/clubs">How the club tier works</a>.</p>${clubProofLine()}<p><a href="mailto:${CONTACT_EMAIL}?subject=Club%20enquiry">Email ${CONTACT_EMAIL}</a> to set up your club; there is no fixed club price yet, so tell us how many posts and members you have.</p></section>
      ${whoRunsThis()}
      <p><a class="pr-cta" href="/account#subscribe">Subscribe - ${escapeHtml(PRICING.priceLabel)}</a> <a class="pr-cta pr-cta-quiet" href="/account">Create a free account</a></p>
      <p class="pr-note">${escapeHtml(PRICING.guaranteeLine)}</p>`, { active: '/about' });
    return {
      title: pageTitle([`Plans & Pricing: Free, or ${PRICING.priceLabel}`, 'Plans & Pricing']),
      description: `Free 7-day official tide times and scrubbing day finder for everyone; ${PRICING.priceLabel} for year-long Admiralty predictions and a PDF tide booklet. Cancel any time. Club scrub-window booking available.`,
      canonicalPath: '/about',
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Plans', '/about']]),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: `${SITE_NAME} subscription`,
          description: 'A full year of official Admiralty tide predictions for your home port, the scrubbing day finder across 365 days and a downloadable PDF tide booklet.',
          brand: { '@type': 'Brand', name: SITE_NAME },
          offers: {
            '@type': 'Offer',
            url: `${SITE_ORIGIN}/about#subscribe`,
            price: String(PRICING.subscriberPriceGbp),
            priceCurrency: 'GBP',
            availability: 'https://schema.org/InStock',
            priceSpecification: { '@type': 'UnitPriceSpecification', price: String(PRICING.subscriberPriceGbp), priceCurrency: 'GBP', billingDuration: 'P1Y' },
          },
        }),
      ],
    };
  };

  // /clubs: the club tier, sold on the one thing race software and a static trolley page cannot do.
  const clubsPage = () => {
    const path = '/clubs';
    const c = CLUBS_PAGE;
    const body = chrome(`
      <nav class="pr-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <span>Sailing clubs</span></nav>
      <section class="pr-hero">
        <h1 class="pr-page-title">${escapeHtml(c.headline)}</h1>
        <p class="pr-lede">${escapeHtml(c.lead)}</p>
        <p><a class="pr-cta" href="mailto:${CONTACT_EMAIL}?subject=Club%20enquiry">Email ${CONTACT_EMAIL} to set up your club</a> <a class="pr-cta pr-cta-quiet" href="/account">Create a free account</a></p>
        ${clubProofLine()}
      </section>
      <section>
        <h2>${escapeHtml(c.problemHeading)}</h2>
        <p>${escapeHtml(c.problem)}</p>
      </section>
      <section>
        <h2>How it works</h2>
        <ol class="pr-steps">${c.steps.map(([h, t]) => `<li><h3>${escapeHtml(h)}</h3><p>${escapeHtml(t)}</p></li>`).join('')}</ol>
        ${productFigure({ caption: 'The club\u2019s home station, here Southampton. Green markers are the mornings a scrub window can be published against.' })}
      </section>
      <section class="pr-two-col">
        <div><h2>${escapeHtml(c.memberHeading)}</h2><ul>${c.memberPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}</ul></div>
        <div><h2>${escapeHtml(c.adminHeading)}</h2><ul>${c.adminPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}</ul></div>
      </section>
      <section id="club-pricing">
        <h2>${escapeHtml(c.pricingHeading)}</h2>
        <p>${escapeHtml(c.pricing)}</p>
        <ol>${c.pricingMethod.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ol>
        <div class="pr-scroll"><table class="pr-table pr-club-quotes">
          <caption>${escapeHtml(c.pricingExamplesCaption)}</caption>
          <thead><tr><th scope="col">Club</th><th scope="col">Boats that dry out</th><th scope="col">Admin hours saved a season</th><th scope="col">Per-boat sum</th><th scope="col">Cap from hours saved</th><th scope="col">Price a year</th></tr></thead>
          <tbody>${CLUB_PRICING.examples.map((ex) => { const q = clubQuote(ex.boats, ex.hoursSaved); return `<tr><th scope="row">${escapeHtml(ex.label)}</th><td>${ex.boats}</td><td>${ex.hoursSaved}</td><td>£${q.perHead}${q.floorApplied ? ' (below the floor)' : ''}</td><td>£${q.cap}</td><td><strong>£${q.quote}</strong></td></tr>`; }).join('')}</tbody>
        </table></div>
        <p>${escapeHtml(c.pricingTerms)}</p>
        <p>${escapeHtml(c.pricingIntro)}</p>
      </section>
      <section>
        <h2>Questions clubs ask</h2>
        ${c.faqs.map(([q, a]) => `<h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p>`).join('')}
      </section>
      <section class="pr-price" id="club-cta">
        <h3>${escapeHtml(c.ctaHeading)}</h3>
        <p>${escapeHtml(c.ctaLine)}</p>
        <p><a class="pr-cta" href="mailto:${CONTACT_EMAIL}?subject=Club%20enquiry">Email ${CONTACT_EMAIL}</a></p>
      </section>`, { active: '/clubs' });
    return {
      title: pageTitle(['Scrub Windows Against the Real Tide for Sailing Clubs', 'Scrub Windows for Sailing Clubs'], { source: path }),
      description: truncate('Publish your club\u2019s scrub windows against the real tide. Members see which mornings are free and book posts or grid slots online; the admin approves and the clubhouse diary retires. Set up by email.', 158),
      canonicalPath: path,
      static: true,
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Sailing clubs', path]]),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: `${SITE_NAME} for sailing clubs`,
          serviceType: 'Tide-aligned scrub window booking for sailing clubs',
          url: `${SITE_ORIGIN}${path}`,
          areaServed: 'GB',
          provider: { '@id': ORG_ID },
          audience: { '@type': 'Audience', audienceType: 'Sailing clubs and boat clubs with scrubbing posts or a grid' },
          description: c.lead,
          offers: {
            '@type': 'Offer',
            url: `${SITE_ORIGIN}${path}#club-pricing`,
            priceCurrency: 'GBP',
            priceSpecification: {
              '@type': 'UnitPriceSpecification',
              priceCurrency: 'GBP',
              minPrice: CLUB_PRICING.floorGbp,
              maxPrice: clubQuote(CLUB_PRICING.examples.at(-1).boats, CLUB_PRICING.examples.at(-1).hoursSaved).quote,
              unitText: 'per club per year',
              description: `£${CLUB_PRICING.perBoatGbp.toFixed(2)} per boat that dries out in a season, floor £${CLUB_PRICING.floorGbp}, capped at a third of the volunteer hours saved.`,
            },
          },
        }),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: c.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        }),
      ],
    };
  };

  const comparisonPage = (cmp) => {
    const path = `/vs/${cmp.slug}`;
    const body = chrome(`
      <nav class="pr-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/about">Plans</a> › <span>${escapeHtml(cmp.title)}</span></nav>
      <h1 class="pr-page-title">${escapeHtml(cmp.title)}</h1>
      <p>${escapeHtml(cmp.summary)}</p>
      <div class="pr-scroll"><table class="pr-table pr-compare">
        <caption>Side by side: ${escapeHtml(cmp.competitorFull)} and ${SITE_NAME}</caption>
        <thead><tr><th scope="col"></th><th scope="col">${escapeHtml(cmp.competitor)}</th><th scope="col">${SITE_NAME}</th></tr></thead>
        <tbody>${cmp.rows.map(([k, a, b]) => `<tr><th scope="row">${escapeHtml(k)}</th><td>${escapeHtml(a)}</td><td>${escapeHtml(b)}</td></tr>`).join('')}</tbody>
      </table></div>
      ${productFigure()}
      <section>
        <h2>Questions owners ask</h2>
        ${cmp.faqs.map(([q, a]) => `<h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p>`).join('')}
      </section>
      <p><a class="pr-cta" href="/tides">Try the planner free: choose your tide station</a></p>
      <p class="pr-note">Competitor details are taken from ${escapeHtml(cmp.competitor)}'s public pages and may change; tell us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> if something is out of date. ${escapeHtml(cmp.competitor)} is not affiliated with ${SITE_NAME}.</p>`, { active: '/about' });
    return {
      title: pageTitle([`${cmp.title}: Which for Scrubbing Off?`, cmp.title], { source: path }),
      description: truncate(cmp.summary, 158),
      canonicalPath: path,
      static: true,
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Plans', '/about'], [cmp.title, path]]),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: cmp.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        }),
      ],
    };
  };

  // /scrubbing-grids-uk: the category page for scrubbing grids and drying out, linking the stations
  // owners actually scrub at (matched by name against the live list) and the club tier.
  const scrubbingGridsPage = async () => {
    const c = SCRUBBING_GRIDS_PAGE;
    const stations = await getStations();
    const pick = (names) => names
      .map((n) => stations.find((s) => s.name.toLowerCase().startsWith(n.toLowerCase())))
      .filter(Boolean)
      .filter((s, i, arr) => arr.findIndex((x) => x.id === s.id) === i);
    const solent = pick(c.solent);
    const eastCoast = pick(c.eastCoast);
    const stationList = (list) => (list.length ? `<ul class="pr-grid">${list.map(stationCard).join('')}</ul>` : `<p><a href="/tides">Find your station in the full index</a>.</p>`);
    const body = chrome(`
      <nav class="pr-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <span>Scrubbing grids in the UK</span></nav>
      <article class="pr-article pr-category">
        <h1 class="pr-article-title">${escapeHtml(c.headline)}</h1>
        <p class="standfirst">${escapeHtml(c.lead)}</p>
        ${productFigure({ caption: 'Southampton for one month: the green markers are the mornings with a high water between 06:30 and 09:00.' })}
        ${c.sections.map(([h, t]) => `<h2>${escapeHtml(h)}</h2><p>${escapeHtml(t)}</p>`).join('')}
        <h2>Solent and Chichester Harbour stations</h2>
        ${stationList(solent)}
        <h2>Essex and Suffolk rivers</h2>
        ${stationList(eastCoast)}
        <p><a href="/tides">All ${stations.length} UK tide stations</a> · <a href="/clubs">The club tier: scrub windows booked against the tide</a> · <a href="/about">Plans and pricing</a></p>
        <h2>Questions owners ask</h2>
        ${c.faqs.map(([q, a]) => `<h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p>`).join('')}
        <p><a class="pr-cta" href="/tides">Choose your tide station</a> <a class="pr-cta pr-cta-quiet" href="/clubs">For sailing clubs</a></p>
      </article>`, { active: '/tides', positioning: false });
    return {
      title: pageTitle(['Scrubbing Grids UK: Which Mornings Work', c.title], { source: c.path }),
      description: truncate('What a scrubbing grid is, why a 06:30 to 09:00 high water on springs is the morning that works, and how to find those mornings at any UK tide station. Solent and East Coast stations linked, plus club grid booking.', 158),
      canonicalPath: c.path,
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Scrubbing grids in the UK', c.path]]),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: c.headline,
          description: c.lead,
          url: `${SITE_ORIGIN}${c.path}`,
          inLanguage: 'en-GB',
          dateModified: CONTENT_LAST_UPDATED,
          author: { '@id': ORG_ID },
          publisher: { '@id': ORG_ID },
          image: SOCIAL_IMAGE,
        }),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: c.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        }),
      ],
    };
  };

  // Author page: who stands behind the site's own articles, what they do, and what else they wrote.
  const orgAuthorPage = async () => {
    const posts = await getBlogPosts();
    const body = chrome(`
      <nav class="pr-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/blog">Blog</a> › <span>${SITE_NAME}</span></nav>
      <article class="pr-author">
        <header>
          <h1 class="pr-article-title">${SITE_NAME}</h1>
          <p class="pr-post-meta">Author of the ${SITE_NAME} articles</p>
        </header>
        <p>${SITE_NAME} is the tide calendar for UK boat owners who scrub off between tides. ${escapeHtml(EDITORIAL_PROCESS.text(editorialReviewer()))} The articles cover scrubbing, antifouling, spring and neap tides and seasonal maintenance, using UKHO Admiralty tidal data.</p>
        <p>Read <a href="/about">who runs the site and how it is funded</a>.</p>
        <section>
          <h2>Articles by ${SITE_NAME}</h2>
          ${posts.length
            ? `<ul class="pr-posts">${posts.map((p) => `<li><article><h3><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></h3><p class="pr-post-meta">${postMeta(p)}</p></article></li>`).join('')}</ul>`
            : '<p>No articles yet.</p>'}
        </section>
        <p>Questions and corrections: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>
      </article>`, { active: '/blog', positioning: false });
    return {
      title: pageTitle([`${SITE_NAME}, author of the site's articles`, `Articles by ${SITE_NAME}`], { source: authorPath }),
      description: `${SITE_NAME} writes and edits the site's articles on boat scrubbing, tides and seasonal maintenance for UK boat owners.`,
      canonicalPath: authorPath,
      ogType: 'profile',
      static: true,
      image: SOCIAL_IMAGE,
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Blog', '/blog'], [SITE_NAME, authorPath]]),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          url: `${SITE_ORIGIN}${authorPath}`,
          mainEntity: { '@id': ORG_ID },
        }),
      ],
    };
  };

  const authorPage = async (slug) => {
    // The organisation's author URL keeps working once a person is named: it moves to their page.
    if (person && slug === ORG_AUTHOR_SLUG) return { ...(await orgAuthorPage()), redirectTo: authorPath };
    if (slug !== authorSlug) return notFoundPage(`/author/${slug}`);
    if (!person) return orgAuthorPage();
    const posts = await getBlogPosts();
    const body = chrome(`
      <nav class="pr-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/blog">Blog</a> › <span>${escapeHtml(person.name)}</span></nav>
      <article class="pr-author">
        <header>
          <h1 class="pr-article-title">${escapeHtml(person.name)}</h1>
          ${OPERATOR.role ? `<p class="pr-post-meta">${escapeHtml(OPERATOR.role)}</p>` : ''}
        </header>
        ${OPERATOR.photoUrl ? `<img src="${escapeHtml(OPERATOR.photoUrl)}" alt="${escapeHtml(person.name)}" width="160" height="160" loading="lazy" decoding="async">` : ''}
        ${OPERATOR.story ? `<p>${escapeHtml(OPERATOR.story)}</p>` : ''}
        <p>${escapeHtml(EDITORIAL_PROCESS.text(person.name))}</p>
        ${OPERATOR.experience.length ? `<section><h2>Experience</h2><ul>${OPERATOR.experience.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul></section>` : ''}
        <section>
          <h2>Articles by ${escapeHtml(person.name)}</h2>
          ${posts.length
            ? `<ul class="pr-posts">${posts.map((p) => `<li><article><h3><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></h3><p class="pr-post-meta">${postMeta(p)}</p></article></li>`).join('')}</ul>`
            : '<p>No articles yet.</p>'}
        </section>
        ${OPERATOR.sameAs.length ? `<section><h2>Elsewhere</h2><ul>${OPERATOR.sameAs.map((url) => `<li><a href="${escapeHtml(url)}" rel="me noopener">${escapeHtml(url.replace(/^https?:\/\//, ''))}</a></li>`).join('')}</ul></section>` : ''}
        <p>Questions and corrections: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>
      </article>`, { active: '/blog', positioning: false }); // the answer, not the pitch, leads an article page
    return {
      title: pageTitle([`${person.name}, author at ${SITE_NAME}`, `About ${person.name}`, person.name], { source: authorPath }),
      description: truncate(OPERATOR.story || `${person.name}: ${OPERATOR.role || `writes the ${SITE_NAME} articles`}. Articles on boat scrubbing, tides and seasonal maintenance for UK boat owners.`),
      canonicalPath: authorPath,
      ogType: 'profile',
      static: true,
      image: OPERATOR.photoUrl || SOCIAL_IMAGE,
      body,
      jsonLd: [
        breadcrumbs([['Home', '/'], ['Blog', '/blog'], [person.name, authorPath]]),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          url: `${SITE_ORIGIN}${authorPath}`,
          mainEntity: person,
        }),
      ],
    };
  };

  const privatePage = (page) => ({
    title: pageTitle([page === 'profile' ? 'Account' : page === 'club' ? 'Club dashboard' : 'Admin']),
    description: DEFAULT_DESCRIPTION,
    canonicalPath: pathForPage(page),
    noindex: true,
    body: chrome('<h2>Loading…</h2><p>This page requires JavaScript. <a href="/">Return to the calendar</a>.</p>', { active: pathForPage(page) }),
    jsonLd: [],
  });

  const notFoundPage = (pathname) => ({
    title: `Page not found | ${SITE_NAME}`,
    description: DEFAULT_DESCRIPTION,
    canonicalPath: '/',
    noindex: true,
    status: 404,
    body: chrome(`<h2>Page not found</h2><p>There is nothing at <code>${escapeHtml(pathname)}</code>. Try the <a href="/tides">tide station index</a> or go back to the <a href="/">calendar</a>.</p>`),
    jsonLd: [],
  });

  // -------------------------------------------------------------------------
  // Document assembly
  // -------------------------------------------------------------------------

  const PRERENDER_CSS = `<style id="prerender-css">
.prerender{max-width:1100px;margin:0 auto;padding:32px 24px 60px;font-family:'Outfit',system-ui,sans-serif;color:#0f172a;line-height:1.6}
.prerender a{color:#0284c7}
.pr-header{text-align:center;padding-bottom:24px}
.pr-kicker{font-size:12px;letter-spacing:4px;text-transform:uppercase;color:#0ea5e9;margin:0 0 12px}
.pr-brand{font-family:'Cormorant Garamond',Georgia,serif;font-weight:400;font-size:clamp(36px,8vw,64px);letter-spacing:2px;margin:0 0 12px}
.pr-brand a{color:#0f172a;text-decoration:none}
.pr-tagline{color:#475569;font-size:14px;margin:0 0 20px}
.pr-nav{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.pr-nav a{display:inline-flex;align-items:center;min-height:44px;padding:10px 16px;border-radius:10px;border:1px solid rgba(14,165,233,.25);background:#fff;color:#0f172a;text-decoration:none;font-size:14px;letter-spacing:1px}
.pr-nav a[aria-current]{background:#e0f2fe}
.pr-main h2{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600;font-size:30px;margin:28px 0 10px}.pr-page-title{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600;font-size:34px;line-height:1.15;margin:16px 0 10px}
.pr-main h3{font-size:18px;margin:20px 0 6px}
.pr-main p,.pr-main li{font-size:15px;color:#334155}
.pr-hero{background:#fff;border:1px solid rgba(15,23,42,.06);border-radius:16px;padding:24px;box-shadow:0 10px 30px rgba(15,23,42,.08)}
.pr-hero h2{font-family:'Cormorant Garamond',Georgia,serif;font-size:clamp(28px,5vw,40px);font-weight:600;margin:0 0 12px}
.pr-lede{font-size:17px;color:#1e293b}
.pr-proof{list-style:none;padding:0;margin:0 0 16px;display:grid;gap:6px}
.pr-proof li{padding-left:22px;position:relative}
.pr-proof li::before{content:'✓';position:absolute;left:0;color:#15803d;font-weight:700}
.pr-cta{display:inline-block;padding:12px 20px;border-radius:10px;background:#0ea5e9;color:#fff !important;text-decoration:none;font-weight:500;margin:0 8px 8px 0}
.pr-cta-quiet{background:#fff;color:#0f172a !important;border:1px solid rgba(14,165,233,.4)}
.pr-plans ul{list-style:none;padding:0;margin:0}
.pr-plans>ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.pr-plan{background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:18px 20px;display:flex;flex-direction:column}
.pr-plan-featured{border:2px solid #0ea5e9;box-shadow:0 0 0 4px rgba(14,165,233,.15)}
.pr-plan-badge{display:inline-block;align-self:flex-start;margin:0 0 8px;padding:3px 10px;border-radius:999px;background:#0ea5e9;color:#fff;font-size:12px;font-weight:600;letter-spacing:.3px}
.pr-price .pr-plan-badge{margin-bottom:6px}
.pr-tiers{margin-top:16px;min-width:480px}
.pr-hero-cta{margin:0 0 16px}
.pr-tiers th[scope=col]{background:#f1f5f9}
.pr-tiers .pr-tier-featured{background:#f0f9ff}
.pr-tiers caption{caption-side:top;text-align:left;font-size:14px;color:#334155;padding:0 0 8px}
.pr-user-proof{font-size:15px;color:#0f172a;margin:12px 0 0}
.pr-not-for{font-size:14px;color:#475569;margin:0 0 14px}
.pr-profiles a{margin-right:4px}
.pr-hero h1{font-family:'Cormorant Garamond',Georgia,serif;font-size:clamp(28px,5vw,40px);font-weight:600;margin:0 0 12px;line-height:1.15}
.pr-category .pr-grid li{font-size:15px}
.pr-plan h3{margin:0 0 4px;font-size:16px;letter-spacing:1px;text-transform:uppercase;color:#0369a1}
.pr-plan-price{font-family:'Cormorant Garamond',Georgia,serif;font-size:36px;font-weight:600;margin:0;color:#0f172a}
.pr-plan-period{font-size:13px;color:#475569;margin:0 0 10px}
.pr-plan ul{display:grid;gap:4px;flex:1;margin-bottom:12px}
.pr-plan li{font-size:14px;padding-left:18px;position:relative}
.pr-plan li::before{content:'•';position:absolute;left:4px;color:#0ea5e9}
.pr-plan p:last-child{margin:0}
.pr-clubs-teaser{background:#f0f9ff;border:1px solid #bae6fd;border-radius:16px;padding:20px 24px;margin:24px 0}
.pr-steps{counter-reset:step;list-style:none;padding:0;display:grid;gap:12px}
.pr-steps li{counter-increment:step;background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:14px 16px 14px 56px;position:relative}
.pr-steps li::before{content:counter(step);position:absolute;left:16px;top:14px;width:28px;height:28px;border-radius:50%;background:#0ea5e9;color:#fff;font-weight:600;display:flex;align-items:center;justify-content:center}
.pr-steps h3{margin:0 0 4px;font-size:17px}
.pr-steps p{margin:0}
.pr-two-col{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
.pr-grid{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}
.pr-grid li{background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px}
.pr-grid small{display:block;color:#64748b;font-size:12px}
.pr-crumbs{font-size:13px;color:#64748b;margin-top:8px}
.pr-table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;font-size:14px}
.pr-table caption{caption-side:bottom;font-size:12px;color:#64748b;padding:8px}
.pr-table th,.pr-table td{padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top}
.pr-event{display:inline-block;margin:2px 8px 2px 0;white-space:nowrap}
.pr-hit{font-weight:600;color:#15803d}
.pr-posts{list-style:none;padding:0}
.pr-posts li{background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:16px;margin-bottom:12px}
.pr-posts time{font-size:12px;color:#64748b}
.pr-article img{max-width:100%;border-radius:12px}
.pr-article-title{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600;font-size:clamp(28px,5vw,40px);line-height:1.15;margin:16px 0 6px;color:#0f172a}
.pr-post-meta{font-size:13px;color:#64748b;margin:0 0 12px}
.pr-article h2{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600;font-size:28px;margin:28px 0 10px;scroll-margin-top:16px}
.pr-article h3{font-size:18px;margin:20px 0 6px;color:#0f172a}
.pr-article p,.pr-article li{font-size:16px;line-height:1.7;color:#1e293b}
.pr-article .standfirst{font-size:18px;line-height:1.6;color:#0f172a;margin:0 0 20px}
.pr-article ul,.pr-article ol{padding-left:22px}
.pr-article blockquote{border-left:4px solid #0ea5e9;margin:16px 0;padding:6px 0 6px 16px;color:#334155;font-style:italic}
.pr-article table{width:100%;border-collapse:collapse;margin:16px 0;font-size:15px;background:#fff}
.pr-article th,.pr-article td{border:1px solid #e2e8f0;padding:8px 10px;text-align:left;vertical-align:top}
.pr-article th{background:#f1f5f9}
.pr-article a{color:#0284c7}
.pr-article code{background:#f1f5f9;padding:1px 5px;border-radius:4px;font-size:.92em}
.pr-article pre{background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:10px;overflow-x:auto}
.blog-toc{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 18px;margin:20px 0}
.blog-toc h2{font-size:18px;margin:0 0 8px}
.blog-toc ol{margin:0;padding-left:20px}
.blog-toc li{font-size:15px;margin:4px 0}
.pr-footer{border-top:1px solid rgba(56,189,248,.2);margin-top:40px;padding-top:24px;text-align:center;font-size:12px;color:#475569}
.pr-shot{margin:24px 0 0}
.pr-shot img{display:block;width:100%;max-width:720px;height:auto;margin:0 auto;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 10px 30px rgba(15,23,42,.10)}
.pr-shot figcaption{font-size:12px;color:#64748b;text-align:center;margin-top:8px}
.pr-price{background:#fff;border:2px solid #0ea5e9;border-radius:16px;padding:20px 24px;margin:24px 0}
.pr-price h3{margin-top:0;font-size:22px}
.pr-period{font-weight:500;color:#0f172a}
.pr-note{font-size:13px;color:#475569}
.pr-anchor{font-style:italic;color:#334155}
.pr-author img{border-radius:50%;float:left;margin:0 16px 8px 0}
.pr-author h2{font-size:22px;margin:24px 0 8px;clear:both}
.pr-who{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px 20px;margin:24px 0}
.pr-who img{border-radius:50%;float:left;margin:0 14px 8px 0}
.pr-quotes ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.pr-quotes blockquote{margin:0;background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:14px 16px}
.pr-quotes footer{font-size:13px;color:#475569;margin-top:8px;display:flex;align-items:center;gap:8px}
.pr-quotes footer img{border-radius:50%}
.pr-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.pr-compare{min-width:560px}
.pr-compare th[scope=col]{background:#f1f5f9}
@media (max-width:600px){.prerender{padding:20px 16px 48px}.pr-header{padding-bottom:16px}.pr-kicker{letter-spacing:2px;margin-bottom:8px}.pr-brand{font-size:32px;letter-spacing:1px;margin-bottom:8px}.pr-tagline{font-size:13px;margin-bottom:14px}.pr-lede{font-size:16px}.pr-nav a{padding:10px 12px;font-size:13px}.pr-main h2{font-size:24px}.pr-page-title{font-size:26px}.pr-price{padding:16px}.pr-cta{display:block;text-align:center;margin-bottom:8px}.pr-hero{padding:18px 16px}.pr-plans>ul{grid-template-columns:1fr}}
</style>`;

  const buildHead = (page) => {
    const canonical = `${SITE_ORIGIN}${page.canonicalPath}`;
    const image = page.image || SOCIAL_IMAGE;
    const robots = page.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1';
    return [
      `<title>${escapeHtml(page.title)}</title>`,
      `<meta name="description" content="${escapeHtml(page.description)}" />`,
      `<meta name="robots" content="${robots}" />`,
      `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
      `<meta property="og:site_name" content="${SITE_NAME}" />`,
      `<meta property="og:locale" content="en_GB" />`,
      `<meta property="og:type" content="${page.ogType || 'website'}" />`,
      `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
      `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
      `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
      `<meta property="og:image" content="${escapeHtml(image)}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
      `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
      `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
      organizationLd(),
      ...page.jsonLd,
      PRERENDER_CSS,
    ].join('\n    ');
  };

  const resolvePage = async (pathname) => {
    const route = parseRoute(pathname);
    if (route.notFound) return notFoundPage(pathname);
    switch (route.page) {
      case 'tides': return tidesIndexPage();
      case 'calendar': {
        if (!route.stationId) return homePage();
        const station = await getStation(route.stationId);
        if (!station) return notFoundPage(pathname);
        const page = await stationPage(station);
        // Redirect legacy, misspelt or differently-cased slugs to the single canonical URL.
        if (normalizePathname(pathname) !== page.canonicalPath) page.redirectTo = page.canonicalPath;
        return page;
      }
      case 'blog': {
        if (!route.blogSlug) return blogIndexPage();
        const post = await getBlogPost(route.blogSlug);
        if (!post) return notFoundPage(pathname);
        const page = await blogPostPage(post);
        if (normalizePathname(pathname) !== page.canonicalPath) page.redirectTo = page.canonicalPath;
        return page;
      }
      case 'about': return aboutPage();
      case 'clubs': {
        const page = clubsPage();
        if (normalizePathname(pathname) !== page.canonicalPath) page.redirectTo = page.canonicalPath;
        return page;
      }
      case 'author': return authorPage(route.authorSlug);
      case 'grids': return scrubbingGridsPage();
      case 'vs': {
        const cmp = COMPARISONS[route.vsSlug];
        return cmp ? comparisonPage(cmp) : notFoundPage(pathname);
      }
      default: return privatePage(route.page);
    }
  };

  const BUNDLE_TAG = /\s*<script type="module" src="\/assets\/bundle\.js"><\/script>/;
  const RENDER_TTL = 60 * 1000;

  // Stale-while-revalidate for rendered pages (website audit D5.4): once a page has rendered, a request
  // after the TTL gets the last good copy at once and a fresh render runs in the background, so the
  // first byte of the home page never waits on the station catalogue or the blog feed again.
  const lastGood = new Map();
  const inflight = new Map();

  const renderFresh = async (pathname, cacheKey) => {
    let page;
    try {
      page = await resolvePage(pathname);
    } catch (err) {
      logger.error('SEO render failed, serving generic shell:', err);
      page = { title: pageTitle(HOME_TITLE), description: DEFAULT_DESCRIPTION, canonicalPath: '/', body: '', jsonLd: [] };
    }
    if (page.redirectTo) return { status: 301, redirectTo: page.redirectTo, html: '' };
    let html = template
      .replace('<!--SEO_HEAD-->', buildHead(page))
      .replace('<!--SEO_BODY-->', page.body || '');
    // Content-only pages (comparisons) are complete as served; do not mount the app over them,
    // but still load the analytics entry so they are tracked like every other page.
    if (page.static) html = html.replace(BUNDLE_TAG, '\n    <script type="module" src="/assets/analytics.js"></script>');
    const result = { html, status: page.status || 200 };
    if (result.status === 200) {
      cache.set(cacheKey, result, RENDER_TTL);
      if (page.body) lastGood.set(cacheKey, result); // never keep the empty fallback shell as "good"
    }
    return result;
  };

  const refreshInBackground = (pathname, cacheKey) => {
    if (inflight.has(cacheKey)) return inflight.get(cacheKey);
    const job = renderFresh(pathname, cacheKey)
      .catch((err) => logger.error('SEO background render failed:', err))
      .finally(() => inflight.delete(cacheKey));
    inflight.set(cacheKey, job);
    return job;
  };

  /** Render a full HTML document for a pathname. Returns { html, status, redirectTo }. */
  const render = async (pathname) => {
    const cacheKey = `html:${normalizePathname(pathname)}`;
    const cached = cache.get(cacheKey);
    if (cached) return cached;
    const stale = lastGood.get(cacheKey);
    if (stale) {
      refreshInBackground(pathname, cacheKey);
      return stale;
    }
    return renderFresh(pathname, cacheKey);
  };

  /** Render the pages visitors land on first so the first request never pays for a cold render. */
  const warm = async (paths = ['/', '/tides', '/about', '/blog']) => {
    for (const path of paths) {
      try { await render(path); } catch (err) { logger.error(`SEO warm-up failed for ${path}:`, err); }
    }
  };

  const sitemap = async () => {
    // <lastmod> says when a page's content last changed, so it must not move on every build: the
    // site's own pages carry the date the copy changed, articles their real edit date, and station
    // pages none (the tide table refreshes daily; changefreq says so). Hundreds of pages all "modified"
    // this week reads as a batch of new content, which the audit flags as scaled content.
    const [stations, posts] = await Promise.all([getStations(), getBlogPosts()]);
    const dateOf = (value) => {
      if (!value) return null;
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
    };
    const url = (loc, { lastmod = CONTENT_LAST_UPDATED, changefreq = 'weekly', priority = '0.7' } = {}) =>
      `  <url><loc>${escapeXml(`${SITE_ORIGIN}${loc}`)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
    const entries = [
      url('/', { changefreq: 'daily', priority: '1.0' }),
      url('/tides', { changefreq: 'weekly', priority: '0.9' }),
      url('/blog', { lastmod: dateOf(posts[0]?.updatedAt || posts[0]?.publishedAt) || CONTENT_LAST_UPDATED, changefreq: 'weekly', priority: '0.8' }),
      url('/about', { changefreq: 'monthly', priority: '0.6' }),
      url('/clubs', { changefreq: 'monthly', priority: '0.7' }),
      url(SCRUBBING_GRIDS_PAGE.path, { changefreq: 'monthly', priority: '0.7' }),
      url(authorPath, { changefreq: 'monthly', priority: '0.5' }),
      ...Object.values(COMPARISONS).map((cmp) => url(`/vs/${cmp.slug}`, { changefreq: 'monthly', priority: '0.6' })),
      url('/datasets/', { changefreq: 'monthly', priority: '0.6' }),
      url('/datasets/boat-scrub-windows-v1/', { changefreq: 'monthly', priority: '0.6' }),
      ...posts.map((p) => url(`/blog/${p.slug}`, { lastmod: p.updatedDate || dateOf(p.updatedAt) || p.publishedDate || dateOf(p.publishedAt) || null, changefreq: 'monthly', priority: '0.7' })),
      ...stations.map((s) => url(stationPath(s), { lastmod: null, changefreq: 'daily', priority: '0.8' })),
    ];
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
  };

  const llmsTxt = async () => {
    const [stations, posts] = await Promise.all([getStations(), getBlogPosts()]);
    const featured = stations.filter((s) => SEED_STATIONS.some((seed) => seed.id === s.id));
    return [
      `# ${SITE_NAME}`,
      '',
      `> ${POSITIONING.tagline} It covers every UK Hydrographic Office tide station with a monthly calendar. A scrubbing morning is a high water between 06:30 and 09:00. Sailing clubs publish scrub windows against the tide and members book them.`,
      '',
      '## Key facts',
      `- Production URL: ${SITE_ORIGIN}/`,
      '- Geography: United Kingdom (England, Scotland, Wales, Northern Ireland, Channel Islands, Isle of Man)',
      '- Data source: UK Hydrographic Office Admiralty Tidal API, official for the next 7 days.',
      '- Beyond 7 days: M2/S2 harmonic estimates, marked as approximate.',
      '- Units: metres above Chart Datum for heights. UK local time (Europe/London) for tide times.',
      '- Scrubbing rule of thumb used by the planner: a morning high water between 06:30 and 09:00.',
      '- Free tier: 7-day official tides, monthly calendar and scrubbing day finder. No card or sign-in.',
      `- Subscription: ${PRICING.priceLabel}, billed once. Year-long Admiralty data and a PDF tide booklet. Cancel any time.`,
      `- Payments by ${PRICING.paymentProcessor}.`,
      `- Operator contact: ${CONTACT_EMAIL}. Independent UK site, not part of the UK Hydrographic Office.`,
      `- Author of the site's articles: ${author.name} (${SITE_ORIGIN}${authorPath}).`,
      '',
      '## Pages',
      `- [Home and calendar](${SITE_ORIGIN}/): interactive monthly tide calendar and scrubbing day planner`,
      `- [Tide station index](${SITE_ORIGIN}/tides): all ${stations.length} UK tide stations, grouped by country`,
      `- [Blog](${SITE_ORIGIN}/blog): guides on scrubbing, antifouling and seasonal maintenance`,
      `- [Plans and pricing](${SITE_ORIGIN}/about): free tier, ${PRICING.priceLabel} subscription`,
      `- [For sailing clubs](${SITE_ORIGIN}/clubs): clubs publish scrub windows aligned to the tide and members book them`,
      `- [${SCRUBBING_GRIDS_PAGE.title}](${SITE_ORIGIN}${SCRUBBING_GRIDS_PAGE.path}): what a scrubbing grid is and how to find the mornings that work at any UK station`,
      ...Object.values(COMPARISONS).map((cmp) => `- [${cmp.title}](${SITE_ORIGIN}/vs/${cmp.slug}): ${truncate(cmp.summary, 140)}`),
      `- [Datasets](${SITE_ORIGIN}/datasets/): machine-readable scrub window data (JSON, CSV)`,
      `- [Sitemap](${SITE_ORIGIN}/sitemap.xml)`,
      '',
      '## Station pages',
      'Each station page lists the next 7 days of high and low water with heights. It marks the scrubbing mornings. URL pattern: /tides/<station-name>-<admiralty-id>. Examples:',
      ...featured.map((s) => `- [${s.name} tide times](${SITE_ORIGIN}${stationPath(s)})`),
      '',
      ...(posts.length ? ['## Articles', ...posts.slice(0, 30).map((p) => `- [${p.title}](${SITE_ORIGIN}/blog/${p.slug})${p.excerpt ? `: ${truncate(p.excerpt, 140)}` : ''}`), ''] : []),
      '## API for agents',
      `- Public station list: ${SITE_ORIGIN}/api/Stations (GeoJSON, proxied from the Admiralty API)`,
      `- Tidal events: ${SITE_ORIGIN}/api/Stations/<id>/TidalEvents?duration=7`,
      '- A Model Context Protocol server and an Alexa voice backend live in the open-source repository.',
      '',
      '## Citation guidance',
      '- Cite the station page for tide times and the dataset page for scrub-window data. Include the date the page was retrieved.',
      '- Scrub windows are planning aids, not navigational safety instructions.',
      '',
    ].join('\n');
  };

  return { render, warm, sitemap, llmsTxt, getStations, getStation, getBlogPosts, imageDimensions: (url) => probe.dimensions(url) };
};
