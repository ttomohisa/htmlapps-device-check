// Source/release contracts; native geometry is checked separately in browser QA.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'app.config.json'), 'utf8'));
const targets = process.argv.includes('--source-only') ? ['src/index.template.html'] :
  ['src/index.template.html', 'dist/index.html', 'dist/index.self-extract.html', 'device-check.html'];
for (const target of targets) {
  let html = fs.readFileSync(path.join(root, target), 'utf8');
  if (target.includes('self-extract') && !html.includes('class="brand-name"')) {
    const payload = html.match(/<script\b[^>]*id="self-extract-payload"[^>]*>([\s\S]*?)<\/script>/)?.[1]
      || html.match(/['"](H4sI[A-Za-z0-9+/=]+)['"]/)?.[1];
    assert.ok(payload, target + ': gzip payload exists');
    html = zlib.gunzipSync(Buffer.from(payload.trim(), 'base64')).toString('utf8');
  }
  const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)[1];
  assert.match(header, /<h1 class="brand-name"><span id="brandName">Device Check<\/span><\/h1>/, target);
  assert.equal((html.match(/<h1\b/g) || []).length, 1, target + ': one title');
  assert.doesNotMatch(header, /version|v\d+\.\d+\.\d+/i, target + ': version-free header');
  assert.doesNotMatch(html, /versionBadge|version-badge|introTitle|heroTitle|dependencyCount/, target + ': no stale shell');
  assert.match(header, /id="helpButton"[^>]*>[\s\S]*?M9\.8 9a2\.35/, target + ': keep the question mark');
  const footer = html.match(/<footer data-bk-footer>([\s\S]*?)<\/footer>/)[1];
  assert.match(footer, /id="footerVersion"[\s\S]*?MIT License/);
  assert.ok(footer.includes('href="https://github.com/' + config.repository.owner + '/' + config.repository.name + '"'));
  assert.match(footer, /target="_blank" rel="noopener noreferrer"/);
  const fn = html.match(/    function renderAppInfo\(\)\{[\s\S]*?\n    \}/)?.[0];
  assert.ok(fn, target + ': use the real manifest');
  const nodes = { '#buildVersion': {}, '#builtAt': {}, '#footerVersion': {} };
  const manifest = target.startsWith('src/') ? { generatedAtUtc:'2026-08-01T01:23:45.000Z' }
    : JSON.parse(html.match(/const BUILD_MANIFEST = (\{[^\n]+\});/)[1]);
  const render = () => vm.runInNewContext(fn + '\nrenderAppInfo();', {
    $: selector => nodes[selector], APP_CONFIG: config, BUILD_MANIFEST: manifest
  });
  render();
  assert.equal(nodes['#buildVersion'].textContent, config.version);
  assert.equal(nodes['#footerVersion'].textContent, 'v' + config.version);
  assert.equal(nodes['#builtAt'].textContent, new Date(manifest.generatedAtUtc).toISOString().slice(0,16).replace('T',' ') + ' UTC');
  manifest.generatedAtUtc = 'invalid';
  render();
  assert.equal(nodes['#builtAt'].textContent, '—');
  console.log('PASS header UI: ' + target);
}
