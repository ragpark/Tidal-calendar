// Editorial overrides applied to article HTML before it is sanitised and rendered.
//
// HeyCatch articles are read live and the blog key is read-only, and the site's own articles live
// in the database, so wording changes that cannot (yet) be made at source live here, keyed by slug.
// Two rule shapes:
//   [find, replace]            `find` is a string (replaced everywhere) or a RegExp.
//   { when, replaceWith }      the whole article body is replaced by `replaceWith` while the stored
//                              body still contains `when` (a string or RegExp). Once the article is
//                              edited at source and the marker is gone, the rule stops applying.
// Keep the list short and remove a slug's rules once the article has been corrected at source.

import { readFileSync } from 'node:fs';

const articleFile = (name) => readFileSync(new URL(`./articles/${name}`, import.meta.url), 'utf8');

export const ARTICLE_OVERRIDES = {
  // SEO audit, December 2026: the autumn lay-up article re-issued with a 54-word direct answer up
  // front, question headings, sentences of 10-25 words, paragraphs that name their subject, and the
  // sources moved from a <footer> (which crawlers skip as boilerplate) into the article body with
  // inline citations. Applies while the stored body still carries the original standfirst.
  'batten-down-autumn-boat-maintenance-for-the-winter-ahead': [
    {
      when: 'your hull has had five months of the best growing conditions in living memory',
      replaceWith: articleFile('batten-down-autumn-boat-maintenance-for-the-winter-ahead.html'),
    },
  ],
  'tide-times-hayling-scrub-launch-planning': [
    [
      'Use the UKHO EasyTide Chichester Harbour entrance station for Hayling, not Portsmouth, whose predictions can be tens of minutes out.',
      'Use the Chichester Harbour entrance station in the BoatScrubCalendar tidal calendar for Hayling, not Portsmouth, whose predictions can be tens of minutes out.',
    ],
    [
      /The quickest official answer comes from the UKHO's own <a href="https:\/\/easytide\.admiralty\.co\.uk\/?"[^>]*>EasyTide predictions for Hayling Island<\/a>, which are free and based on Admiralty tidal harmonic constants\./,
      'The quickest answer comes from the <a href="/tides">BoatScrubCalendar tidal calendar</a>, which is free to use and derived from official UKHO Admiralty tidal data.',
    ],
    [
      /The Admiralty publishes predictions covering the full year, so you can pencil scrub days months ahead \(<a href="https:\/\/easytide\.admiralty\.co\.uk\/?"[^>]*>EasyTide<\/a>\)\./,
      'The BoatScrubCalendar tidal calendar, derived from UKHO Admiralty predictions, covers the full year for subscribers, so you can pencil scrub days months ahead (<a href="/about">see plans</a>).',
    ],
    [
      'EasyTide gives you the official predictions but makes you click day by day.',
      'A day-by-day tide lookup gives you the official predictions but makes you click through one date at a time.',
    ],
    // Catch-alls in case the article is regenerated with the same references in new sentences.
    [/<a href="https:\/\/easytide\.admiralty\.co\.uk\/?"[^>]*>[^<]*<\/a>/g, '<a href="/tides">BoatScrubCalendar tidal calendar</a>'],
    [/UKHO EasyTide/g, 'BoatScrubCalendar tidal calendar'],
    [/\bEasyTide\b/g, 'the BoatScrubCalendar tidal calendar'],
  ],
};

export const applyArticleOverrides = (slug, html = '') => {
  const rules = ARTICLE_OVERRIDES[slug];
  if (!rules || !html) return html;
  let out = String(html);
  for (const rule of rules) {
    if (Array.isArray(rule)) {
      const [find, replace] = rule;
      if (find instanceof RegExp) out = out.replace(find, replace);
      else out = out.split(find).join(replace);
      continue;
    }
    const matches = rule.when instanceof RegExp ? rule.when.test(out) : out.includes(rule.when);
    if (matches) out = rule.replaceWith;
  }
  return out;
};
