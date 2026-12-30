// Marketing/content constants shared by the server-side renderer and the React app.
// Keep copy here plain and in the owner's own vocabulary (grid, posts, dry out, flood).

export const PRICING = {
  subscriberPriceGbp: 5,
  // The subscription covers 365 days from purchase (see users.subscription_period_end).
  billingPeriod: 'year',
  priceLabel: '£5 a year',
  periodLine: 'Billed once a year: £5 covers 365 days from the day you subscribe. No monthly plan, no auto-renew surprises.',
  guaranteeLine: 'Cancel any time. The free 7-day official tide view stays free for everyone - subscribe only if you want the full year.',
  anchorLine: 'One morning on the grid costs a fraction of a club pressure scrub - and the calendar tells you which mornings those are.',
  paymentProcessor: 'Stripe',
};

export const CONTACT_EMAIL = 'hello@boatscrubcalendar.com';

// Product screenshot used in the hero, on the plans page and in the empty-calendar state.
export const PRODUCT_SHOT = {
  src: '/images/scrubbing-calendar-southampton-800.png',
  srcset: '/images/scrubbing-calendar-southampton-800.png 1248w, /images/scrubbing-calendar-southampton-1600.png 2496w',
  webpSrcset: '/images/scrubbing-calendar-southampton-800.webp 1248w, /images/scrubbing-calendar-southampton-1600.webp 2496w',
  sizes: '(max-width: 760px) 100vw, 720px',
  width: 1248,
  height: 1189,
  alt: 'The monthly tide calendar for Southampton with the 06:30-09:00 scrubbing mornings highlighted by a green marker, showing high and low water times and heights for every day of November',
};

// Who runs this, and the author of the site's own articles (HeyCatch articles carry their own byline).
// The name, photo, bio and profile links render the "Who runs this" block, the /author/<slug> page,
// the byline under each article and the Person node in the article JSON-LD. Nothing invented renders
// while `name` is empty: the byline falls back to the organisation and /author/* answers 404.
// TODO(owner): add your first name and role, a photo URL, one line on your own boat (the audit's
// example: "built and run by [name], who keeps a bilge-keel boat on a drying mooring"), a line or two
// of experience, and the profiles you actually run (LinkedIn or X). Only claim what is true.
export const OPERATOR = {
  name: '',
  slug: 'editor', // becomes /author/editor; change to your name, e.g. 'jane-smith'
  role: 'Builds and runs BoatScrubCalendar',
  photoUrl: '',
  story: '',
  // Experience the author page lists: what you do, how long you have done it, what else you wrote.
  experience: [],
  // Public profiles for Person.sameAs. Only profiles this person runs.
  sameAs: [],
  email: CONTACT_EMAIL,
};

// Who every article is attributed to (SEO audit finding a_byline: a named author on every piece).
// The named operator once OPERATOR.name is set; until then the organisation itself, under its own
// author page at /author/boatscrubcalendar, so no article is ever published by nobody.
const slugOf = (value = '') => String(value).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
export const ORG_AUTHOR_SLUG = 'boatscrubcalendar';
export const siteAuthor = () => (OPERATOR.name
  ? { name: OPERATOR.name, slug: slugOf(OPERATOR.slug || OPERATOR.name), path: `/author/${slugOf(OPERATOR.slug || OPERATOR.name)}`, isPerson: true }
  : { name: 'BoatScrubCalendar', slug: ORG_AUTHOR_SLUG, path: `/author/${ORG_AUTHOR_SLUG}`, isPerson: false });

// The business identity behind the site: Organization JSON-LD on every page. One spelling of the
// name everywhere (SITE_NAME), no abbreviations or variants.
// TODO(owner): list 3+ company profiles the business actually owns for sameAs: LinkedIn, GitHub, X,
// YouTube, or directories such as Crunchbase or G2. Nothing renders in sameAs while the list is empty.
export const ORGANIZATION = {
  // TODO(owner): three or more profiles the business runs (Facebook page, LinkedIn, X, YouTube, a
  // directory listing). Organization.sameAs renders nothing until this has entries (a_sameas).
  sameAs: [],
};

