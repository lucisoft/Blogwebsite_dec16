import sanitizeHtml from 'sanitize-html';

// Post bodies are written by editors in the admin, but we still clean them so a stolen
// editor account or a pasted snippet can never inject scripts (XSS).
const OPTIONS = {
  allowedTags: ['p', 'br', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'figure', 'figcaption', 'hr'],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'width', 'height', 'loading'],
  },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowedSchemesByTag: { img: ['https', 'http'] },
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: {
    a: (tag, attribs) => ({
      tagName: 'a',
      attribs: { ...attribs, rel: 'noopener noreferrer nofollow', target: '_blank' },
    }),
    img: (tag, attribs) => ({ tagName: 'img', attribs: { ...attribs, loading: 'lazy' } }),
  },
};

export const cleanHtml = (html) => sanitizeHtml(String(html ?? ''), OPTIONS);

export const plainText = (html) =>
  sanitizeHtml(String(html ?? ''), { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim();

// Tamil reading speed is roughly 150 words per minute.
export const readMinutes = (html) => Math.max(1, Math.round(plainText(html).split(' ').filter(Boolean).length / 150));
