import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHeyCatchBlog,
  extractTableOfContents,
  insertTableOfContents,
  isRtlLanguage,
  sanitizeArticleHtml,
} from '../src/blog/heycatch.js';
import { structurePlan, varyStructure, statementHeading } from '../src/blog/variety.js';

const article = (overrides = {}) => ({
  id: 'a1',
  slug: 'best-tide-for-scrubbing',
  title: 'Best tide for scrubbing',
  meta_description: 'Which tide to pick.',
  published: '2026-10-14',
  updated: '2026-10-20',
  read_time: 6,
  keywords: ['tides'],
  featured_image: '',
  language: 'en',
  published_at: '2026-10-14T08:00:00Z',
  updated_at: '2026-10-20T09:00:00Z',
  hero_image_url: '',
  ...overrides,
});

const jsonResponse = (status, body, headers = {}) => ({
  status,
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  json: async () => body,
});

const quiet = { warn() {}, error() {} };

test('sanitiser keeps article structure and h2 ids, drops scripts and handlers', () => {
  const dirty = '<h2 id="intro" onclick="x()">Intro</h2><script>alert(1)</script><p>Hi <a href="javascript:evil()">x</a> <a href="https://e.com">ok</a></p><style>p{}</style><iframe src="x"></iframe><table><tr><th>a</th><td>b</td></tr></table><blockquote>q</blockquote><code>c</code>';
  const clean = sanitizeArticleHtml(dirty);
  assert.match(clean, /<h2 id="intro">Intro<\/h2>/);
  assert.doesNotMatch(clean, /onclick|<script|<style|<iframe|javascript:/);
  assert.match(clean, /<a href="https:\/\/e.com" rel="noopener noreferrer">ok<\/a>/);
  assert.match(clean, /<table>/);
  assert.match(clean, /<blockquote>q<\/blockquote><code>c<\/code>/);
});

test('table of contents lists h2 ids in order, skipping Key takeaways and faq', () => {
  const html = '<h2>Key takeaways</h2><ul><li>a</li></ul><h2 id="why-it-matters">Why it &amp; matters</h2><p>x</p><h2 id="how-to">How to</h2><h2 id="faq">FAQ</h2><h3>Q?</h3>';
  assert.deepEqual(extractTableOfContents(html), [
    { id: 'why-it-matters', text: 'Why it & matters' },
    { id: 'how-to', text: 'How to' },
  ]);
  const withToc = insertTableOfContents(html);
  const tocIndex = withToc.indexOf('<nav class="blog-toc"');
  assert.ok(tocIndex > withToc.indexOf('</ul>'), 'TOC sits after the Key takeaways list');
  assert.ok(tocIndex < withToc.indexOf('<h2 id="why-it-matters">'), 'TOC sits before the body');
  assert.match(withToc, /<a href="#why-it-matters">Why it &amp; matters<\/a>/);
  assert.doesNotMatch(withToc, /href="#faq"/);
});

test('table of contents goes above content when there are no takeaways, and is omitted with no ids', () => {
  const noTakeaways = '<p>Intro</p><h2 id="one">One</h2>';
  assert.ok(insertTableOfContents(noTakeaways).startsWith('<nav class="blog-toc"'));
  const noIds = '<h2>Key takeaways</h2><ul><li>a</li></ul><p>body</p>';
  assert.equal(insertTableOfContents(noIds), noIds);
});

test('rtl detection', () => {
  assert.equal(isRtlLanguage('ar'), true);
  assert.equal(isRtlLanguage('he-IL'), true);
  assert.equal(isRtlLanguage('en'), false);
});