// How the articles are made (SEO audit finding a_author_diversity: disclose the AI-assisted process
// and name the human who reviews each piece). Rendered under every article and on the author pages.
// TODO(owner): put your name in OPERATOR.name; until then the note names the role, not a person.
export const EDITORIAL_PROCESS = {
  heading: 'How this article was made',
  text: (reviewer) =>
    `Drafted with AI writing tools from UKHO Admiralty tide predictions and the sources linked in the text, then checked, edited and approved by ${reviewer} before publishing. Tide times quoted are worked examples: check the station page for your own date.`,
};
export const editorialReviewer = () => OPERATOR.name || 'the BoatScrubCalendar editor';

// The date the site's own page copy (home, tide index, station template, plans, comparisons, datasets)
// last changed. The sitemap reports it as <lastmod> for those pages instead of the current date, so a
// deploy that touches no copy does not look like hundreds of fresh pages in one week. Bump it when you
// change copy in this file or in src/seo/render.js.
export const CONTENT_LAST_UPDATED = '2026-12-30';

// Named user testimonials (website audit D3.2). Leave empty until real quotes are collected; nothing
// renders while empty. Ask early subscribers and one pilot club for a one-line quote with first name,
// club or boat type and a specific outcome, e.g.
//   { quote: 'Found four scrub mornings at Southampton in March, booked the grid same day', name: 'Jane', boatOrClub: 'Bilge-keeler, Hamble', photoUrl: '' }
// Three real quotes render as "What owners say" between pricing and the club pitch on the home page
// and under the Subscribers tier on /about.
export const TESTIMONIALS = [];

// Club proof. Set `count` and/or list `clubs` once real clubs publish scrub windows here.
// Shape: { count: 2, clubs: [{ name: 'Example Sailing Club', url: '/account' }] }
export const CLUB_PROOF = { count: 0, clubs: [] };

export const CLUB_PITCH = 'Most clubs still ration their scrubbing posts by email and a diary in the clubhouse. A member asks for a morning and someone checks the book. The slots that line up with a good tide go to whoever asked first. BoatScrubCalendar replaces that. The club publishes its scrub windows against the real tide. Members see which mornings are free and book them. The admin stops being the diary.';

