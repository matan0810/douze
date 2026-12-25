import react from '@vitejs/plugin-react';
import { copyFileSync, readFileSync } from 'node:fs';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { serverOrigin } from './shared/origin';
import { PRIVACY_PAGE } from './shared/privacyPage';

const { name, version, homepage } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
);

/**
 * What the built page may load and run. GitHub Pages cannot send headers, so the policy is
 * a <meta> tag (which cannot carry frame-ancestors). Everything comes from the site itself:
 * its script, its stylesheet, its fonts and the flags; no inline script, no plugin, no form.
 * React sets styles through the CSSOM, which `style-src 'self'` allows. Trusted Types make
 * any write of HTML from script fail. Only in the build: the dev server injects inline
 * scripts of its own. A new outside host needs a reason here and a line in SECURITY.md.
 */
export function contentSecurityPolicy(server?: string): string {
  return [
    ...POLICY.filter((rule) => !rule.startsWith('connect-src')),
    // The server, when the build has one (SECURITY.md): the only outside host.
    server ? `connect-src 'self' ${server}` : "connect-src 'self'",
  ].join('; ');
}

const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  // blob: for the share image drawn on a canvas
  "img-src 'self' data: blob:",
  // fontsource inlines its smallest subsets as data: URIs
  "font-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  // The shared privacy page, shown in a window; nothing else is framed.
  `frame-src ${PRIVACY_PAGE}`,
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
];

/**
 * What a chat or a social site shows for the site's address: the name, the slogan and the
 * card (`scripts/brand.ts`). The card's address must be absolute; it comes from
 * package.json's homepage. The same card for every address: there is no server to make one
 * per page (issue #1).
 */
function socialMeta(): Plugin {
  const meta = (attrs: Record<string, string>) => ({
    tag: 'meta',
    attrs,
    injectTo: 'head' as const,
  });
  return {
    name: 'social-meta',
    apply: 'build',
    transformIndexHtml: () => [
      meta({ property: 'og:type', content: 'website' }),
      meta({ property: 'og:site_name', content: 'Douze' }),
      meta({ property: 'og:title', content: 'Douze · מי באמת מבין באירוויזיון?' }),
      meta({
        property: 'og:description',
        content: 'חזו את הדירוג הסופי של גמר האירוויזיון, והתחרו עם החברים על התואר.',
      }),
      meta({ property: 'og:url', content: `${homepage}/` }),
      meta({ property: 'og:image', content: `${homepage}/brand/card.jpg` }),
      meta({ property: 'og:image:width', content: '1200' }),
      meta({ property: 'og:image:height', content: '630' }),
      meta({ property: 'og:locale', content: 'he_IL' }),
      meta({ name: 'twitter:card', content: 'summary_large_image' }),
    ],
  };
}

function securityMeta(server?: string): Plugin {
  return {
    name: 'security-meta',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy(server) },
        injectTo: 'head-prepend',
      },
      {
        tag: 'meta',
        attrs: { name: 'referrer', content: 'no-referrer' },
        injectTo: 'head-prepend',
      },
    ],
  };
}

/**
 * Pages serves 404.html for any unknown path under the site; as a copy of the page, it opens
 * the site (on its home screen) instead of an error.
 */
function notFoundPage(): Plugin {
  return {
    name: 'not-found-page',
    apply: 'build',
    writeBundle({ dir }) {
      if (dir) copyFileSync(`${dir}/index.html`, `${dir}/404.html`);
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    securityMeta(serverOrigin(loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL)),
    socialMeta(),
    notFoundPage(),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __BUILT_AT__: String(Date.now()),
  },
  // GitHub Pages serves a project site at /<repository>/; package.json's name is the repository.
  base: `/${name}/`,
  test: {
    environment: 'node',
  },
}));