test('list follows total across pages, sends the key as a query parameter only, and caches', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: new URL(url), init });
    const offset = Number(new URL(url).searchParams.get('offset'));
    const page = offset === 0
      ? Array.from({ length: 50 }, (_, i) => article({ id: `p${i}`, slug: `post-${i}` }))
      : [article({ id: 'last', slug: 'post-50' })];
    return jsonResponse(200, { articles: page, total: 51, limit: 50, offset });
  };
  const blog = createHeyCatchBlog({ apiKey: 'hck_lv_test', fetch: fetchImpl, logger: quiet });
  const list = await blog.listArticles();
  assert.equal(list.length, 51);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url.searchParams.get('key'), 'hck_lv_test');
  assert.equal(calls[0].url.searchParams.get('limit'), '50');
  assert.equal(calls[1].url.searchParams.get('offset'), '50');
  assert.equal(calls[0].init.headers.Authorization, undefined);
  assert.equal(list[0].source, 'heycatch');
  assert.equal(list[0].readTime, 6);
  assert.equal(list[0].excerpt, '');
  await blog.listArticles();
  assert.equal(calls.length, 2, 'second call served from cache');
});

test('article is sanitised, carries a table of contents, jsonLd and rtl direction; 404 yields null', async () => {
  const fetchImpl = async (url) => {
    if (url.includes('/articles/missing')) return jsonResponse(404, { error: 'not found' });
    return jsonResponse(200, {
      article: article({
        slug: 'arabic', language: 'ar',
        content_html: '<h2>Key takeaways</h2><ul><li>t</li></ul><h2 id="body">Body<script>x</script></h2><p>p</p><h2 id="faq">FAQ</h2>',
        jsonLd: { '@type': 'Article', headline: 'x' },
      }),
    });
  };
  const blog = createHeyCatchBlog({ apiKey: 'hck_lv_test', fetch: fetchImpl, logger: quiet });
  const a = await blog.getArticle('arabic');
  assert.equal(a.dir, 'rtl');
  assert.doesNotMatch(a.contentHtml, /<script/);
  assert.match(a.contentHtml, /blog-toc/);
  assert.deepEqual(a.tableOfContents, [{ id: 'body', text: 'Body' }]);
  assert.deepEqual(a.jsonLd, { '@type': 'Article', headline: 'x' });
  assert.equal(await blog.getArticle('missing'), null);
});

test('errors never throw: 401/403/timeouts give an empty list, stale content is kept after a failure', async () => {
  let mode = 'ok';
  const fetchImpl = async () => {
    if (mode === 'ok') return jsonResponse(200, { articles: [article()], total: 1, limit: 50, offset: 0 });
    if (mode === '403') return jsonResponse(403, { error: 'revoked' });
    throw new Error('network down');
  };
  const blog = createHeyCatchBlog({ apiKey: 'hck_lv_test', fetch: fetchImpl, logger: quiet, ttlMs: 1 });
  assert.equal((await blog.listArticles()).length, 1);
  await new Promise((r) => setTimeout(r, 5));
  mode = 'throw';
  assert.equal((await blog.listArticles()).length, 1, 'last good content survives a failure');
  const fresh = createHeyCatchBlog({ apiKey: 'hck_lv_test', fetch: async () => jsonResponse(401, { hint: 'sdk key' }), logger: quiet });
  assert.deepEqual(await fresh.listArticles(), []);
  const noKey = createHeyCatchBlog({ apiKey: '', logger: quiet });
  assert.deepEqual(await noKey.listArticles(), []);
  assert.equal(await noKey.getArticle('x'), null);
});

test('editorial overrides replace EasyTide references in the Hayling article', async () => {
  const { applyArticleOverrides } = await import('../src/blog/overrides.js');
  const raw = '<ul><li>Use the UKHO EasyTide Chichester Harbour entrance station for Hayling, not Portsmouth, whose predictions can be tens of minutes out.</li></ul>'
    + '<p>The quickest official answer comes from the UKHO\'s own <a href="https://easytide.admiralty.co.uk/">EasyTide predictions for Hayling Island</a>, which are free and based on Admiralty tidal harmonic constants. Pick the station.</p>'
    + '<p>The Admiralty publishes predictions covering the full year, so you can pencil scrub days months ahead (<a href="https://easytide.admiralty.co.uk/">EasyTide</a>). More.</p>'
    + '<p>EasyTide gives you the official predictions but makes you click day by day. Imray stays.</p>'
    + '<p>New sentence citing <a href="https://easytide.admiralty.co.uk/">EasyTide</a> again and plain EasyTide too.</p>';
  const out = applyArticleOverrides('tide-times-hayling-scrub-launch-planning', raw);
  assert.doesNotMatch(out, /easytide/i);
  assert.match(out, /Chichester Harbour entrance station in the BoatScrubCalendar tidal calendar/);
  assert.match(out, /<a href="\/tides">BoatScrubCalendar tidal calendar<\/a>, which is free to use and derived from official UKHO Admiralty tidal data\./);
  assert.match(out, /derived from UKHO Admiralty predictions, covers the full year for subscribers/);
  assert.match(out, /A day-by-day tide lookup gives you the official predictions/);
  assert.match(out, /Imray stays\./);
  assert.equal(applyArticleOverrides('some-other-slug', raw), raw);
});

