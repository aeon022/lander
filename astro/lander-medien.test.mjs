// Run: node --test astro/lander-medien.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { medienUrl, landerMedien } from './lander-medien.mjs';

const logger = { info() {}, error() {} };

test('live URL by default, local file + download with lokal', async () => {
  let flaky = 0;
  const srv = createServer((req, res) => {
    if (req.url.includes('/flaky') && flaky++ === 0) { res.writeHead(503); return res.end(); }
    if (req.url.includes('/gone')) { res.writeHead(404); return res.end(); }
    res.end('IMG ' + req.url);
  }).listen(0);
  const lander = `http://127.0.0.1:${srv.address().port}/`;
  try {
    assert.equal(medienUrl('a1', { lander, w: 800 }), `${lander}api/public/media/a1?w=800&fmt=webp`);

    const local = medienUrl('a1', { lander, w: 800, ar: '16:9', fmt: 'avif', lokal: true, basis: '/test/' });
    assert.equal(local, '/test/medien/a1-800-16x9.avif');
    medienUrl('flaky', { lander, w: 480, lokal: true });

    const dir = mkdtempSync(join(tmpdir(), 'lm-'));
    const hook = landerMedien().hooks['astro:build:done'];
    await hook({ dir: pathToFileURL(dir + '/'), logger });
    assert.equal(readFileSync(join(dir, 'medien/a1-800-16x9.avif'), 'utf8'), 'IMG /api/public/media/a1?w=800&fmt=avif&ar=16:9');
    assert.ok(existsSync(join(dir, 'medien/flaky-480.webp')), 'retried after a 503');

    medienUrl('gone', { lander, w: 480, lokal: true });
    await assert.rejects(hook({ dir: pathToFileURL(dir + '/'), logger }), /could not be fetched/);
  } finally {
    srv.close();
  }
});
