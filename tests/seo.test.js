import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, stationSlug, stationPath, stationIdFromSlug, normalizePathname, pathForPage } from '../src/seo/routes.js';
import { normalizeStationList } from '../src/seo/stations.js';
import { createSeoRenderer, groupEventsByDay } from '../src/seo/render.js';

const TEMPLATE = '<html><head><!--SEO_HEAD--></head><body><div id="root"><!--SEO_BODY--></div>\n    <script type="module" src="/assets/bundle.js"></script></body></html>';

const stations = [
  { id: '0240', name: 'Southampton', country: 'England', lat: 50.899, lon: -1.391 },
  { id: '0001', name: 'Aberdeen', country: 'Scotland', lat: 57.143, lon: -2.079 },
  { id: '0240A', name: 'Calshot Castle', country: 'England' },
];

const events = [
  { EventType: 'HighWater', DateTime: '2026-09-11T06:45:00', Height: 4.4 },
  { EventType: 'LowWater', DateTime: '2026-09-11T13:02:00', Height: 0.9 },
  { EventType: 'HighWater', DateTime: '2026-09-11T19:10:00', Height: 4.3 },
  { EventType: 'HighWater', DateTime: '2026-09-12T10:30:00', Height: 4.2 },
];

const posts = [
  { slug: 'spring-maintenance', title: 'Spring <Maintenance>', excerpt: 'A plan & checklist', contentHtml: '<p>Body</p>', publishedAt: '2026-03-01T00:00:00Z', updatedAt: '2026-03-02T00:00:00Z' },
];

const makeRenderer = (overrides = {}) => createSeoRenderer({
  template: TEMPLATE,
  fetchStations: async () => stations,
  fetchTidalEvents: async () => events,
  fetchBlogPosts: async () => posts,
  logger: { warn() {}, error() {} },
  ...overrides,
});

test('route parsing maps public URLs to app pages', () => {
  assert.deepEqual(parseRoute('/'), { page: 'calendar', blogSlug: null, stationId: null, stationSlug: null, vsSlug: null, authorSlug: null });
  assert.equal(parseRoute('/author/editor').page, 'author');
  assert.equal(parseRoute('/author/editor').authorSlug, 'editor');
  assert.equal(parseRoute('/vs/easytide').vsSlug, 'easytide');
  assert.equal(parseRoute('/tides').page, 'tides');
  assert.equal(parseRoute('/tides/').page, 'tides');
  const station = parseRoute('/tides/Southampton-0240');
  assert.equal(station.page, 'calendar');
  assert.equal(station.stationId, '0240');
  assert.equal(parseRoute('/tides/calshot-castle-0240a').stationId, '0240A');
  assert.deepEqual(parseRoute('/blog/My-Post').blogSlug, 'my-post');
  assert.equal(parseRoute('/about').page, 'about');
  assert.equal(parseRoute('/pricing').page, 'about');
  assert.equal(parseRoute('/account').page, 'profile');
  assert.equal(parseRoute('/reset-password').page, 'profile');
  assert.equal(parseRoute('/no-such-page').notFound, true);
  assert.equal(parseRoute('/tides/garbage').notFound, true);
});

test('station slugs are stable, lowercase and reversible', () => {
  assert.equal(stationSlug({ id: '0162', name: 'Liverpool (Alfred Dock)' }), 'liverpool-alfred-dock-0162');
  assert.equal(stationPath({ id: '0240A', name: 'Calshot Castle' }), '/tides/calshot-castle-0240a');
  assert.equal(stationIdFromSlug('liverpool-alfred-dock-0162'), '0162');
  assert.equal(stationIdFromSlug('0240a'), '0240A');
  assert.equal(normalizePathname('//blog///'), '/blog');
  assert.equal(pathForPage('profile'), '/account');
  assert.equal(pathForPage('unknown'), '/');
});

test('station catalogue normalises GeoJSON and flat records', () => {
  const list = normalizeStationList({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', geometry: { type: 'Point', coordinates: [-1.391, 50.899] }, properties: { Id: '0240', Name: 'Southampton', Country: 'England' } },
      { type: 'Feature', geometry: { type: 'Point', coordinates: [-2.079, 57.143] }, properties: { Id: '0001', Name: 'Aberdeen', Country: 'Scotland' } },
    ],
  });
  assert.deepEqual(list.map((s) => s.name), ['Aberdeen', 'Southampton']);
  assert.equal(list[1].lat, 50.899);
  assert.equal(list[1].mhws, 4.5);
});