// Comparison pages. Facts about competitors come from their public pages at the time of writing;
// keep the claims narrow and date them in the page footer.
export const COMPARISONS = {
  easytide: {
    slug: 'easytide',
    competitor: 'EasyTide',
    competitorFull: 'ADMIRALTY EasyTide (UK Hydrographic Office)',
    title: 'BoatScrubCalendar vs EasyTide',
    summary: 'EasyTide is the UK Hydrographic Office’s own tide lookup: official predictions for the next 7 days at any UK port, found through a map. BoatScrubCalendar uses the same Admiralty data and turns it into a planner: a monthly calendar with the mornings that suit a scrub on the grid flagged, plus club booking and reminders.',
    rows: [
      ['What it is', 'Raw 7-day tide lookup', 'Tide calendar and scrubbing-day planner'],
      ['Tide data', 'Official Admiralty predictions', 'Official Admiralty predictions for 7 days free; the full year for subscribers; harmonic estimates beyond that, marked as approximate'],
      ['Finds scrubbing mornings (HW 06:30-09:00)', 'No', 'Yes, flagged on every month'],
      ['Monthly calendar view', 'No, 7 days at a time', 'Yes'],
      ['Per-station pages you can bookmark', 'Map search', '608 pages, one per UK station'],
      ['Club scrub-window booking', 'No', 'Yes, for sailing clubs'],
      ['Maintenance reminders by email', 'No', 'Yes, with a free account'],
      ['Price', 'Free', 'Free for 7-day official tides and the planner; £5 a year for year-long official data and the PDF booklet'],
    ],
    faqs: [
      ['Is BoatScrubCalendar as accurate as EasyTide?', 'For the next 7 days both show the same official UK Hydrographic Office predictions. Beyond 7 days BoatScrubCalendar shows harmonic estimates clearly marked as approximate, and subscribers get official predictions for the whole year.'],
      ['Why not just use EasyTide?', 'If you only want tomorrow’s high water, EasyTide is fine. If you want to see at a glance which mornings this month and next will let you float on, dry out and scrub before the afternoon flood, that is what BoatScrubCalendar is for.'],
      ['Can I cancel?', 'Yes. The subscription is £5 a year, billed once. Cancel any time and the free 7-day view stays free.'],
    ],
  },
  neaps: {
    slug: 'neaps',
    competitor: 'Neaps',
    competitorFull: 'Neaps (tides, waves and weather day planner)',
    title: 'BoatScrubCalendar vs Neaps',
    summary: 'Neaps is a day planner for time on the water: tides, waves and weather for a chosen port, sold per port at £2.50 or £5 a month. BoatScrubCalendar is a maintenance planner: it finds the mornings when high water sits in the scrubbing window so you can dry out on the grid, and one £5-a-year subscription covers your home port and your club.',
    rows: [
      ['What it is', 'Day-on-the-water planner (tides, waves, weather)', 'Tide calendar and scrubbing-day planner'],
      ['Finds scrubbing mornings (HW 06:30-09:00)', 'No', 'Yes, flagged on every month'],
      ['Billing', 'Per port, per month (£2.50 for 7 days ahead, £5 for 30 days ahead, as published)', 'One subscription, £5 a year, home port and club included'],
      ['Free tier', 'Yes', 'Yes: 7-day official tides, monthly harmonic calendar and the scrubbing day finder'],
      ['Tide data', 'Admiralty and NOAA', 'UK Hydrographic Office Admiralty predictions'],
      ['Club scrub-window booking', 'No', 'Yes, for sailing clubs'],
      ['Maintenance log and reminders', 'No', 'Yes, with a free account'],
      ['Weather and waves', 'Yes', 'Short-range weather on the calendar; no wave model'],
    ],
    faqs: [
      ['Which is cheaper?', 'For one port, BoatScrubCalendar’s £5 a year is less than one month of Neaps’ 30-day tier at its published £5 per port per month. If you want wave forecasts, Neaps offers something BoatScrubCalendar does not.'],
      ['Is the tide data official?', 'The next 7 days are official UK Hydrographic Office predictions. Beyond that BoatScrubCalendar shows harmonic estimates marked as approximate; subscribers get official predictions for the whole year.'],
      ['Can I cancel?', 'Yes. The subscription is £5 a year, billed once. Cancel any time and the free 7-day view stays free.'],
    ],
  },
};

// Positioning. The job to be done is finding the mornings a boat can be scrubbed off, not reading
// tide tables: tide apps show every high water, BoatScrubCalendar flags the ones in the 06:30-09:00
// scrubbing window. Vocabulary is the owner's own: float on, grid, posts, dry out, ebb, flood, antifoul.
export const POSITIONING = {
  kicker: 'For UK boat owners who scrub their own hull.',
  headline: 'Find the mornings you can scrub off.',
  tagline: 'A tide table shows every high water. BoatScrubCalendar flags the mornings you can float on, dry out and scrub before the afternoon flood.',
  subhead: 'Every UK Admiralty tide station, a monthly calendar, and a green marker on each morning with a high water between 06:30 and 09:00. Float on at the top of the tide, dry out on the grid or posts through the ebb, and be scrubbed and antifouled before the flood returns.',
  proofPoints: [
    'Official UK Hydrographic Office predictions for the next 7 days, free, no sign-in.',
    'Scrubbing mornings flagged for the whole month, not just the next tide.',
    'Clubs publish their scrub windows against the real tide and members book them.',
  ],
  differentiator: 'Neaps and EasyTide show the tides. Neither flags a scrubbing morning. BoatScrubCalendar does, for every UK station.',
  // Who this is not for (website audit D2.B, brief fit): one line under the lede on the home page.
  notFor: 'If you pay a yard to lift out, or your boat is not on a UK station, a tide table will do - this calendar is for owners who dry out and scrub their own hull.',
  // The answer to "will this still be here next season?" (website audit D1.4): the data outlives the site.
  openData: { text: 'Your scrub-window data stays open', linkText: 'see the datasets', href: '/datasets/' },
};

