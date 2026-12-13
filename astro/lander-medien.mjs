// Lander media for Astro sites — fail-safe: the images become files of the built site.
//
// Source: https://github.com/aeon022/lander/blob/main/astro/lander-medien.mjs
// Copy this file into your site (e.g. src/lib/lander-medien.mjs); it has no dependencies.
//
// Without `lokal`, medienUrl() returns the live image URL of the Lander API, as before.
// With `lokal: true`, every image points to a file of the built site (<basis>/medien/<id>-<w>[-<ar>].<fmt>)
// and its Lander URL is remembered; the landerMedien() integration downloads them into dist/medien/
// when the build is done. The site then stands complete even when Lander/PHP is down; Lander is
// only needed for editing. A missing image fails the build: better no upload than a page with gaps.
//
// The file name keeps the media ID, so scripts that refresh content in the browser can still match
// an <img> to its media item by "src contains id".

const queue = () => (globalThis.__landerMedien ??= new Map());

/** Live URL of an image variant from Lander (sizes/ratios/formats snap to Lander's fixed sets). */
export const medienApi = (lander, id, w, ar, fmt = 'webp') =>
  `${String(lander).replace(/\/$/, '')}/api/public/media/${encodeURIComponent(id)}?w=${w}&fmt=${fmt}${ar ? `&ar=${ar}` : ''}`;

/**
 * URL for an image variant: live from Lander, or (lokal) a file of the built site.
 * @param {string} id media ID
 * @param {{ lander: string, w: number, ar?: string, fmt?: string, lokal?: boolean, basis?: string }} o
 *   basis = the site's base path (Astro `base`, e.g. "/html/test"), only used with lokal
 */
export function medienUrl(id, { lander, w, ar, fmt = 'webp', lokal = false, basis = '' }) {
  const live = medienApi(lander, id, w, ar, fmt);
  if (!lokal) return live;
  const name = `${String(id).replace(/[^\w.-]/g, '_')}-${w}${ar ? '-' + ar.replace(':', 'x') : ''}.${fmt}`;
  queue().set(name, live);
  return `${String(basis).replace(/\/$/, '')}/medien/${name}`;
}

/** Astro integration: downloads the images medienUrl() remembered into dist/medien/ after the build. */
export function landerMedien({ parallel = 8, versuche = 3 } = {}) {
  return {
    name: 'lander-medien',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const todo = [...queue().entries()];
        if (!todo.length) return;
        const { mkdir, writeFile } = await import('node:fs/promises');
        const { fileURLToPath } = await import('node:url');
        const ziel = fileURLToPath(new URL('medien/', dir));
        await mkdir(ziel, { recursive: true });
        const fehlt = [];
        let i = 0;
        const holen = async (url) => {
          for (let n = 1; ; n++) {
            try {
              const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              return Buffer.from(await r.arrayBuffer());
            } catch (e) {
              if (n >= versuche) throw e;
              await new Promise((ok) => setTimeout(ok, 500 * n)); // shared hosts drop the odd request
            }
          }
        };
        const lauf = async () => {
          while (i < todo.length) {
            const [name, url] = todo[i++];
            try { await writeFile(ziel + name, await holen(url)); }
            catch (e) { fehlt.push(`${name} (${url}): ${e.message}`); }
          }
        };
        await Promise.all(Array.from({ length: parallel }, lauf));
        if (fehlt.length) {
          fehlt.forEach((f) => logger.error(`image missing: ${f}`));
          throw new Error(`${fehlt.length} of ${todo.length} images could not be fetched from Lander`);
        }
        logger.info(`${todo.length} images in medien/`);
      },
    },
  };
}
