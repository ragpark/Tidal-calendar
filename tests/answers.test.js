import test from 'node:test';
import assert from 'node:assert/strict';
import { ARTICLE_ANSWERS, answerFirst, countWords, hasAnswer } from '../src/blog/answers.js';

const quiet = { warn: () => {}, info: () => {}, error: () => {} };

// Pages named by the SEO audit (g_answer_first), plus the site's other known articles.
const AUDITED_SLUGS = [
  'boat-maintenance-log-book-template',
  'tide-tables-sheerness-hull-scrubbing',
  'mersea-tide-times-strood-scrubbing-windows',
  'clean-boat-hull-in-water',
  'tide-tables-burnham-on-sea',
  'spring-tides-happen-when-sun-moon-earth-align',
  'tide-times-for-plymouth',
  'tide-times-hayling-scrub-launch-planning',
  'batten-down-autumn-boat-maintenance-for-the-winter-ahead',
  'know-your-waters-hull-fouling-around-the-uk-and-when-to-scrub',
  'keep-it-clean-keep-it-longer-scrubbing-off-and-the-circular-economy',
  'spring-sail-boat-maintenance-in-the-uk',
];

test('every article the audit named has an answer-first standfirst on file', () => {
  for (const slug of AUDITED_SLUGS) assert.ok(hasAnswer(slug), `missing answer for ${slug}`);
});

test('every answer is a direct statement of 40-60 words', () => {
  for (const [slug, answer] of Object.entries(ARTICLE_ANSWERS)) {
    const words = countWords(answer);
    assert.ok(words >= 40 && words <= 60, `${slug}: ${words} words`);
    assert.doesNotMatch(answer, /^(Many people|Have you ever|In this (article|guide|post)|Welcome)/i, `${slug} opens with warm-up, not the answer`);
    assert.doesNotMatch(answer, /<[^>]+>/, `${slug} contains markup`);
    assert.match(answer, /[.!?]$/, `${slug} does not end in a full stop`);
  }
});

test('the answer becomes the first paragraph, ahead of Key takeaways and any intro', () => {
  const slug = 'tide-tables-burnham-on-sea';
  const stored = '<h2>Key takeaways</h2><ul><li>Burnham-on-Sea tide tables often show two high waters per tide.</li></ul><p>Burnham-on-Sea tide tables need reading differently from most ports.</p>';
  const out = answerFirst(slug, stored, { logger: quiet });
  assert.ok(out.startsWith(`<p class="standfirst">${ARTICLE_ANSWERS[slug]}</p>`), 'standfirst leads');
  assert.ok(out.endsWith(stored), 'the stored article follows, untouched');
});

test('an article that already opens with its answer is left alone', () => {
  const slug = 'batten-down-autumn-boat-maintenance-for-the-winter-ahead';
  const stored = `<p class="standfirst" style="font-size: 1.15rem;">${ARTICLE_ANSWERS[slug]}</p>\n<p>A British marina goes quiet in the second half of September.</p>`;
  assert.equal(answerFirst(slug, stored, { logger: quiet }), stored);
  assert.equal((answerFirst(slug, answerFirst(slug, '<p>Body</p>', { logger: quiet }), { logger: quiet }).match(/standfirst/g) || []).length, 1, 'never doubled');
});

test('an article with no answer on file renders as stored and warns once', () => {
  const warnings = [];
  const logger = { ...quiet, warn: (m) => warnings.push(m) };
  const stored = '<p>Hello</p>';
  assert.equal(answerFirst('some-future-article', stored, { logger }), stored);
  assert.equal(answerFirst('some-future-article', stored, { logger }), stored);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /some-future-article/);
});