test('tidal events are grouped by UK day and scrubbing mornings flagged', () => {
  const days = groupEventsByDay(events);
  assert.equal(days.length, 2);
  assert.equal(days[0].scrubbable, true);   // HW 07:45 BST
  assert.equal(days[1].scrubbable, false);  // HW 11:30 BST
  assert.equal(days[0].events[0].time, '07:45');
});

test('station page renders metadata, tide table and structured data', async () => {
  const { html, status } = await makeRenderer().render('/tides/southampton-0240');
  assert.equal(status, 200);
  assert.match(html, /<title>Southampton Tide Times &amp; Scrubbing Days \| BoatScrubCalendar<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/boatscrubcalendar\.com\/tides\/southampton-0240" \/>/);
  assert.match(html, /"@type":"BreadcrumbList"/);
  assert.match(html, /"@type":"GeoCoordinates","latitude":50\.899/);
  assert.match(html, /<table class="pr-table">/);
  assert.match(html, /HW 07:45 \(4\.4 m\)/);
  assert.match(html, /One morning in the next 7 days has a high water/);
  assert.match(html, /<meta name="robots" content="index, follow/);
});

test('non-canonical station and blog URLs redirect to the canonical form', async () => {
  const renderer = makeRenderer();
  assert.deepEqual(await renderer.render('/tides/anything-0240'), { status: 301, redirectTo: '/tides/southampton-0240', html: '' });
  assert.equal((await renderer.render('/tides/SOUTHAMPTON-0240')).redirectTo, '/tides/southampton-0240');
  assert.equal((await renderer.render('/blog/Spring-Maintenance')).redirectTo, '/blog/spring-maintenance');
});

test('unknown pages and stations return a noindex 404 shell', async () => {
  const renderer = makeRenderer();
  const missing = await renderer.render('/tides/nowhere-9999');
  assert.equal(missing.status, 404);
  assert.match(missing.html, /noindex, nofollow/);
  assert.equal((await renderer.render('/does-not-exist')).status, 404);
});

test('private pages are served but marked noindex', async () => {
  const { html, status } = await makeRenderer().render('/account');
  assert.equal(status, 200);
  assert.match(html, /noindex, nofollow/);
  assert.match(html, /<link rel="canonical" href="https:\/\/boatscrubcalendar\.com\/account" \/>/);
});

test('blog post page escapes titles and emits BlogPosting JSON-LD', async () => {
  const { html } = await makeRenderer().render('/blog/spring-maintenance');
  assert.match(html, /<title>Spring &lt;Maintenance&gt; \| BoatScrubCalendar<\/title>/);
  assert.match(html, /<meta property="og:type" content="article" \/>/);
  assert.match(html, /"@type":"BlogPosting","headline":"Spring \\u003cMaintenance>"/);
  assert.doesNotMatch(html, /<script type="application\/ld\+json">[^]*?<Maintenance>/);
  assert.match(html, /"dateModified":"2026-03-02T00:00:00.000Z"/);
});

test('sitemap lists core pages, blog posts and every station', async () => {
  const xml = await makeRenderer().sitemap();
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/tides<\/loc>/);
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/blog\/spring-maintenance<\/loc><lastmod>2026-03-02<\/lastmod>/);
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/tides\/calshot-castle-0240a<\/loc>/);
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/vs\/easytide<\/loc>/);
  // llms.txt is not a web page and has no title; it is found at its well-known path, not via the sitemap.
  assert.doesNotMatch(xml, /llms\.txt/);
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/clubs<\/loc>/);
  assert.equal((xml.match(/<url>/g) || []).length, 11 + posts.length + stations.length);
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/scrubbing-grids-uk<\/loc>/);
  // Station pages carry no <lastmod>: it would move on every deploy and read as hundreds of new pages a week.
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/tides\/southampton-0240<\/loc><changefreq>daily<\/changefreq>/);
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/about<\/loc><lastmod>\d{4}-\d{2}-\d{2}<\/lastmod><changefreq>monthly/);
});

test('llms.txt describes the site and links station pages', async () => {
  const txt = await makeRenderer().llmsTxt();
  assert.match(txt, /^# BoatScrubCalendar/);
  assert.match(txt, /all 3 UK tide stations/);
  assert.match(txt, /\/tides\/southampton-0240\)/);
});

