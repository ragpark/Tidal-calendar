// Image metadata for server-rendered pages: intrinsic width/height so every <img> can carry the
// attributes the browser needs to reserve space (no layout shift), and a WebP variant for CDNs that
// convert on the fly. No dependencies: the four common container formats are parsed by hand.

import { readFile } from 'node:fs/promises';
import path from 'node:path';

const MAX_PROBE_BYTES = 256 * 1024;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/** Read width/height from the first bytes of a PNG, GIF, WebP or JPEG. Returns null when unknown. */
export const parseImageSize = (input) => {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buf.length < 10) return null;

  // PNG: 8-byte signature, then the IHDR chunk with width and height as big-endian uint32.
  if (buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG' && buf.length >= 24) {
    return { type: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // GIF: "GIF87a"/"GIF89a" then little-endian uint16 width and height.
  if (buf.toString('ascii', 0, 3) === 'GIF') {
    return { type: 'gif', width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  // WebP: RIFF container; VP8 (lossy), VP8L (lossless) and VP8X (extended) chunks store the size differently.
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP' && buf.length >= 30) {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return { type: 'webp', width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { type: 'webp', width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') {
      return { type: 'webp', width: (buf.readUIntLE(24, 3)) + 1, height: (buf.readUIntLE(27, 3)) + 1 };
    }
    return null;
  }
  // JPEG: walk the marker segments until a start-of-frame marker, which carries height then width.
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 <= buf.length) {
      if (buf[offset] !== 0xff) { offset += 1; continue; }
      const marker = buf[offset + 1];
      if (marker === 0xff) { offset += 1; continue; }
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { offset += 2; continue; }
      const length = buf.readUInt16BE(offset + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { type: 'jpeg', height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
      if (marker === 0xda || marker === 0xd9) return null; // image data reached without a frame header
      offset += 2 + length;
    }
    return null;
  }
  return null;
};

/**
 * A WebP URL for images on CDNs that convert on the fly, or null when there is none. Unsplash honours
 * `fm=webp`; add other hosts here as they appear in articles.
 */
export const webpVariant = (url = '') => {
  try {
    const u = new URL(url, 'https://boatscrubcalendar.com');
    if (u.hostname === 'images.unsplash.com') {
      u.searchParams.set('fm', 'webp');
      return u.toString();
    }
  } catch { /* not a URL */ }
  return null;
};

/**
 * Resolve intrinsic image dimensions with a 24h cache. Absolute URLs are probed over HTTPS (first
 * 256KB, which covers every frame header); site-relative URLs are read from `localRoot`.
 */
export const createImageProbe = ({ fetch: fetchImpl = globalThis.fetch, localRoot = null, timeoutMs = 4000, logger = console } = {}) => {
  const cache = new Map(); // url -> { value, expires }

  const readBytes = async (url) => {
    if (url.startsWith('/') && localRoot) {
      const file = path.join(localRoot, path.posix.normalize(decodeURIComponent(url.split(/[?#]/)[0])));
      if (!file.startsWith(localRoot)) return null;
      return readFile(file);
    }
    if (!/^https:\/\//i.test(url) || !fetchImpl) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, { headers: { Range: `bytes=0-${MAX_PROBE_BYTES - 1}`, Accept: 'image/*' }, signal: controller.signal });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      return buf.subarray(0, MAX_PROBE_BYTES);
    } finally {
      clearTimeout(timer);
    }
  };

  const dimensions = async (url) => {
    if (!url) return null;
    const hit = cache.get(url);
    if (hit && hit.expires > Date.now()) return hit.value;
    let value = null;
    try {
      const bytes = await readBytes(url);
      const size = bytes ? parseImageSize(bytes) : null;
      if (size && size.width > 0 && size.height > 0) value = { width: size.width, height: size.height };
    } catch (err) {
      logger.warn?.(`image probe failed for ${url}: ${err.message}`);
    }
    cache.set(url, { value, expires: Date.now() + (value ? CACHE_TTL_MS : 10 * 60 * 1000) });
    return value;
  };

  return { dimensions };
};

const ATTR_RE = /(\w[\w-]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
const decodeEntities = (value = '') => value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const encodeAttr = (value = '') => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const parseAttrs = (tag) => {
  const attrs = {};
  for (const m of tag.matchAll(ATTR_RE)) attrs[m[1].toLowerCase()] = decodeEntities(m[3] ?? m[4] ?? m[5] ?? '');
  return attrs;
};

/**
 * Give every <img> in an HTML fragment width/height (probing when missing), lazy loading, and a
 * <picture> WebP source where the CDN can serve one. Images already inside <picture> are left alone.
 */
export const decorateArticleImages = async (html = '', probe) => {
  if (!html || !html.includes('<img')) return html;
  const tags = [...html.matchAll(/<img\b[^>]*>/gi)];
  if (!tags.length) return html;
  const sizes = await Promise.all(tags.map(async (m) => {
    const attrs = parseAttrs(m[0]);
    if (attrs.width && attrs.height) return null;
    return probe ? probe.dimensions(attrs.src || '') : null;
  }));
  let out = '';
  let cursor = 0;
  tags.forEach((m, i) => {
    const before = html.slice(cursor, m.index);
    out += before;
    cursor = m.index + m[0].length;
    const attrs = parseAttrs(m[0]);
    const insidePicture = /<picture\b(?:(?!<\/picture>)[\s\S])*$/i.test(html.slice(0, m.index));
    let tag = m[0];
    const size = sizes[i];
    if (!(attrs.width && attrs.height) && size) {
      tag = tag.replace(/\s*\/?>$/, ` width="${size.width}" height="${size.height}"$&`);
    }
    if (!attrs.loading) tag = tag.replace(/\s*\/?>$/, ' loading="lazy"$&');
    if (!attrs.decoding) tag = tag.replace(/\s*\/?>$/, ' decoding="async"$&');
    const webp = insidePicture ? null : webpVariant(attrs.src || '');
    out += webp ? `<picture><source type="image/webp" srcset="${encodeAttr(webp)}">${tag}</picture>` : tag;
  });
  out += html.slice(cursor);
  return out;
};
