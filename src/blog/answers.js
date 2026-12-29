// Answer-first standfirsts for every article (SEO audit finding g_answer_first).
//
// A model reads the top of an article looking for the answer to the question in its title. Each
// entry below is a direct answer of 40-60 words, written from the article's own key takeaways, and
// is rendered as the article's opening paragraph on the server-rendered page and in the app.
//
// HeyCatch articles arrive with "Key takeaways" first and the answer buried in the body; the site's
// own articles live in the database. Both go through answerFirst() at read time, so the stored
// article is untouched and the standfirst is added once, only while the body does not already
// contain it. When an article is edited at source to open with the same text, the entry here
// becomes a no-op and can be removed.
//
// Add an entry for every new article slug. An article without one renders unchanged and logs a
// warning once per process so the gap is visible.

const WORD_RE = /\S+/g;

export const countWords = (text = '') => (String(text).match(WORD_RE) || []).length;

export const ARTICLE_ANSWERS = {
  // HeyCatch articles
  'shoreham-by-sea-tide-times':
    'The best Shoreham-by-Sea scrubbing window is a spring tide with a morning high water between 06:30 and 09:00. You dry out through the morning ebb, get several hours on the grid or posts either side of low water, and refloat on the afternoon flood. Use the Shoreham station, not Brighton or Littlehampton times.',
  'how-many-neap-tides-in-a-month':
    'Most months have two neap tides, each falling about a week after a spring tide, near the moon\'s first and last quarter. Each neap period lasts three to five days, so you get two neap windows a month. A month can appear to hold three neaps when a calendar boundary splits one neap period in two.',
  'chart-datum-to-ordnance-datum':
    'To convert a tide height from chart datum to Ordnance Datum, subtract your port\'s published offset; to convert back, add it. Chart datum is set per station close to the lowest astronomical tide, while Ordnance Datum (Newlyn) is one fixed national mean sea level, so the offset differs from port to port.',
  'tide-times-calendar-scrubbing-window':
    'A tide times calendar lists each day\'s high and low water times with heights above chart datum. For a scrubbing window, look for a spring tide with a morning high water between 06:30 and 09:00: the boat dries through the ebb and refloats on the afternoon flood. High water slips about 50 minutes later each day.',
  'how-to-dry-out-boat-uk-scrubbing-between-tides':
    'To dry out a boat safely between tides you need a hull that can take the ground, such as a bilge, twin or lifting keel, firm sand or shingle beneath it, and a spring tide with a morning high water between 06:30 and 09:00. That gives roughly two to three hours of exposed hull before the flood returns.',
  'how-much-to-antifoul-a-boat':
    'Antifouling a typical UK yacht yourself costs a few hundred pounds in paint and consumables, around £150 to £210 for a 30 to 35 foot hull. A professional job on the same boat typically costs £1,200 to £2,500. Drying out on a club grid instead of a yard lift-out removes the haul-out and launch fees entirely.',
  'greenock-tide-calendar':
    'A Greenock tide calendar gives daily high and low water times and heights above chart datum. For a scrub on the Clyde, pick a spring tide with a morning high water between 06:30 and 09:00: the biggest range gives the longest drying window on the grid. On neaps a bilge keeler may barely take the ground.',
  'how-accurate-are-tide-predictions':
    'At UK standard ports, tide predictions are usually within 10 to 15 minutes on time and 10 to 20 centimetres on height in normal weather. Secondary ports carry wider errors of roughly 15 to 30 minutes and 20 to 30 centimetres. Weather is the bigger risk: air pressure shifts the water level by about one centimetre per millibar.',
  'tidal-harbour-scrubbing-plan':
    'A tidal harbour is one whose water level rises and falls with the tide, so a bilge-keel boat on a drying mooring sits on the bottom at low water and refloats on the next high. For scrubbing, pick the spring tides first and the date second: springs give the longest windows, while neaps can shrink them to nothing.',
  'what-is-a-scrubbing-grid':
    'A scrubbing grid is a frame of posts or a concrete apron on a tidal foreshore where a boat dries out upright at low water, so you can scrub the hull without a lift-out. Bilge-keel boats settle level unaided; fin-keelers need legs or a cradle. The working window is two to three hours either side of low water.',
  'apogean-spring-tides-scrubbing-schedule':
    'An apogean spring tide happens when the moon is at apogee, its farthest point from Earth, at new or full moon. The range is smaller than a perigean spring, so low water is higher and the hull is exposed for less time. Bilge keelers on firm grids can usually still scrub; marginal berths should wait for the next big spring.',
  'poole-harbour-tidal-flow-chart':
    'A Poole Harbour tidal flow chart shows where the water moves and how fast at each hour of the tide; a tide table gives only times and heights. Cross the entrance bar around the long slack of Poole\'s double high water, never against the stronger ebb, and scrub on a spring morning high water between 06:30 and 09:00.',
  'plymouth-tide-tables-scrubbing-drying-out-windows':
    'Plymouth tide tables give heights above chart datum, so -0.3 m means the water has dropped below datum on a big spring. Plan scrubs on springs, when the range exceeds 6 m, with a morning high water between 06:30 and 09:00. That window lasts two or three consecutive days near each spring, then closes for a fortnight.',
  'tide-tables-chichester-scrub-windows':
    'Chichester tide tables give high and low water times and heights above chart datum, and the range between them decides whether your boat dries out usefully. The classic scrub window is a spring tide with a morning high water between 06:30 and 09:00, leaving two to four hours of exposed hull. Itchenor and Chichester Marina run later than the entrance.',
  'how-often-do-you-antifoul-a-boat':
    'Most UK boats need a full antifoul every one to three years, with two to six scrubs in between to keep fouling down. Your interval depends on four things: hull material, salt or fresh water, how much you sail, and whether the paint is hard or self-eroding. Self-eroding antifoul usually needs renewing every one to two seasons.',
  'boat-maintenance-log-book-template':
    'A boat maintenance log book works best as a template you fill in on the grid at low water, structured around the four UK windows: spring fit-out, midsummer check scrub, autumn lay-up and winter jobs. Split it into a header block, per-scrub columns, per-service columns and engine and through-hull sections, so each entry takes two or three minutes.',
  'tide-tables-sheerness-hull-scrubbing':
    'To plan a hull scrub from Sheerness tide tables, subtract your boat\'s drying height from the predicted low water height to find when the keel touches down. Sheerness\'s 4 to 6 m spring range and the long Thames Estuary stand give roughly two to three and a half hours firm aground. Scrub on springs; neaps suit only quick checks.',
  'mersea-tide-times-strood-scrubbing-windows':
    'Use Mersea tide times from the West Mersea station itself, because high water there lags the Blackwater entrance. The Strood causeway is impassable from about 45 minutes before high water until an hour or more after, longer on springs. A spring low leaves the Mersea hard dry for four to five hours, enough for a full scrub.',
  'clean-boat-hull-in-water':
    'You can clean a boat hull in water by hand for slime, soft weed and waterline stains, using a soft brush or non-grit pad that leaves the antifoul intact. Hard shell and failed antifoul need a drying grid or a haul-out. Most UK marinas ban in-water antifoul removal, sanding and pressure washing, so check with the harbourmaster first.',
  'tide-tables-burnham-on-sea':
    'Burnham-on-Sea tide tables often show two high waters per tide because the Bristol Channel produces a double peak, so your afloat time is longer and the drying window later than a single-peak table suggests. Spring ranges of 12 to 14 m give the longest scrubbing windows; aim for a morning high water between 06:30 and 09:00.',
  'spring-tides-happen-when-sun-moon-earth-align':
    'Spring tides happen at new moon and full moon, every 14 to 15 days, when the sun, moon and Earth line up and their tidal pulls combine to give the biggest range of the month. The name comes from the tide springing forth, not the season. The biggest range usually arrives one or two days after the moon phase.',
  'tide-times-for-plymouth':
    'At Plymouth, a bilge-keeler needs roughly two hours either side of low water on a spring tide to sit safely on a grid or the mud. The best scrubbing days fall two to four days after the biggest springs, when high water lands between 06:30 and 09:00. Exmouth runs about an hour later; Falmouth differs in timing and range.',
  'tide-times-hayling-scrub-launch-planning':
    'For Hayling tide times, use the Chichester Harbour entrance station, not Portsmouth, whose predictions can be tens of minutes out. Aim for a spring tide with a morning high water between 06:30 and 09:00, which gives two to three hours dry on the grid. Chichester\'s double high water stretches that window further than the heights suggest.',

  // The site's own articles (database)
  'spring-sail-boat-maintenance-in-the-uk':
    'Spring boat maintenance in the UK runs from March to May and covers three areas. Inspect the topsides and hull for gelcoat cracks, tired antifoul, anode wear and water ingress. Clean and check the standing rigging, winches, control lines and reefing. Then service the engine filters, belts and impeller, test lights and VHF, and renew flares near expiry.',
  'know-your-waters-hull-fouling-around-the-uk-and-when-to-scrub':
    'Hull fouling is not uniform around the UK. Warm, nutrient-rich marinas grow slime and weed quickly, while colder or higher-energy waters foul more slowly but still throw up barnacle spikes if inspections slip. Scrub when you notice lost speed at normal revs, higher fuel burn or sluggish acceleration, using local low-water windows and club scrubbing slots.',
  // TODO(owner): check this answer against the published article; it was written from the title
  // and subject because the article body is only in the database.
  'keep-it-clean-keep-it-longer-scrubbing-off-and-the-circular-economy':
    'Scrubbing off regularly keeps a hull clean and keeps the boat, its antifoul and its engine in service for longer, which is the circular economy in practice: maintain and reuse rather than replace. A hull cleaned on a drying grid at low water burns less fuel, needs less paint and fewer haul-outs over its working life.',
  // Matches the standfirst in src/blog/articles/batten-down-autumn-boat-maintenance-for-the-winter-ahead.html,
  // so the override and this entry never produce two opening paragraphs.
  'batten-down-autumn-boat-maintenance-for-the-winter-ahead':
    'Autumn boat maintenance in the UK comes down to five jobs. Scrub or lift out by mid-October, while the water is still warm. Fill and treat the fuel tank. Drain every freshwater system before the first frost. Take the sails off, double the mooring lines and ventilate the cabin. Each job is explained below.',
};

const normalise = (text = '') => String(text).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

const warned = new Set();

/**
 * Prepend the article's direct answer as its first paragraph, unless the body already contains it.
 * Returns the body unchanged (and warns once) when no answer is on file for the slug.
 */
export const answerFirst = (slug, html = '', { logger = console } = {}) => {
  const body = String(html || '');
  const answer = ARTICLE_ANSWERS[slug];
  if (!answer) {
    if (slug && !warned.has(slug)) {
      warned.add(slug);
      logger.warn(`[blog] no answer-first standfirst on file for article "${slug}" (src/blog/answers.js); the article opens as stored.`);
    }
    return body;
  }
  if (normalise(body).includes(normalise(answer))) return body;
  return `<p class="standfirst">${answer}</p>\n${body}`;
};

export const hasAnswer = (slug) => Boolean(ARTICLE_ANSWERS[slug]);