// Home page FAQ (also emitted as FAQPage JSON-LD). The last question answers the abandonment worry the
// audience raises about tools that died: the data is open and the station API is public.
export const HOME_FAQ = [
  ['What is the best tide for scrubbing a boat?', 'Most owners want a high water around 06:30 to 09:00. The boat goes on the grid or posts at the top of the tide and dries out through the morning ebb. It is scrubbed and antifouled before the flood returns in the afternoon. Spring tides give more time and a bigger drop.'],
  ['Is the tide data official?', 'The first 7 days come directly from the UK Hydrographic Office Admiralty Tidal API. Beyond that the calendar shows harmonic estimates, clearly marked as approximate. Subscribers get official Admiralty predictions for the whole year.'],
  ['Will this still be here next season?', 'The scrub-window data is published as open JSON and CSV datasets under /datasets/, and the station API is public, so the calendar outlives the website. If the site ever closed, the datasets and the station list would still be there to download, and a year’s subscription is £5, so there is no large prepayment at risk.'],
  ['Which ports are covered?', 'Every standard and secondary port in the Admiralty UK station list, from Aberdeen to Plymouth. See the full station index at /tides.'],
  ['What does it cost?', 'The 7-day official tide view, the monthly harmonic calendar and the scrubbing day finder are free, with no card and no sign-in. A subscription is £5 a year, billed once. It buys official Admiralty predictions across the whole year and a PDF tide booklet. Cancel any time.'],
  ['How is this different from EasyTide or Neaps?', 'EasyTide is a 7-day tide lookup. Neaps is a per-port day planner billed monthly. BoatScrubCalendar is a scrubbing planner with a monthly calendar, flagged scrubbing mornings and club booking, on one yearly subscription.'],
];

// Price strip shown on the home page: the category convention is a visible price and a checkout path.
// Club tier pricing, worked out in the open (website audit D4.2: the one tier without a visible price).
// Three inputs a treasurer can check: a per-boat rate at half the individual subscription, a floor
// that covers the support a small club still needs, and a cap so the club keeps most of the volunteer
// hours the booking saves. clubQuote() is the one place the sum lives; the page, the plans card, the
// comparison table and the structured data all read from it. Change the inputs here, nowhere else.
export const CLUB_PRICING = {
  perBoatGbp: PRICING.subscriberPriceGbp / 2, // £2.50 per boat that dries out in a season
  floorGbp: 60, // the smallest club still gets a page, a calendar and support
  volunteerHourGbp: 15, // the lower bound of what a club would pay for the admin hours
  shareOfSaving: 1 / 3, // the club keeps two thirds of the hours saved
  introSeasons: 1, // first season at the floor price in return for a named quote
  examples: [
    { label: 'Small river club', boats: 15, hoursSaved: 20 },
    { label: 'Typical estuary club', boats: 50, hoursSaved: 40 },
    { label: 'Large harbour club', boats: 120, hoursSaved: 60 },
  ],
};

/** The annual club price for `boats` drying boats and `hoursSaved` volunteer admin hours a season. */
export const clubQuote = (boats, hoursSaved) => {
  const perHead = Math.round(CLUB_PRICING.perBoatGbp * Number(boats || 0));
  const cap = Math.round(Number(hoursSaved || 0) * CLUB_PRICING.volunteerHourGbp * CLUB_PRICING.shareOfSaving);
  const quote = Math.max(CLUB_PRICING.floorGbp, Math.min(perHead, cap || perHead));
  return { perHead, cap, floorApplied: perHead < CLUB_PRICING.floorGbp, capApplied: cap > 0 && cap < perHead, quote };
};
export const CLUB_PRICE_FROM_LABEL = `From £${CLUB_PRICING.floorGbp} a year`;