test('429 is retried once after Retry-After', async () => {
  let n = 0;
  const fetchImpl = async () => {
    n += 1;
    if (n === 1) return jsonResponse(429, {}, { 'retry-after': '0' });
    return jsonResponse(200, { articles: [article()], total: 1, limit: 50, offset: 0 });
  };
  const blog = createHeyCatchBlog({ apiKey: 'hck_lv_test', fetch: fetchImpl, logger: quiet });
  assert.equal((await blog.listArticles()).length, 1);
  assert.equal(n, 2);
});

test('the autumn lay-up article is re-issued while the stored body still carries the original standfirst', async () => {
  const { applyArticleOverrides } = await import('../src/blog/overrides.js');
  const slug = 'batten-down-autumn-boat-maintenance-for-the-winter-ahead';
  const original = '<header><h1>Batten Down</h1><p>The sea is warmer than it has ever been, and your hull has had five months of the best growing conditions in living memory.</p></header><p>There is a particular kind of quiet…</p>';
  const out = applyArticleOverrides(slug, original);
  assert.notEqual(out, original);
  assert.doesNotMatch(out, /<h1/, 'the page supplies the only h1');
  assert.match(out, /^<p class="standfirst"/, 'opens with the direct answer');
  const opening = out.match(/<p class="standfirst"[^>]*>([^<]+)<\/p>/)[1].trim().split(/\s+/).length;
  assert.ok(opening >= 40 && opening <= 60, `opening paragraph is ${opening} words`);
  assert.ok((out.match(/<h2[^>]*>[^<]*\?<\/h2>/g) || []).length >= 5, 'several subheadings are questions');
  assert.match(out, /<section class="article-sources"/, 'sources sit in the body, not a footer');
  assert.doesNotMatch(out, /<footer/);
  const hosts = new Set((out.match(/href="https:\/\/[^"]+/g) || []).map((h) => new URL(h.slice(6)).hostname));
  assert.ok(hosts.size >= 2, 'cites at least two independent sources');
  const text = out.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z"“])/).map((s) => s.trim().split(/\s+/).length).filter((n) => n > 1);
  const avg = sentences.reduce((a, b) => a + b, 0) / sentences.length;
  assert.ok(avg >= 10 && avg <= 25, `average sentence length ${avg.toFixed(1)}`);
  assert.ok(text.split(' ').length > 800, 'well over 800 words');

  // Edited at source (marker gone): the stored body is served as-is.
  const edited = '<p>Rewritten by the owner.</p>';
  assert.equal(applyArticleOverrides(slug, edited), edited);
});

test('a HeyCatch article opens with its answer-first standfirst, class intact, ahead of Key takeaways', async () => {
  const slug = 'tide-tables-burnham-on-sea';
  const fetchImpl = async () => jsonResponse(200, {
    article: article({
      id: 'b1',
      slug,
      content_html: '<h2 id="key-takeaways">Key takeaways</h2><ul><li>Two high waters per tide.</li></ul><p>Burnham-on-Sea tide tables need reading differently.</p><h2 id="range">Range</h2><p>Body.</p>',
    }),
  });
  const blog = createHeyCatchBlog({ apiKey: 'hck_lv_test', fetch: fetchImpl, logger: quiet });
  const got = await blog.getArticle(slug);
  assert.match(got.contentHtml, /^<p class="standfirst">Burnham-on-Sea tide tables often show two high waters per tide/);
  // The structure plan may keep the list at the top, move it to the end as "In short", or drop it.
  const plan = structurePlan(slug);
  if (plan.takeaways === 'top') assert.ok(got.contentHtml.indexOf('class="standfirst"') < got.contentHtml.indexOf('Key takeaways'));
  else if (plan.takeaways === 'end') assert.match(got.contentHtml, /<h2 id="in-short">In short<\/h2>/);
  else assert.doesNotMatch(got.contentHtml, /Key takeaways/);
  assert.equal((got.contentHtml.match(/standfirst/g) || []).length, 1);
});

