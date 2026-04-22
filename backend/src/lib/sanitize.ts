import { JSDOM } from 'jsdom';
import DOMPurify from 'dompurify';

// Server-side DOMPurify instance for XSS sanitization (NFR-03)
const window = new JSDOM('').window;
const purify = DOMPurify(window as any);

/**
 * Sanitize user input to prevent XSS attacks.
 * Strips all HTML tags and returns plain text.
 */
export function sanitize(dirty: string): string {
  return purify.sanitize(dirty, { ALLOWED_TAGS: [] });
}

/**
 * Sanitize but allow basic formatting tags for description fields.
 */
export function sanitizeRichText(dirty: string): string {
  return purify.sanitize(dirty, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'p', 'br', 'ul', 'ol', 'li', 'a', 'code', 'pre'],
    ALLOWED_ATTR: ['href', 'target', 'rel'],
  });
}
