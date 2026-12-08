const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {unzipSync} = require('fflate');

test('the offline ZIP contains exactly the same HTML as the current standalone edition', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'La-Biblioteca.html'));
  const zip = fs.readFileSync(path.join(root, 'downloads', 'La-Biblioteca.zip'));
  const entries = unzipSync(zip);
  assert.deepEqual(Object.keys(entries), ['La-Biblioteca.html']);
  assert.ok(html.equals(Buffer.from(entries['La-Biblioteca.html'])), 'download and standalone are different builds');
});