test('archived articles fill in what the live API lacks, and the live copy wins per slug', async () => {
  const archive = [
    { id: 'a1', slug: 'grid-mornings', title: 'Archived title', meta_description: 'old', published_at: '2026-10-01T00:00:00Z', content_html: '<h2>Key takeaways</h2><ul><li>Old</li></ul><p>Archived body</p>' },
    { id: 'a2', slug: 'only-in-archive', title: 'Only in the archive', meta_description: 'A piece the API no longer has.', published_at: '2026-09-01T00:00:00Z', read_time: 4, content_html: '<h2>Key takeaways</h2><ul><li>Point</li></ul><h2>Section</h2><p>Body <script>alert(1)</script></p>' },
  ];
  const live = { id: 'h1', slug: 'grid-mornings', title: 'Live title', meta_description: 'new', published_at: '2026-10-20T00:00:00Z', content_html: '<p>Live body</p>' };
  const fetchImpl = async (url) => {
    if (url.includes('/articles/grid-mornings')) return jsonResponse(200, { article: live });
    if (url.includes('/articles/only-in-archive')) return jsonResponse(404, { code: 'NOT_FOUND' });
    return jsonResponse(200, { articles: [live], total: 1 });
  };
  const blog = createHeyCatchBlog({ apiKey: 'hck_lv_test', fetch: fetchImpl, logger: quiet, archive });
  const list = await blog.listArticles();
  assert.deepEqual(list.map((a) => [a.slug, a.title, a.source]), [['grid-mornings', 'Live title', 'heycatch'], ['only-in-archive', 'Only in the archive', 'heycatch']]);
  assert.equal(await blog.countArticles(), 2);
  assert.equal((await blog.getArticle('grid-mornings')).title, 'Live title');
  const archived = await blog.getArticle('only-in-archive');
  assert.equal(archived.title, 'Only in the archive');
  assert.equal(archived.readTime, 4);
  assert.doesNotMatch(archived.contentHtml, /<script/, 'archived HTML is sanitised like live HTML');
  assert.equal(await blog.getArticle('missing-everywhere'), null);

  // No key at all: the archive still serves.
  const offline = createHeyCatchBlog({ apiKey: '', logger: quiet, archive });
  assert.equal((await offline.listArticles()).length, 2);
  assert.equal((await offline.getArticle('grid-mornings')).title, 'Archived title');
});

