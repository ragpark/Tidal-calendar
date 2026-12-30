// Archived HeyCatch articles. The HeyCatch project that held the blog was deleted on 2026-12-30;
// these are the last copies of each article as the API returned them (content/heycatch-articles-
// backup/<slug>.json, shape { article: {...} }). The HeyCatch client serves them through the same
// normalise, sanitise and answer-first pipeline as a live article, and a live article with the
// same slug always wins, so re-importing the pieces into HeyCatch needs no code change.
import { readdirSync, readFileSync } from 'fs';
import path from 'path';

/**
 * Load every archived article from a directory of JSON files. Missing directory: empty list.
 * @returns {Array<object>} raw API-shaped article objects, newest first
 */
export const loadArticleArchive = (dir, { logger = console } = {}) => {
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  } catch {
    return [];
  }
  const articles = [];
  for (const file of files) {
    try {
      const parsed = JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
      const a = parsed?.article || parsed;
      if (a && a.slug && a.title && typeof a.content_html === 'string') articles.push(a);
      else logger.warn(`Article archive: ${file} is not an article; skipped.`);
    } catch (err) {
      logger.warn(`Article archive: ${file} could not be read: ${err.message}`);
    }
  }
  return articles.sort((x, y) => String(y.published_at || y.published || '').localeCompare(String(x.published_at || x.published || '')));
};