export const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '£0',
    period: 'No card, no sign-in',
    points: ['Official Admiralty tides for the next 7 days', 'Monthly calendar with the scrubbing mornings flagged', 'Every UK tide station'],
    ctaLabel: 'Choose your tide station',
    ctaHref: '/tides',
  },
  {
    id: 'subscriber',
    name: 'Subscriber',
    price: PRICING.priceLabel,
    period: 'Billed once. Cancel any time.',
    points: ['Official Admiralty tides for the whole year at your home port', 'Scrubbing day finder across all 365 days', 'PDF tide booklet for your port'],
    ctaLabel: `Subscribe - ${PRICING.priceLabel}`,
    ctaHref: '/account#subscribe',
    featured: true,
    badge: 'Recommended - most owners start here',
  },
  {
    id: 'club',
    name: 'Sailing clubs',
    price: CLUB_PRICE_FROM_LABEL,
    period: `£${CLUB_PRICING.perBoatGbp.toFixed(2)} per boat that dries out, quote by email`,
    points: ['Publish scrub windows aligned to the tide', 'Members book posts or grid slots online', 'Admin approves, the diary retires'],
    ctaLabel: 'How the club tier works',
    ctaHref: '/clubs',
  },
];

// Feature comparison under the plans (website audit D4.B): the three personal tiers side by side.
// Values are plain words or ticks; the club column is the club licence, priced on /clubs.
export const PLAN_COMPARISON = {
  columns: ['Guest', 'Signed-in (free)', `Subscriber (${PRICING.priceLabel})`, `Club (from £${CLUB_PRICING.floorGbp} a year)`],
  rows: [
    ['Official Admiralty tides', 'Next 7 days', 'Next 7 days', 'Whole year', 'Next 7 days for every member'],
    ['Monthly calendar with scrubbing mornings flagged', 'Yes', 'Yes', 'Yes, all 365 days', 'Yes, at the club\'s home station'],
    ['Every UK tide station', 'Yes', 'Yes', 'Yes', 'Yes'],
    ['Home port saved across devices', 'This browser only', 'Yes', 'Yes', 'Yes'],
    ['Maintenance log and email reminders', 'No', 'Yes', 'Yes', 'Yes, for every member'],
    ['Book club scrub windows', 'No', 'Yes', 'Yes', 'Publish them, approve bookings'],
    ['PDF tide booklet for your port', 'No', 'No', 'Yes', 'No'],
    ['Card needed', 'No', 'No', 'Once a year, by Stripe', 'One invoice a year'],
  ],
};

// User proof (website audit D3.1): a subscriber or owner count once there is one worth stating.
// Nothing renders while `count` is 0. Shape: { count: 120, noun: 'owners' } renders "120 owners use it".
// TODO(owner): set the real count from the admin dashboard once it is worth printing.
export const USER_PROOF = { count: 0, noun: 'owners' };

