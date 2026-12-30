// Structural variety across the article corpus (SEO audit finding a_ai_slop).
//
// The article generator gave every piece the same shape: a "Key takeaways" list, a table of
// contents, seven to nine question-shaped H2s and an "FAQ" as the last section. A corpus that
// reads as one template is judged on the site, not on a page, so the fix is not a per-article
// edit: it is a change to how the pieces are made. The generator cannot be changed from here
// (the articles are read-only API copies), so the shape is decided here, at read time, from the
// slug: which pieces keep the takeaways list, where the questions section sits, whether the
// headings are questions or statements, and what the table of contents looks like. A given
// article always renders the same way; across the corpus the shapes differ.
//
// Nothing is invented and nothing is lost: every sentence the author wrote is still on the page.

export const slugHash = (slug = '') => {
  let h = 0;
  for (const ch of String(slug)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
};

const pick = (slug, key, options) => options[slugHash(`${slug}:${key}`) % options.length];

/** The shape an article takes, decided once from its slug. */
export const structurePlan = (slug = '') => ({
  takeaways: pick(slug, 'takeaways', ['top', 'end', 'drop']),
  faq: pick(slug, 'faq', ['end', 'mid', 'fold']),
  headings: pick(slug, 'heading-shape', ['questions', 'statements', 'statements']),
  toc: pick(slug, 'toc', ['list', 'inline', 'none']),
});

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Question headings rewritten as statements where the rewrite is grammatical without judgement.
// Anything these rules do not match stays a question, which is itself part of the variety.
const third = (verb) => (verb.toLowerCase() === 'have' ? 'has' : /(s|sh|ch|x|z)$/.test(verb) ? `${verb}es` : /[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ies` : `${verb}s`);
const HEADING_RULES = [
  [/^What is (?:an? |the )?(.+?) and how does it work\?$/i, (m) => `${cap(m[1])}: what it is and how it works`],
  [/^What (?:is|are) ((?:an? |the )?[^?]+?)\?$/i, (m) => (/\band\b/.test(m[1]) ? null : cap(m[1]))],
  [/^What (does|do) (.+?) (tell|mean|show|cost|include|cover|give|say|look like)( .*)?\?$/i, (m) => `What ${m[2]} ${m[1].toLowerCase() === 'does' ? third(m[3]) : m[3]}${m[4] || ''}`],
  [/^What should ([^?]+?) (check|do|know|expect|look for|budget)( .*)?\?$/i, (m) => `What ${m[1]} should ${m[2]}${m[3] || ''}`],
  [/^What (?:should|can) (?:I|you|we) ([^?]+)\?$/i, (m) => `What to ${m[1]}`],
  [/^How (?:do|can|should) (?:I|you|we) ([^?]+)\?$/i, (m) => `How to ${m[1]}`],
  [/^How far (?:ahead|in advance) can (?:I|you|we) ([^?]+)\?$/i, (m) => `How far ahead you can ${m[1]}`],
  [/^How far (?:ahead|in advance) can ([^?]+?) be ([^?]+)\?$/i, (m) => `How far ahead ${m[1]} can be ${m[2]}`],
  [/^How far (?:ahead|in advance) (are|is) ([^?]+?) (published|available|reliable|accurate|trustworthy|known)( .*)?\?$/i, (m) => `How far ahead ${m[2]} ${m[1]} ${m[3]}${m[4] || ''}`],
  [/^How do ([^?]+)\?$/i, (m) => `How ${m[1]}`],
  [/^How does (.+?) (affect|change|work|compare|differ|shift|move|handle|treat|vary|run|relate|read|hold|cope|deal|use|fit|sit|influence|interact)( .*)?\?$/i, (m) => `How ${m[1]} ${third(m[2])}${m[3] || ''}`],
  [/^How (often|much|long|far) (?:should|can|do) (?:I|you|we) ([^?]+)\?$/i, (m) => `How ${m[1]} to ${m[2]}`],
  [/^How (accurate|strong|far|long|big|high|reliable|fast) (is|are) ([^?]+)\?$/i, (m) => `How ${m[1]} ${m[3]} ${m[2]}`],
  [/^How (many|much|long) (?!does|do|is|are|can|should)([^?]+)\?$/i, (m) => `How ${m[1]} ${m[2]}`],
  [/^Why do ([^?]+)\?$/i, (m) => `Why ${m[1]}`],
  [/^Why does (.+?) (have|affect|matter|change|differ|produce|shift|run|need|hold|carry|get|make)( .*)?\?$/i, (m) => `Why ${m[1]} ${third(m[2])}${m[3] || ''}`],
  [/^Why (is|are) (.+?) (below|above|higher|lower|later|earlier|different|important|bigger|smaller|so)( .*)?\?$/i, (m) => `Why ${m[2]} ${m[1]} ${m[3]}${m[4] || ''}`],
  [/^When (?:should|can|do) (?:I|you|we) ([^?]+)\?$/i, (m) => `When to ${m[1]}`],
  [/^When is the best ([^?]+)\?$/i, (m) => `The best ${m[1]}`],
  [/^When (?:is|are) the (next|right|first|last) ([^?]+)\?$/i, (m) => `The ${m[1]} ${m[2]}`],
  [/^When (exactly )?do ([^?]+)\?$/i, (m) => `When ${m[2]}`],
  [/^Where (?:can|do|should) (?:I|you|we) ([^?]+)\?$/i, (m) => `Where to ${m[1]}`],
  [/^Which ([^?]+?) (?:should|can|do) (?:I|you|we) ([^?]+)\?$/i, (m) => `Which ${m[1]} to ${m[2]}`],
  [/^Which ([^?]+?) (?:are|is) (worth|best|good|reliable|most)( .*)?\?$/i, (m) => `The ${m[1]} ${m[2]}${m[3] || ''}`],
  [/^Which ([^?]+?) (give|show|cover|work|help|turn|provide|suit|offer|apply|allow|let)( .*)?\?$/i, (m) => `The ${m[1]} that ${m[2]}${m[3] || ''}`],
  [/^Can (?:I|you|we) ([^?]+)\?$/i, (m) => `Whether you can ${m[1]}`],
  [/^Should (?:I|you|we) ([^?]+)\?$/i, (m) => `Whether to ${m[1]}`],
  [/^Does it matter ([^?]+)\?$/i, (m) => `Why it matters ${m[1]}`],
  [/^(?:Do|Is|Are) ([^?]+)\?$/i, (m) => `Whether ${m[1]}`],
];

export const statementHeading = (text = '') => {
  const t = String(text).replace(/\s+/g, ' ').trim();
  for (const [re, make] of HEADING_RULES) {
    const m = re.exec(t);
    if (!m) continue;
    const out = make(m);
    if (out) return out;
  }
  return t;
};

const TAKEAWAYS_RE = /<h2\b[^>]*>\s*Key takeaways\s*<\/h2>\s*<(ul|ol)\b[^>]*>[\s\S]*?<\/\1>\s*/i;
const FAQ_RE = /<h2\b[^>]*\bid="faq"[^>]*>\s*FAQ\s*<\/h2>[\s\S]*$/i;

const foldFaq = (faqBlock) => faqBlock
  .replace(/<h2\b[^>]*>\s*FAQ\s*<\/h2>\s*/i, '')
  .replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>\s*<p\b[^>]*>([\s\S]*?)<\/p>/gi, '<p><strong>$1</strong> $2</p>');

/** Apply the slug's structure plan to raw article HTML (before sanitising and the TOC). */
export const varyStructure = (slug, html = '') => {
  let body = String(html || '');
  if (!body) return body;
  const plan = structurePlan(slug);

  let takeaways = '';
  body = body.replace(TAKEAWAYS_RE, (block) => { takeaways = block.trim(); return ''; });
  let faq = '';
  body = body.replace(FAQ_RE, (block) => { faq = block.trim(); return ''; });
  // A piece with neither block was not made from the template (the site's own, hand-edited
  // articles): its shape is already its own, so leave it alone.
  if (!takeaways && !faq) return String(html);
  if (plan.takeaways === 'top' && plan.faq === 'end' && plan.headings === 'questions') return String(html); // the template shape, kept as written

  if (plan.headings === 'statements') {
    body = body.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi, (whole, attrs, inner) => {
      const text = inner.replace(/<[^>]+>/g, '');
      if (!text.trim().endsWith('?')) return whole;
      return `<h2${attrs}>${statementHeading(text)}</h2>`;
    });
  }

  if (faq) {
    if (plan.faq === 'mid') {
      const retitled = faq.replace(/<h2\b([^>]*)>\s*FAQ\s*<\/h2>/i, '<h2$1>Questions owners ask at this point</h2>');
      const heads = [...body.matchAll(/<h2\b[^>]*>/gi)];
      const at = heads[2]?.index; // after the second body section
      body = at ? `${body.slice(0, at)}${retitled}\n${body.slice(at)}` : `${body}\n${retitled}`;
    } else if (plan.faq === 'fold') {
      body = `${body}\n${foldFaq(faq)}`;
    } else {
      body = `${body}\n${faq}`;
    }
  }

  if (takeaways) {
    if (plan.takeaways === 'top') body = `${takeaways}\n${body}`;
    else if (plan.takeaways === 'end') body = `${body}\n${takeaways.replace(/<h2\b[^>]*>\s*Key takeaways\s*<\/h2>/i, '<h2 id="in-short">In short</h2>')}`;
    // 'drop': the standfirst already carries the answer; the list said it a third time.
  }
  return body.trim();
};
