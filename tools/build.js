// Prepares the files to publish: node tools/build.js <output folder> <version>
// The code goes in a folder named after the version, so a browser that saved
// older files can never mix them with new ones.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export function build(outputFolder, version) {
  if (!/^[0-9a-z]+$/i.test(version ?? '')) {
    throw new Error(`The version must be letters and digits only, got "${version}"`);
  }
  mkdirSync(outputFolder, { recursive: true });
  cpSync(join(ROOT, 'src'), join(outputFolder, version, 'src'), { recursive: true });
  const page = readFileSync(join(ROOT, 'index.html'), 'utf8')
    .replaceAll('"./src/', `"./${version}/src/`)
    .replace('<dd id="stat-version">local</dd>', `<dd id="stat-version">${version}</dd>`);
  writeFileSync(join(outputFolder, 'index.html'), page);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build(process.argv[2], process.argv[3]);
}