// Category landing page /scrubbing-grids-uk (website audit D5.3): scrubbing grids and drying out in the
// UK, which mornings work, linking the top Solent and East Coast stations and the club tier.
// Stations are matched by name against the live Admiralty list at render time, so nothing links to a
// station that does not exist.
export const SCRUBBING_GRIDS_PAGE = {
  path: '/scrubbing-grids-uk',
  title: 'Scrubbing grids and drying out in the UK: which mornings work',
  headline: 'Scrubbing grids and drying out in the UK: which mornings work',
  lead: 'A scrubbing grid, a pair of posts or a firm drying berth lets you clean and antifoul the hull between two tides without paying a yard to lift out. The whole job turns on one thing: a high water between about 06:30 and 09:00, so you float on at the top of the tide, dry out through the morning ebb, and float off on the afternoon flood. This page explains how to find those mornings at any UK station.',
  sections: [
    ['What a scrubbing grid is', 'A grid is a flat, level platform of baulks or concrete beside a wall or piles, on which a keelboat can take the ground upright. Posts are a pair of vertical piles the boat lies against while her keel sits on the hard. Many sailing clubs own one or the other and ration the good mornings among members. A drying berth or firm beach does the same job for a bilge-keeler or a boat with legs.'],
    ['Why the morning high water matters', 'The boat goes on at the top of the tide and the ebb leaves her high and dry for two to three hours either side of low water. With a high water at 07:30, low water falls around 13:45 and you are back afloat by late afternoon in daylight. A midday high water puts you on the ground as the light goes. A 05:00 high water means scrubbing by torchlight. The 06:30 to 09:00 window is the one that fits a working day.'],
    ['Springs or neaps', 'Spring tides give a bigger range: more time dried out and a firmer, drier grid. Neaps may not leave the grid dry at all. Look for a spring sequence with a morning high water and take the middle day of it. The calendar marks the spring and neap days next to each date so you can see which green mornings sit on springs.'],
    ['How to find the mornings at your port', 'Open your home port in the calendar. Every morning with a high water between 06:30 and 09:00 carries a green marker. The next 7 days use official UK Hydrographic Office Admiralty predictions and are free; later dates use harmonic estimates marked as approximate, or the official year for subscribers. Book the grid for a green morning on springs, and check the forecast the week before.'],
    ['Booking a club grid', 'Most clubs still ration their posts by email and the clubhouse diary. A club on BoatScrubCalendar publishes its scrub windows against the real tide, members see which green mornings are free and book them online, and the admin approves. If your club is not on it yet, the club tier is set up by one exchange of emails.'],
  ],
  // Station names matched (case-insensitive prefix) against the live list; whichever exist are linked.
  solent: ['Southampton', 'Calshot Castle', 'Portsmouth', 'Cowes', 'Lymington', 'Bembridge', 'Chichester Harbour', 'Hamble', 'Bursledon'],
  eastCoast: ['Harwich', 'Burnham-on-Crouch', 'Brightlingsea', 'Maldon', 'Woodbridge', 'Pin Mill', 'Walton-on-the-Naze', 'Bradwell', 'West Mersea', 'Leigh-on-Sea'],
  faqs: [
    ['How long do I get on the grid?', 'Roughly two to three hours either side of low water on a spring tide, less on neaps. Go on at high water, start scrubbing as soon as the hull is clear, and be finished before the flood reaches the keel.'],
    ['Can I scrub on a beach instead of a grid?', 'Yes, if the beach is firm, flat and the boat can take the ground safely: bilge-keelers, boats with legs and lifting keels do it regularly. The tide rule is the same: a morning high water on springs.'],
    ['Is a scrub between tides as good as a yard lift-out?', 'For a pressure wash and a coat of antifoul, yes. A lift-out is the right choice for work that needs the boat ashore for days, such as osmosis treatment or a new cutless bearing.'],
    ['Which UK ports have scrubbing grids?', 'Most sailing clubs on drying harbours have a grid or posts, from the Solent and Chichester Harbour round to the Essex and Suffolk rivers, the Bristol Channel, the Mersey and the Forth. Ask your club, then find the mornings for the nearest tide station in the calendar.'],
  ],
};

