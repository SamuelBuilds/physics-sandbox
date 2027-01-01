import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../tools/build.js';

// Builds a version and returns its page and the local files the page loads.
function buildAndRead(t, version) {
  const folder = mkdtempSync(join(tmpdir(), 'sandbox-build-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  build(folder, version);
  const page = readFileSync(join(folder, 'index.html'), 'utf8');
  const files = [...page.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((match) => match[1]);
  return { folder, page, files };
}

test('two published versions never share a file address, so they cannot mix', (t) => {
  const first = buildAndRead(t, 'aaaaaaa');
  const second = buildAndRead(t, 'bbbbbbb');
  assert.ok(first.files.length >= 2, 'the page should load a style sheet and a script');
  for (const { folder, files } of [first, second]) {
    for (const file of files) assert.ok(existsSync(join(folder, file)), `${file} is missing`);
  }
  const shared = first.files.filter((file) => second.files.includes(file));
  assert.equal(shared.length, 0, `both versions load ${shared.join(' and ')}`);
});

test('the published page shows its version in the stats panel', (t) => {
  const { page } = buildAndRead(t, 'aaaaaaa');
  assert.match(page, /<dt>Version<\/dt><dd id="stat-version">aaaaaaa<\/dd>/);
});

test('a version that could break the page address is refused', () => {
  for (const bad of [undefined, '', '../up', 'a b', '"><script>']) {
    assert.throws(() => build(join(tmpdir(), 'sandbox-never-created'), bad), /version/i);
  }
});
