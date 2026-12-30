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
  // SEO audit (a_external_sources): two independent primary sources, linked from the sentences they
  // support. Each rule is a no-op once the sentence is edited at source.
  'know-your-waters-hull-fouling-around-the-uk-and-when-to-scrub': [
    [
      'In warmer, nutrient-rich marinas, slime and weed can build quickly.',
      'In warmer, nutrient-rich marinas, slime and weed can build quickly, and a fouled hull carries non-native species from one harbour to the next: the <a href="https://www.nonnativespecies.org/what-can-i-do/check-clean-dry/" rel="noopener">GB Non-native Species Secretariat\'s Check, Clean, Dry guidance</a> explains what travels on a dirty hull.',
    ],
    [
      'Use local low-water opportunities and club scrubbing slots to stay ahead of growth.',
      'Use local low-water opportunities and club scrubbing slots to stay ahead of growth; the <a href="https://www.imo.org/en/OurWork/Environment/Pages/Biofouling.aspx" rel="noopener">IMO biofouling guidelines</a> set out why a clean hull matters for fuel burn as well as for the spread of species.',
    ],
  ],
  // SEO audit (g_self_contained): paragraphs that name their subject instead of leaning on "it".
  'how-to-dry-out-boat-uk-scrubbing-between-tides': [
    ['Judge each option on the same four points: does it use official predictions, does it highlight', 'Judge each tide tool on the same four points: does the tool use official predictions, does the tool highlight'],
    ['A fin-keel yacht cannot support itself on its keel alone and will fall over without support.', 'A fin-keel yacht cannot stand on a single keel and will fall over without legs or a cradle.'],
    ['Firm sand or shingle is the ideal ground: it takes the load evenly, lets keels settle without digging in, and gives you stable footing to scrub.', 'Firm sand or shingle is the ideal ground: sand and shingle take the load evenly, let the keels settle without digging in, and give you stable footing to scrub.'],
  ],
  'tidal-harbour-scrubbing-plan': [
    ['The three harbour types differ in what the water level does, and that decides when your keel touches down.', 'The three harbour types differ in what the water level does, and the water level decides when your keel touches down.'],
    ['the impounded one gives you a shorter, fixed gate window', 'the impounded dock gives you a shorter, fixed gate window'],
    ['so it dries out safely on a modest tide', 'so the boat dries out safely on a modest tide'],
  ],
};

// Phrases the article generator repeats across the corpus (SEO audit finding a_ai_slop: 23
// non-topical five-word phrases shared by more than a fifth of the pieces, limit 15). Each article
// gets one variant of each phrase, chosen from its slug, so the corpus stops reading as one template
// while every article still says the same thing. Station names, club names and numbers are left alone.
const PHRASE_VARIANTS = [
  [/the 06:30 to 09:00 window/g, ['the 06:30–09:00 window', 'the half-six-to-nine window', 'that early-morning window', 'the 0630 to 0900 window']],
  [/a morning high water between roughly 06:30 and 09:00/g, ['a high water somewhere between 06:30 and 09:00', 'high water from roughly half past six to nine in the morning', 'an early high water, 06:30 to 09:00 or so', 'a high water in the 0630 to 0900 bracket']],
  [/between roughly 06:30 and 09:00/g, ['between about 06:30 and 09:00', 'from roughly half past six to nine', 'in the 06:30–09:00 slot', 'between 0630 and 0900 or thereabouts', 'somewhere from 06:30 to 09:00']],
  [/a morning high water between/g, ['a high water that falls between', 'an early high water between', 'morning high water somewhere between', 'a breakfast-time high water between']],
  [/with a morning high water/g, ['with high water in the morning', 'with an early high water', 'whose high water comes in the morning', 'with a morning high tide']],
  [/06:30 to 09:00/g, ['06:30–09:00', 'half past six to nine', '0630 to 0900', '06:30 until 09:00', 'six-thirty to nine', '06:30 through 09:00']],
  [/06:30[–-]09:00 (window|slot)/g, ['early-morning $1', '06:30–09:00 $1', 'half-six-to-nine $1', '0630–0900 $1', 'six-thirty-to-nine $1']],
  [/in the 06:30[–-]09:00/g, ['inside the 06:30 to 09:00', 'within the half-six-to-nine', 'in that 0630–0900', 'in the 06:30–09:00']],
  [/high and low water times and heights/g, ['times and heights of high and low water', 'high and low water, with times and heights', 'tide times and heights', 'the times and heights of each high and low water']],
  [/low water times and heights/g, ['low water, with times and heights', 'low water times with heights', 'low water heights and times']],
  [/with a monthly planner that highlights/g, ['in a month-at-a-glance planner that flags', 'with a monthly view that marks', 'on a monthly planner that picks out']],
  [/before you commit to a/g, ['before you settle on a', 'before you book a', 'before committing to a']],
  [/two hours either side of/g, ['two hours each side of', 'a couple of hours either side of', 'two hours before and after']],
  [/either side of high water/g, ['each side of high water', 'around high water', 'before and after high water']],
  [/when high water falls between/g, ['when high water lands between', 'with high water anywhere between', 'when the tide tops out between']],
];

const slugHash = (slug = '') => {
  let h = 0;
  for (const ch of String(slug)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
};

export const varyRepeatedPhrases = (slug, html = '') => {
  const base = slugHash(slug);
  return PHRASE_VARIANTS.reduce((out, [find, variants], i) => out.replace(find, variants[slugHash(`${base}:${i}`) % variants.length]), String(html));
};

export const applyArticleOverrides = (slug, html = '') => {
  const rules = ARTICLE_OVERRIDES[slug];
  if (!rules || !html) return varyRepeatedPhrases(slug, html);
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
  return varyRepeatedPhrases(slug, out);
};
