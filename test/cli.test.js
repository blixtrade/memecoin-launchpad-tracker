import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { version } = createRequire(import.meta.url)('../package.json');

for (const flag of ['--version', '-v']) {
  test(`${flag} prints the package version`, () => {
    const out = execFileSync(process.execPath, ['cli.js', flag], { encoding: 'utf8' });
    assert.equal(out.trim(), version);
  });
}