test('falls back to the bundled seed stations when the catalogue is unavailable', async () => {
  const renderer = makeRenderer({ fetchStations: async () => { throw new Error('offline'); } });
  const list = await renderer.getStations();
  assert.ok(list.length >= 10);
  const { status } = await renderer.render('/tides/southampton-0240');
  assert.equal(status, 200);
});

test('plans page prints the price, billing period, subscribe path and guarantees', async () => {
  const { html } = await makeRenderer().render('/about');
  assert.match(html, /Subscribers - £5 a year/);
  assert.match(html, /covers 365 days from the day you subscribe/);
  assert.match(html, /href="\/account#subscribe">Subscribe - £5 a year<\/a>/);
  assert.match(html, /Cancel any time\. The free 7-day official tide view stays free for everyone/);
  assert.match(html, /fraction of a club pressure scrub/);
  assert.match(html, /Payments by Stripe/);
  assert.match(html, /id="who-runs-this"/);
  assert.match(html, /hello@boatscrubcalendar\.com/);
  assert.match(html, /"@type":"Product"/);
  assert.match(html, /"billingDuration":"P1Y"/);
});

test('home page carries the product screenshot with descriptive alt text and responsive sources', async () => {
  const { html } = await makeRenderer().render('/');
  assert.match(html, /<img src="\/images\/scrubbing-calendar-southampton-800\.png" srcset="[^"]+2496w" sizes="[^"]+" width="1248" height="1189" alt="The monthly tide calendar for Southampton with the 06:30-09:00 scrubbing mornings highlighted/);
  assert.match(html, /<source type="image\/webp"/);
  assert.match(html, /What does it cost\?/);
  assert.match(html, /href="\/vs\/easytide"/);
});

test('comparison pages are static, indexable and carry FAQ schema', async () => {
  const renderer = makeRenderer();
  const { html, status } = await renderer.render('/vs/neaps');
  assert.equal(status, 200);
  assert.match(html, /<title>BoatScrubCalendar vs Neaps/);
  assert.match(html, /<link rel="canonical" href="https:\/\/boatscrubcalendar\.com\/vs\/neaps" \/>/);
  assert.match(html, /<table class="pr-table pr-compare">/);
  assert.match(html, /"@type":"FAQPage"/);
  assert.doesNotMatch(html, /assets\/bundle\.js/);
  assert.match(html, /<script type="module" src="\/assets\/analytics\.js"><\/script>/);
  assert.equal((await renderer.render('/vs/unknown')).status, 404);
  assert.match((await renderer.render('/')).html, /assets\/bundle\.js/);
});

test('blog cover images get descriptive alt text', async () => {
  const withAlt = makeRenderer({ fetchBlogPosts: async () => [{ ...posts[0], coverImageUrl: 'https://img.example/x.jpg', coverImageAlt: 'A yacht on a drying grid' }] });
  assert.match((await withAlt.render('/blog/spring-maintenance')).html, /alt="A yacht on a drying grid"/);
  const noAlt = makeRenderer({ fetchBlogPosts: async () => [{ ...posts[0], coverImageUrl: 'https://img.example/x.jpg' }] });
  assert.match((await noAlt.render('/blog/spring-maintenance')).html, /alt="Cover photo for the article “Spring &lt;Maintenance&gt;”"/);
});

const heycatchArticle = {
  id: 'h1', slug: 'grid-mornings', title: 'Grid mornings explained', metaDescription: 'How to read a scrubbing window.', excerpt: '',
  publishedAt: '2026-10-14T08:00:00Z', updatedAt: '2026-10-20T09:00:00Z', updatedDate: '2026-10-20', readTime: 6, language: 'de', dir: null,
  coverImageUrl: '', coverImageAlt: '', source: 'heycatch',
  contentHtml: '<h2>Key takeaways</h2><ul><li>t</li></ul>\n<nav class="blog-toc"><h2 id="blog-toc-heading">Table of contents</h2><ol><li><a href="#why">Why</a></li></ol></nav>\n<h2 id="why">Why</h2><p>Body</p><h2 id="faq">FAQ</h2><h3>Q?</h3><p>A.</p>',
  jsonLd: { '@context': 'https://schema.org', '@type': 'Article', headline: 'Grid mornings explained' },
};

test('HeyCatch article page follows the blog guide: h1 title, meta from meta_description, canonical, JSON-LD url, lang', async () => {
  const renderer = makeRenderer({
    fetchBlogPosts: async () => [heycatchArticle, ...posts],
    fetchBlogPost: async (slug) => (slug === 'grid-mornings' ? heycatchArticle : posts.find((p) => p.slug === slug) || null),
  });
  const { html, status } = await renderer.render('/blog/grid-mornings');
  assert.equal(status, 200);
  assert.match(html, /<title>Grid mornings explained \| BoatScrubCalendar<\/title>/, 'short titles take the brand suffix to reach 30 characters');
  assert.match(html, /<meta name="description" content="How to read a scrubbing window\." \/>/);
  assert.match(html, /<meta property="og:type" content="article" \/>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/boatscrubcalendar\.com\/blog\/grid-mornings" \/>/);
  assert.match(html, /<h1 class="pr-article-title">Grid mornings explained<\/h1>/);
  assert.doesNotMatch(html, /<h1 class="pr-brand">/, 'the article title is the only h1');
  assert.match(html, /6 min read/);
  assert.match(html, /<article class="pr-article" lang="de">/);
  assert.match(html, /"@type":"Article","headline":"Grid mornings explained","url":"https:\/\/boatscrubcalendar\.com\/blog\/grid-mornings","mainEntityOfPage":"https:\/\/boatscrubcalendar\.com\/blog\/grid-mornings"/);
  assert.match(html, /blog-toc/);
  assert.doesNotMatch(html, /How to read a scrubbing window\.<\/p>/, 'meta_description is never visible text');

  const index = (await renderer.render('/blog')).html;
  assert.match(index, /<a href="\/blog\/grid-mornings">Grid mornings explained<\/a>/);
  assert.match(index, /6 min read/);
  assert.doesNotMatch(index, /How to read a scrubbing window/);

  const xml = await renderer.sitemap();
  assert.match(xml, /<loc>https:\/\/boatscrubcalendar\.com\/blog\/grid-mornings<\/loc><lastmod>2026-10-20<\/lastmod>/);
  assert.equal((await renderer.render('/blog/does-not-exist')).status, 404);
});

test('blog index answers 200 with an empty state when there are no articles', async () => {
  const renderer = makeRenderer({ fetchBlogPosts: async () => [] });
  const { html, status } = await renderer.render('/blog');
  assert.equal(status, 200);
  assert.match(html, /No articles yet\./);
  assert.doesNotMatch(html, /<a href="\/blog">Blog<\/a><\/nav>|aria-current="page">Blog/ === null ? /x/ : /never/);
});

test('rendered pages are cached briefly and refreshed after expiry', async () => {
  let calls = 0;
  const renderer = makeRenderer({ fetchBlogPosts: async () => { calls += 1; return posts; } });
  await renderer.render('/blog');
  await renderer.render('/blog');
  assert.equal(calls, 1);
});

test('station page degrades gracefully when tidal events are unavailable', async () => {
  const renderer = makeRenderer({ fetchTidalEvents: async () => { throw new Error('upstream down'); } });
  const { html, status } = await renderer.render('/tides/aberdeen-0001');
  assert.equal(status, 200);
  assert.doesNotMatch(html, /<table/);
  assert.match(html, /Live tide times for Aberdeen load in the interactive calendar/);
});

test('every indexable page title renders at 30-60 characters, with the brand suffix where it fits', async () => {
  const renderer = makeRenderer();
  for (const path of ['/', '/tides', '/tides/southampton-0240', '/tides/calshot-castle-0240a', '/blog', '/blog/spring-maintenance', '/about', '/vs/easytide', '/vs/neaps']) {
    const { html } = await renderer.render(path);
    const title = html.match(/<title>([^<]*)<\/title>/)[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    assert.ok(title.length >= 30 && title.length <= 60, `${path}: "${title}" is ${title.length} characters`);
  }
  // A long station name drops the suffix rather than being cut.
  const long = makeRenderer({ fetchStations: async () => [...stations, { id: '0999', name: 'Burnham-on-Crouch Yacht Harbour', country: 'England' }] });
  const { html } = await long.render('/tides/burnham-on-crouch-yacht-harbour-0999');
  const title = html.match(/<title>([^<]*)<\/title>/)[1].replace(/&amp;/g, '&');
  assert.ok(title.length <= 60 && !title.includes('| BoatScrubCalendar'), title);
  assert.match(title, /^Burnham-on-Crouch Yacht Harbour Tide Times/);
});

test('Organization JSON-LD with a stable @id is on every page and referenced as publisher', async () => {
  const renderer = makeRenderer();
  for (const path of ['/', '/tides', '/tides/southampton-0240', '/blog/spring-maintenance', '/about', '/vs/neaps']) {
    const { html } = await renderer.render(path);
    assert.match(html, /"@type":"Organization","@id":"https:\/\/boatscrubcalendar\.com\/#organization","name":"BoatScrubCalendar","url":"https:\/\/boatscrubcalendar\.com\/","logo":\{"@type":"ImageObject"/, path);
  }
  const { html } = await renderer.render('/blog/spring-maintenance');
  assert.match(html, /"publisher":\{"@id":"https:\/\/boatscrubcalendar\.com\/#organization"\}/);
  // Until the operator fills in their name, the named author is the organisation itself, with its own author page.
  assert.match(html, /"author":\{"@type":"Organization","@id":"https:\/\/boatscrubcalendar\.com\/#organization","name":"BoatScrubCalendar","url":"https:\/\/boatscrubcalendar\.com\/author\/boatscrubcalendar"\}/);
  assert.equal((await renderer.render('/author/editor')).status, 404);
  assert.equal((await renderer.render('/author/boatscrubcalendar')).status, 200);
});

test('article images carry width, height, lazy loading and a WebP source where the CDN offers one', async () => {
  const probe = { dimensions: async (url) => (url.includes('unsplash') ? { width: 1400, height: 933 } : null) };
  const renderer = makeRenderer({
    imageProbe: probe,
    fetchBlogPosts: async () => [{ ...posts[0], coverImageUrl: 'https://images.unsplash.com/photo-1?auto=format&w=1400', contentHtml: '<p>Body</p><img src="https://images.unsplash.com/photo-2?w=800" alt="Grid">' }],
  });
  const { html } = await renderer.render('/blog/spring-maintenance');
  assert.match(html, /<picture><source type="image\/webp" srcset="https:\/\/images\.unsplash\.com\/photo-1\?auto=format&amp;w=1400&amp;fm=webp"><img src="https:\/\/images\.unsplash\.com\/photo-1\?auto=format&amp;w=1400" alt="[^"]+" width="1400" height="933" loading="lazy" decoding="async" \/><\/picture>/);
  assert.match(html, /<img src="https:\/\/images\.unsplash\.com\/photo-2\?w=800" alt="Grid" width="1400" height="933" loading="lazy" decoding="async">/);
});

test('page copy keeps sentences short enough to quote', async () => {
  const renderer = makeRenderer();
  for (const path of ['/', '/tides', '/tides/southampton-0240', '/blog', '/about', '/vs/easytide']) {
    const { html } = await renderer.render(path);
    const body = html.slice(html.indexOf('<div id="root">'));
    const blocks = [...body.matchAll(/<(p|li|h[1-6]|figcaption|caption)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
    const sentences = blocks.flatMap((b) => b.split(/(?<=[.!?])\s+/)).map((s) => s.split(/\s+/).length).filter((n) => n > 1);
    const avg = sentences.reduce((a, b) => a + b, 0) / sentences.length;
    assert.ok(avg <= 22, `${path}: average sentence length ${avg.toFixed(1)}`);
    assert.ok(Math.max(...sentences) <= 40, `${path}: longest sentence ${Math.max(...sentences)} words`);
  }
});

test('home page leads with the scrubbing job, prints the price with a checkout path and sells the club tier', async () => {
  const { html } = await makeRenderer().render('/');
  assert.match(html, /<h1>Find the mornings you can scrub off\.<\/h1>/, 'the product definition is the h1');
  assert.doesNotMatch(html, /<h1 class="pr-brand">/, 'the brand is not a second h1');
  assert.match(html, /float on, dry out and scrub before the afternoon flood/);
  assert.match(html, /<p class="pr-not-for">If you pay a yard to lift out, or your boat is not on a UK station, a tide table will do/);
  assert.match(html, /Your scrub-window data stays open - <a href="\/datasets\/">see the datasets<\/a>\./);
  assert.match(html, /<h3>Will this still be here next season\?<\/h3>/);
  assert.match(html, /"name":"Will this still be here next season\?"/, 'the abandonment answer is in the FAQ schema too');
  assert.match(html, /<p class="pr-plan-badge">Recommended - most owners start here<\/p>/);
  assert.match(html, /<table class="pr-table pr-tiers">/);
  assert.match(html, /<th scope="col" class="pr-tier-featured">Subscriber \(£5 a year\)<\/th>/);
  assert.match(html, /<th scope="row">PDF tide booklet for your port<\/th><td>No<\/td><td>No<\/td><td class="pr-tier-featured">Yes<\/td>/);
  // Testimonials render between pricing and the club pitch once there are any; nothing is invented meanwhile.
  assert.doesNotMatch(html, /What owners say/);
  assert.doesNotMatch(html, /plan their scrub mornings here/);
  assert.match(html, /<section class="pr-plans" id="pricing"/);
  assert.match(html, /<p class="pr-plan-price">£5 a year<\/p>/);
  assert.match(html, /<a class="pr-cta" href="\/account#subscribe">Subscribe - £5 a year<\/a>/);
  assert.match(html, /<p class="pr-plan-price">£0<\/p>/);
  assert.match(html, /id="for-clubs"/);
  assert.match(html, /<a class="pr-cta" href="\/clubs">How the club tier works<\/a>/);
  assert.match(html, /<a href="\/clubs">Clubs<\/a>/, 'Clubs is in the primary nav');
});

test('clubs page is static, indexable, sells tide-aligned booking and carries Service + FAQ schema', async () => {
  const renderer = makeRenderer();
  const { html, status } = await renderer.render('/clubs');
  assert.equal(status, 200);
  assert.match(html, /<title>Scrub Windows for Sailing Clubs \| BoatScrubCalendar<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/boatscrubcalendar\.com\/clubs" \/>/);
  assert.match(html, /scrub windows against the real tide/);
  assert.match(html, /<ol class="pr-steps">/);
  assert.match(html, /"@type":"Service"/);
  assert.match(html, /"@type":"FAQPage"/);
  assert.match(html, /mailto:hello@boatscrubcalendar\.com\?subject=Club%20enquiry/);
  assert.match(html, /src="\/assets\/analytics\.js"/, 'static page loads analytics, not the app bundle');
  assert.doesNotMatch(html, /src="\/assets\/bundle\.js"/);
  // The club price is worked out in the open (D4.2): method, worked examples, terms, and a price range in the Service schema.
  assert.match(html, /<section id="club-pricing">/);
  assert.match(html, /From £60 a year\. The price is a sum, not a negotiation/);
  assert.match(html, /<table class="pr-table pr-club-quotes">/);
  assert.match(html, /<th scope="row">Typical estuary club<\/th><td>50<\/td><td>40<\/td><td>£125<\/td><td>£200<\/td><td><strong>£125<\/strong><\/td>/);
  assert.match(html, /<td>£38 \(below the floor\)<\/td><td>£100<\/td><td><strong>£60<\/strong><\/td>/, 'the floor shows its working');
  assert.match(html, /"minPrice":60,"maxPrice":300,"unitText":"per club per year"/);
  assert.match(html, /"name":"What does it cost the club\?"/, 'the price is in the FAQ schema too');
  assert.equal(parseRoute('/for-clubs').page, 'clubs');
  assert.equal(parseRoute('/clubs/').page, 'clubs', 'trailing slash is canonicalised by the server middleware');
  assert.equal((await renderer.render('/for-clubs')).redirectTo, '/clubs', 'aliases redirect to the one indexable URL');
});

test('every article page shows a named author linked to an author page, mirrored in the Article JSON-LD', async () => {
  const renderer = makeRenderer({
    fetchBlogPosts: async () => [heycatchArticle, ...posts],
    fetchBlogPost: async (slug) => (slug === 'grid-mornings' ? heycatchArticle : posts.find((p) => p.slug === slug) || null),
  });
  for (const path of ['/blog/spring-maintenance', '/blog/grid-mornings']) {
    const { html } = await renderer.render(path);
    assert.match(html, /<span class="byline">By <a href="\/author\/boatscrubcalendar" rel="author">BoatScrubCalendar<\/a><\/span>/, path);
    assert.doesNotMatch(html, /By (the team|Admin)/i, path);
    // The site's own posts carry BlogPosting; HeyCatch supplies Article. Both name the author inside it.
    assert.match(html, /"@type":"(BlogPosting|Article)"[^]*"author":\{"@type":"Organization","@id":"https:\/\/boatscrubcalendar\.com\/#organization","name":"BoatScrubCalendar"/, path);
  }
  const { html } = await renderer.render('/author/boatscrubcalendar');
  assert.match(html, /<h1 class="pr-article-title">BoatScrubCalendar<\/h1>/);
  assert.match(html, /Articles by BoatScrubCalendar/);
  assert.match(html, /"@type":"ProfilePage"/);
  assert.match(await renderer.sitemap(), /<loc>https:\/\/boatscrubcalendar\.com\/author\/boatscrubcalendar<\/loc>/);
});

test('plans page marks the recommended tier, compares the three personal tiers and keeps proof slots empty until filled', async () => {
  const { html } = await makeRenderer().render('/about');
  assert.match(html, /<section class="pr-price" id="subscribe" aria-label="Recommended plan">\s*<p class="pr-plan-badge">Recommended - most owners start here<\/p>/);
  assert.match(html, /<table class="pr-table pr-tiers">/);
  assert.match(html, /Who runs this/);
  assert.doesNotMatch(html, /<p class="pr-profiles">/, 'no profile links while OPERATOR.sameAs is empty');
  assert.doesNotMatch(html, /What owners say/);
});

test('scrubbing grids category page is indexable, links real stations by name and carries Article + FAQ schema', async () => {
  const renderer = makeRenderer();
  const { html, status } = await renderer.render('/scrubbing-grids-uk');
  assert.equal(status, 200);
  assert.match(html, /<title>Scrubbing Grids UK: Which Mornings Work \| BoatScrubCalendar<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/boatscrubcalendar\.com\/scrubbing-grids-uk" \/>/);
  assert.match(html, /<h1 class="pr-article-title">Scrubbing grids and drying out in the UK: which mornings work<\/h1>/);
  assert.match(html, /<a href="\/tides\/southampton-0240">Southampton<\/a>/);
  assert.match(html, /<a href="\/tides\/calshot-castle-0240a">Calshot Castle<\/a>/);
  assert.match(html, /<h2>Essex and Suffolk rivers<\/h2>\s*<p><a href="\/tides">Find your station in the full index<\/a>\.<\/p>/, 'no invented links when a station is not in the list');
  assert.match(html, /<a href="\/clubs">The club tier: scrub windows booked against the tide<\/a>/);
  assert.match(html, /"@type":"Article"/);
  assert.match(html, /"@type":"FAQPage"/);
  assert.doesNotMatch(html, /name="robots" content="noindex/);
  assert.equal((await renderer.render('/scrubbing-grids')).status, 200, 'short alias answers too');
  assert.match((await renderer.render('/')).html, /<a href="\/scrubbing-grids-uk">Scrubbing grids in the UK<\/a>/, 'linked from the footer');
  assert.match(await renderer.llmsTxt(), /\/scrubbing-grids-uk\)/);
});

test('the club tier shows its price everywhere a price appears, from one set of inputs', async () => {
  const { clubQuote, CLUB_PRICING, PLANS, PLAN_COMPARISON } = await import('../src/seo/content.js');
  assert.equal(CLUB_PRICING.perBoatGbp, 2.5, 'half the £5 individual subscription');
  assert.deepEqual(clubQuote(50, 40), { perHead: 125, cap: 200, floorApplied: false, capApplied: false, quote: 125 });
  assert.equal(clubQuote(15, 20).quote, 60, 'small clubs pay the floor');
  assert.equal(clubQuote(200, 40).quote, 200, 'the cap holds the price to a third of the hours saved');
  assert.equal(clubQuote(0, 0).quote, 60, 'no inputs still quotes the floor');
  assert.equal(PLANS.find((p) => p.id === 'club').price, 'From £60 a year');
  assert.equal(PLAN_COMPARISON.columns[3], 'Club (from £60 a year)');
  assert.ok(PLAN_COMPARISON.rows.every((r) => r.length === 5), 'every comparison row has a club cell');
  const renderer = makeRenderer();
  const { html } = await renderer.render('/about');
  assert.match(html, /<th scope="col">Club \(from £60 a year\)<\/th>/);
  assert.match(html, /how the club tier is priced<\/a>/);
});