test('loadArticleArchive reads the committed backup and skips what is not an article', async () => {
  const { loadArticleArchive } = await import('../src/blog/archive.js');
  const articles = loadArticleArchive(new URL('../content/heycatch-articles-backup', import.meta.url).pathname, { logger: quiet });
  assert.equal(articles.length, 23);
  assert.ok(articles.every((a) => a.slug && a.title && a.content_html));
  assert.ok(articles.some((a) => a.slug === 'what-is-a-scrubbing-grid'));
  assert.deepEqual(loadArticleArchive('/nonexistent/dir'), []);

  // A real archived article goes through the same pipeline as a live one: answer first, TOC, JSON-LD.
  const blog = createHeyCatchBlog({ apiKey: '', logger: quiet, archive: articles });
  const grid = await blog.getArticle('what-is-a-scrubbing-grid');
  assert.equal(grid.source, 'heycatch');
  assert.match(grid.contentHtml, /^<p class="standfirst">/);
  if (structurePlan('what-is-a-scrubbing-grid').toc !== 'none') assert.match(grid.contentHtml, /class="blog-toc/);
  assert.equal(grid.jsonLd['@type'], 'BlogPosting');
  assert.equal((await blog.listArticles()).length, 23);
});

const TEMPLATE = '<h2>Key takeaways</h2><ul><li>One.</li></ul><h2 id="a">What is a tidal grid?</h2><p>A.</p><h2 id="b">How do you book a slot?</h2><p>B.</p><h2 id="c">How does the tide curve affect it?</h2><p>C.</p><h2 id="faq">FAQ</h2><h3>Is it safe?</h3><p>Yes.</p><h3>How long?</h3><p>Hours.</p>';
const slugWith = (want) => {
  for (let i = 0; i < 5000; i++) {
    const slug = `piece-${i}`;
    const plan = structurePlan(slug);
    if (Object.entries(want).every(([k, v]) => plan[k] === v)) return slug;
  }
  throw new Error('no slug matches');
};

test('the structure plan varies the corpus: takeaways, FAQ position and heading shape differ by slug', () => {
  const shapes = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((s) => JSON.stringify(structurePlan(`slug-${s}`))));
  assert.ok(shapes.size >= 4, 'eight slugs give at least four different shapes');
  assert.deepEqual(structurePlan('same'), structurePlan('same'), 'a slug always gets the same shape');

  const top = varyStructure(slugWith({ takeaways: 'top', faq: 'end', headings: 'questions' }), TEMPLATE);
  assert.equal(top, TEMPLATE, 'the original shape survives for part of the corpus');

  const dropped = varyStructure(slugWith({ takeaways: 'drop', faq: 'fold', headings: 'statements' }), TEMPLATE);
  assert.doesNotMatch(dropped, /Key takeaways/);
  assert.doesNotMatch(dropped, /<h2[^>]*>FAQ<\/h2>/, 'folded questions lose the FAQ heading');
  assert.match(dropped, /<p><strong>Is it safe\?<\/strong> Yes\.<\/p>/, 'the questions and answers stay on the page');
  assert.match(dropped, /<h2 id="a">A tidal grid<\/h2>/);
  assert.match(dropped, /<h2 id="b">How to book a slot<\/h2>/);
  assert.match(dropped, /<h2 id="c">How the tide curve affects it<\/h2>/);
  assert.doesNotMatch(dropped, /<h2[^>]*>[^<]*\?<\/h2>/, 'no question-shaped h2 remains');

  const ended = varyStructure(slugWith({ takeaways: 'end', faq: 'mid' }), TEMPLATE);
  assert.match(ended, /<h2 id="in-short">In short<\/h2><ul><li>One\.<\/li><\/ul>$/, 'takeaways close the piece as In short');
  const faqAt = ended.indexOf('Questions owners ask at this point');
  assert.ok(faqAt > ended.indexOf('id="b"') && faqAt < ended.indexOf('id="c"'), 'the questions sit after the second section');
  assert.equal((ended.match(/<li>One\.<\/li>/g) || []).length, 1, 'nothing is duplicated');

  const own = '<p class="standfirst">Own piece.</p><h2>Why does it matter?</h2><p>Because.</p>';
  assert.equal(varyStructure(slugWith({ headings: 'statements' }), own), own, 'hand-written pieces without the template blocks are left alone');
});

test('question headings become statements only where the rewrite is grammatical', () => {
  assert.equal(statementHeading('What does the Greenock tide calendar tell you?'), 'What the Greenock tide calendar tells you');
  assert.equal(statementHeading('Why does Poole Harbour have a double high water?'), 'Why Poole Harbour has a double high water');
  assert.equal(statementHeading('How accurate are tide predictions?'), 'How accurate tide predictions are');
  assert.equal(statementHeading('Which tide tools cover Greenock?'), 'The tide tools that cover Greenock');
  assert.equal(statementHeading('What is chart datum and how is it set?'), 'What is chart datum and how is it set?', 'unmatched headings stay as they are');
});

test('the table of contents never sits ahead of the standfirst', () => {
  const html = '<p class="standfirst">Answer first.</p><p>Intro.</p><h2 id="one">One</h2><p>x</p>';
  const out = insertTableOfContents(html, { style: 'inline' });
  assert.ok(out.startsWith('<p class="standfirst">Answer first.</p>'));
  assert.match(out, /blog-toc-inline/);
  assert.equal(insertTableOfContents(html, { style: 'none' }), html);
});
