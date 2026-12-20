import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

/**
 * Adds a Content-Security-Policy <meta> tag to every built page.
 *
 * Astro's own `security.csp` doesn't support <ClientRouter /> or Shiki, so this
 * hashes the inline scripts and styles after the build instead. Every page gets
 * the same union of hashes: the router keeps the first page's policy active
 * after a soft navigation, so per-page hashes would block the next page's scripts.
 *
 * Header-only directives (frame-ancestors, etc.) can't go in a <meta>; set those
 * in Cloudflare.
 */

const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g;
const INLINE_STYLE = /<style[^>]*>([\s\S]*?)<\/style>/g;

const hash = (code: string) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`;

async function htmlFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(path)));
    else if (entry.name.endsWith('.html')) out.push(path);
  }
  return out;
}

export default function csp(): AstroIntegration {
  return {
    name: 'csp',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const files = await htmlFiles(fileURLToPath(dir));
        const pages = await Promise.all(files.map(async (file) => [file, await readFile(file, 'utf8')] as const));

        const scripts = new Set<string>();
        const styles = new Set<string>();
        for (const [, html] of pages) {
          for (const [, attrs, code] of html.matchAll(INLINE_SCRIPT)) {
            // Data blocks such as JSON-LD never execute, so they need no hash.
            if (/\stype="(?!module")/.test(attrs)) continue;
            scripts.add(hash(code));
          }
          for (const [, code] of html.matchAll(INLINE_STYLE)) styles.add(hash(code));
        }

        const policy = [
          "default-src 'self'",
          `script-src 'self' ${[...scripts].sort().join(' ')}`,
          `style-src 'self' ${[...styles].sort().join(' ')}`,
          // Shiki colours code with inline style="" attributes. These can't carry a hash.
          "style-src-attr 'unsafe-inline'",
          "img-src 'self' data:",
          "connect-src 'self'",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
          'upgrade-insecure-requests',
        ].join('; ');
        const meta = `<meta http-equiv="content-security-policy" content="${policy}">`;

        await Promise.all(
          pages.map(([file, html]) => {
            if (!html.includes('<meta charset="UTF-8">')) throw new Error(`csp: no charset meta in ${file}`);
            return writeFile(file, html.replace('<meta charset="UTF-8">', `<meta charset="UTF-8">${meta}`));
          }),
        );
      },
    },
  };
}