// The /clubs page: tide-aligned scrub-window booking for sailing clubs.
export const CLUBS_PAGE = {
  title: 'Scrub window booking for sailing clubs',
  headline: 'Publish your club’s scrub windows against the real tide.',
  lead: 'Race software plans racing and a static page lists the trolley or grid rules. Neither knows which mornings the tide allows. BoatScrubCalendar does. The club publishes its scrubbing posts or grid, the calendar finds the mornings with a high water between 06:30 and 09:00, and members book those mornings online.',
  problemHeading: 'How most clubs ration the posts today',
  problem: CLUB_PITCH,
  steps: [
    ['Register the club and its posts or grid', 'A club administrator creates the club, sets how many boats the posts or grid take at once, and names the home tide station.'],
    ['Publish scrub windows on the right mornings', 'The calendar shows the mornings with a high water in the scrubbing window. The admin publishes windows on those dates with a capacity and a scrub duration.'],
    ['Members book, the admin approves', 'Members sign in, see which mornings are free, and book a place. The admin approves or declines, and everyone gets the confirmation by email.'],
  ],
  memberHeading: 'What members see',
  memberPoints: [
    'The monthly tide calendar for the club’s station with the scrubbing mornings flagged.',
    'The club’s published scrub windows, how many places are left, and a book button.',
    'Their own bookings and a maintenance log with email reminders.',
  ],
  adminHeading: 'What the admin stops doing',
  adminPoints: [
    'Reading the tide tables for members who ask “when can I scrub?”.',
    'Keeping the diary in the clubhouse and answering the same emails each spring.',
    'Working out who asked first for the only good morning in March.',
  ],
  pricingHeading: 'What it costs, and how the price is worked out',
  pricing: `From £${CLUB_PRICING.floorGbp} a year. The price is a sum, not a negotiation, so you can run it before you write to us. Members book on their free accounts; nothing is charged per booking.`,
  pricingMethod: [
    `£${CLUB_PRICING.perBoatGbp.toFixed(2)} a year for each boat that dries out at the club in a season: half the £${PRICING.subscriberPriceGbp} individual subscription, because a club licence covers everyone at once.`,
    `A floor of £${CLUB_PRICING.floorGbp} a year: the smallest club still gets its own page, calendar and support.`,
    `A cap at a third of what the booking saves: count the volunteer hours a season spent taking grid bookings by phone, text and clipboard, value them at £${CLUB_PRICING.volunteerHourGbp} an hour, and the club keeps two thirds of that saving.`,
  ],
  pricingExamplesCaption: 'Worked examples. Your quote uses your own boat count and your own estimate of the hours.',
  pricingTerms: 'Every member gets a signed-in account, one invoice a year, and the club can stop at the end of any season.',
  pricingIntro: `First season at the floor price, £${CLUB_PRICING.floorGbp}, for any club that gives us a named quote for this site in return.`,
  faqs: [
    ['Does the club need its own tide data?', 'No. The club picks its home tide station and BoatScrubCalendar supplies the UK Hydrographic Office predictions. The scrubbing mornings are flagged automatically.'],
    ['Can the admin publish a window on any date?', 'Yes. The calendar highlights the mornings with a high water between 06:30 and 09:00, but the admin can publish a window on any date and set its own start time, duration and capacity.'],
    ['How do members join the club on the site?', 'A member creates a free account and requests to join the club, or the admin sends an invite by email. The admin approves requests from the club dashboard.'],
    ['What does it cost the club?', `From £${CLUB_PRICING.floorGbp} a year, worked out as £${CLUB_PRICING.perBoatGbp.toFixed(2)} for each boat that dries out at the club in a season, with a floor of £${CLUB_PRICING.floorGbp} and a cap at a third of the volunteer hours the booking saves. A club of 50 drying boats pays £${clubQuote(50, 40).quote} a year. Email the boat count and you get the quote with its working within two days.`],
    ['What does it cost members?', 'Nothing. Booking a club scrub window works on a free account. The £5-a-year subscription is a separate, optional upgrade for year-long official tides and the PDF booklet.'],
    ['We already use race-planning software. Does this replace it?', 'No. Race software schedules racing; BoatScrubCalendar schedules time on the grid or posts around the tide. The two sit side by side.'],
  ],
  ctaHeading: 'Set up your club',
  ctaLine: 'Email us with how many boats use your grid or posts in a season and roughly how many hours a year go on taking bookings. You get a quote showing its working within two days, and setting up takes one exchange of emails.',
};
