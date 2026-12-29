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
// TODO(owner): add your name, a photo URL, one paragraph on why you built this for your own boat,
// a line or two of experience, and the profiles you actually run (LinkedIn, GitHub, X).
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
  sameAs: [],
};

// The date the site's own page copy (home, tide index, station template, plans, comparisons, datasets)
// last changed. The sitemap reports it as <lastmod> for those pages instead of the current date, so a
// deploy that touches no copy does not look like hundreds of fresh pages in one week. Bump it when you
// change copy in this file or in src/seo/render.js.
export const CONTENT_LAST_UPDATED = '2026-12-06';

// Named user testimonials. Leave empty until real quotes are collected; nothing renders while empty.
// Shape: { quote: 'picked two grid mornings at X in March, both dry-outs worked', name: 'First name', boatOrClub: 'Boat or club', photoUrl: '' }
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
};

// Price strip shown on the home page: the category convention is a visible price and a checkout path.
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
  },
  {
    id: 'club',
    name: 'Sailing clubs',
    price: 'Set up by email',
    period: 'No fixed club price yet',
    points: ['Publish scrub windows aligned to the tide', 'Members book posts or grid slots online', 'Admin approves, the diary retires'],
    ctaLabel: 'How the club tier works',
    ctaHref: '/clubs',
  },
];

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
  pricingHeading: 'What it costs',
  pricing: 'There is no fixed club price yet. Clubs are set up by email: tell us how many posts or grid slots you have and roughly how many members scrub off, and we will set the club up with you. Members use their free accounts to book.',
  faqs: [
    ['Does the club need its own tide data?', 'No. The club picks its home tide station and BoatScrubCalendar supplies the UK Hydrographic Office predictions. The scrubbing mornings are flagged automatically.'],
    ['Can the admin publish a window on any date?', 'Yes. The calendar highlights the mornings with a high water between 06:30 and 09:00, but the admin can publish a window on any date and set its own start time, duration and capacity.'],
    ['How do members join the club on the site?', 'A member creates a free account and requests to join the club, or the admin sends an invite by email. The admin approves requests from the club dashboard.'],
    ['What does it cost members?', 'Nothing. Booking a club scrub window works on a free account. The £5-a-year subscription is a separate, optional upgrade for year-long official tides and the PDF booklet.'],
    ['We already use race-planning software. Does this replace it?', 'No. Race software schedules racing; BoatScrubCalendar schedules time on the grid or posts around the tide. The two sit side by side.'],
  ],
  ctaHeading: 'Set up your club',
  ctaLine: 'Email us with the number of posts or grid slots and a rough member count. Setting up takes one exchange of emails.',
};
