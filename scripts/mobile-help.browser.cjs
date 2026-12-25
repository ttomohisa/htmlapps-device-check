'use strict';
// Run against the official generated files in the unprivileged PR build job.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const buildSelector = 'details.build-details';
const config = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app.config.json'), 'utf8'));
const license = fs.readFileSync(path.resolve(__dirname, '../LICENSE'), 'utf8').trim().replace(/\r\n/g, '\n');

// Synthetic test boundary: never opens hardware or the system clipboard.
function installInputFixtures() {
  const fixture = window.deviceFixture = {requests: [], tracks: [], copies: [], pending: [], denyCopy: false};
  Object.defineProperty(navigator, 'mediaDevices', {configurable: true, value: {
    getUserMedia({video}) {
      const kind = video ? 'video' : 'audio';
      fixture.requests.push(kind);
      const make = () => {
        const track = Object.assign(new EventTarget(), {
          readyState: 'live', stop() { this.readyState = 'ended'; },
          getSettings: () => ({width: 1280, height: 720, deviceId: 'PRIVATE-device-id'})
        });
        fixture.tracks.push(track);
        return {getTracks: () => [track], getVideoTracks: () => [track], getAudioTracks: () => [track]};
      };
      return video ? Promise.resolve(make()) : new Promise(resolve => fixture.pending.push(() => resolve(make())));
    },
    enumerateDevices: async () => [{kind: 'videoinput', label: 'PRIVATE-device-label', deviceId: 'PRIVATE-device-id'}]
  }});
  Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
    async writeText(text) {
      if (fixture.denyCopy) throw new Error('Blocked');
      fixture.copies.push(text);
    }
  }});
  Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', {
    get() { return this.fixtureStream || null; }, set(value) { this.fixtureStream = value; }
  });
  HTMLMediaElement.prototype.play = async () => {};
}

async function verifyCaptureAndReport(page, language, width, label) {
  const phone = width <= 600;
  const byId = id => page.locator('#' + id);
  const nav = async name => { if (phone) await page.locator('[data-mobile-nav="' + name + '"]').click(); };
  const press = async id => {
    const target = byId(id);
    await target.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
    await target.click({timeout: 3500});
  };
  const read = () => page.evaluate(() => ({
    requests: deviceFixture.requests, copies: deviceFixture.copies,
    live: deviceFixture.tracks.filter(t => t.readyState === 'live').length
  }));
  await nav('home');
  assert.deepEqual(await read(), {requests: [], copies: [], live: 0});
  assert.equal(await byId('captureBar').isVisible(), false);
  await press('quickStart');
  assert.deepEqual((await read()).requests, []);
  await press('cameraStart');
  await press('quickNext');
  await press('micStart');
  assert.match(await byId('cameraActivity').innerText(), language === 'ja' ? /使用中/ : /Camera on/);
  assert.match(await byId('micActivity').innerText(), language === 'ja' ? /準備中/ : /Mic starting/);
  await press('quickNext');
  await press('quickFinish');
  await nav('input');
  await byId('keyboardZone').focus();
  for (const key of ['KeyQ', 'KeyW', 'KeyE']) await page.keyboard.press(key);
  await page.keyboard.press('Tab');
  for (const tab of ['device','media','home']) {
    await nav(tab);
    assert.ok(await byId('stopCapture').evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.width >= 44 && box.height >= 44 && box.left >= 0 && box.right <= innerWidth &&
        el.contains(document.elementFromPoint(box.x + box.width/2, box.y + box.height/2));
    }), label + ': joint Stop stays visible and reachable on ' + tab);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await byId('stopCapture').click();
  await page.evaluate(() => deviceFixture.pending.splice(0).forEach(finish => finish()));
  assert.deepEqual(await read(), {requests: ['video','audio'], copies: [], live: 0});
  assert.equal(await byId('captureBar').isVisible(), false);
  assert.equal(await byId('summaryScore').textContent(), '2 / 8');
  await press('showReport');
  const preview = await byId('reportPreview').inputValue();
  assert.match(preview, /2 \/ 8/);
  assert.doesNotMatch(preview, /PRIVATE|KeyQ|1280|720|[0-9] Hz/);
  assert.equal(preview.split('\n').length, 9);
  assert.deepEqual((await read()).copies, []);
  await press('copyReport');
  assert.deepEqual((await read()).copies, [preview]);
  await page.keyboard.press('Escape');
  assert.equal(await byId('reportDialog').isVisible(), false);
  await page.evaluate(() => { deviceFixture.denyCopy = true; });
  await press('showReport');
  await press('copyReport');
  assert.ok(await byId('reportPreview').evaluate(el => el.selectionStart === 0 && el.selectionEnd === el.value.length));
  assert.match(await byId('copyFeedback').innerText(), language === 'ja' ? /手動/ : /manually/);
  await byId('closeReport').click();
  assert.deepEqual(await read(), {requests: ['video','audio'], copies: [preview], live: 0});
}

async function main() {
  const results = path.resolve(__dirname, '..', 'test-results', 'mobile-help');
  fs.mkdirSync(results, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const file of ['dist/index.html', 'dist/index.self-extract.html', 'device-check.html']) {
      for (const language of ['ja', 'en']) {
        for (const [width, height] of [[1360, 900], [601, 568], [600, 568], [360, 640], [390, 844], [320, 568], [393, 252]]) {
          const context = await browser.newContext({ viewport: { width, height }, locale: language, reducedMotion: 'reduce' });
          const checkInputs = [1360, 320].includes(width);
          if (checkInputs) await context.addInitScript(installInputFixtures);
          const page = await context.newPage();
          const errors = [], requests = [];
          page.on('pageerror', error => errors.push(error.message));
          page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
          page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
          const label = `${file} ${language} ${width}x${height}`;
          try {
            await page.goto(pathToFileURL(path.resolve(__dirname, '..', file)).href);
            await page.locator('#helpButton').waitFor();
            if (await page.locator('html').getAttribute('lang') !== language) await page.locator('#languageButton').click();
            assert.equal(await page.locator('header .version-badge, #versionBadge, #heroTitle').count(), 0, label);
            assert.equal(await page.locator('h1').innerText(), config.name, label + ': single product heading');
            assert.ok(await page.locator('h1').evaluate(el => el.scrollWidth <= el.clientWidth + 1), label + ': title unclipped');
            assert.equal(await page.locator('#footerVersion').textContent(), 'v' + config.version, label);
            assert.equal(await page.locator('.footer-link').getAttribute('href'), 'https://github.com/' + config.repository.owner + '/' + config.repository.name, label);
            assert.equal(await page.locator('.mobile-bottom-nav').getAttribute('aria-label'),
              language === 'ja' ? 'テストの切り替え' : 'Mobile navigation', label);
            if (width <= 600) {
              assert.ok(await page.locator('.mobile-nav-button span').evaluateAll(labels =>
                labels.every(el => el.scrollWidth <= el.clientWidth + 1)), label + ': unabridged navigation');
              assert.deepEqual(await page.locator('header button:visible, #quickStart, #quickDismiss').evaluateAll(buttons =>
                buttons.filter(el => el.offsetWidth < 44 || el.offsetHeight < 44).map(el => el.id)), [], label + ': phone tap targets');
              if (height >= 568) {
                const start = await page.locator('#quickStart').boundingBox();
                const nav = await page.locator('.mobile-bottom-nav').boundingBox();
                assert.ok(start.y + start.height <= nav.y, label + ': guide start above navigation');
              }
            }
            const localBadge = page.locator('[data-i18n="localBadge"]');
            assert.equal(await localBadge.count(), 1, label + ': shared local-processing badge present');
            assert.equal((await localBadge.textContent()).trim(), language === 'ja' ? '完全ローカル処理' : 'Fully local processing', label + ': badge text localized');
            assert.equal(await page.locator('header .local-badge').count(), 0, label + ': badge must not be in the header');
            const leadBadge = page.locator('.page-intro > .local-badge');
            assert.equal(await leadBadge.count(), 1, label + ': badge is beside lead');
            assert.equal(await leadBadge.isVisible(), width > 820, label + ': badge visibility matches reference');
            if (width > 820) {
              assert.ok(await leadBadge.evaluate(badge => {
                const intro = badge.closest('.page-intro').getBoundingClientRect();
                const box = badge.getBoundingClientRect();
                return box.left > intro.left + intro.width / 2 && box.right <= intro.right + 1;
              }), label + ': badge aligned at right of lead');
            }
            assert.equal(await page.locator('main #buildVersion').count(), 0, label);
            assert.equal(await page.locator('footer').isVisible(), page.viewportSize().width > 820, label);
            assert.equal(await page.locator('.mobile-bottom-nav').isVisible(), width <= 600, label + ': functional navigation preserved');

            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + ': page width');

if (file === 'dist/index.html' && [320, 360, 390, 1360].includes(width)) {
              if (width <= 600) await page.locator('[data-mobile-nav="media"]').click();
              const centered = await page.locator('#cameraPreview').evaluate(preview => {
                const bounds = preview.getBoundingClientRect();
                const children = [...preview.querySelector('.preview-placeholder').children].map(child => child.getBoundingClientRect());
                const top = Math.min(...children.map(rect => rect.top));
                const bottom = Math.max(...children.map(rect => rect.bottom));
                const mid = (top + bottom) / 2;
                const center = (bounds.top + bounds.bottom) / 2;
                const style = getComputedStyle(preview.querySelector('.preview-placeholder'));
                return { difference: Math.abs(mid - center), position: style.position,
                  withinBounds: top >= bounds.top - 1 && bottom <= bounds.bottom + 1 };
              });
              assert.equal(centered.position, 'absolute', label + ': idle message overlays video instead of adding a grid row');
              assert.ok(centered.withinBounds && centered.difference < 8,
                label + ': idle icon and message centered in the camera preview (' + JSON.stringify(centered) + ')');
              if (width === 390) await page.screenshot({ path: path.join(results, `camera-idle-${language}-390.png`) });
              if (width <= 600) await page.locator('[data-mobile-nav="home"]').click();
            }
            await page.locator('#helpButton').click();
            const body = page.locator('#helpDialog .dialog-body');
            assert.ok(await body.evaluate(el => el.lastElementChild.contains(document.querySelector('#buildVersion'))), label + ': build is final body child');
            assert.equal(await page.locator(buildSelector).count(), 1, label);
            const buildVisible = await page.locator(buildSelector).isVisible();
            if (!buildVisible) {
              console.log('HELP_DIAG ' + label + ' ' + JSON.stringify(await page.evaluate(() => {
                const dialog = document.querySelector('#helpDialog');
                const build = document.querySelector('details.build-details');
                const scripts = [...document.scripts].length;
                const style = getComputedStyle(build);
                const rect = build.getBoundingClientRect();
                return { dialogOpen: dialog.open, dialogStyle: getComputedStyle(dialog).display,
                  buildDisplay: style.display, buildVisibility: style.visibility, buildRect: [rect.x, rect.y, rect.width, rect.height],
                  scripts, language: document.documentElement.lang };
              })) + ' errors=' + JSON.stringify(errors));
            }
            assert.equal(buildVisible, true, label);
            for (const id of ['buildVersion', 'builtAt', 'licenseTitle']) assert.equal(await page.locator('#' + id).count(), 1, label);
            const summary = page.locator(buildSelector + ' > summary');
            assert.equal((await summary.innerText()).trim(), language === 'ja' ? 'アプリ情報' : 'About this app', label);
            await summary.focus();
            await page.keyboard.press('Enter');
            assert.equal(await page.locator(buildSelector).getAttribute('open'), '', label);
            assert.equal(await page.locator('#buildVersion').innerText(), config.version, label);
            const manifest = await page.evaluate(() => window.StandaloneAssets.manifest);
            const utc = new Date(manifest.generatedAtUtc).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
            assert.equal(await page.locator('#builtAt').textContent(), utc, label + ': real build time');
            assert.equal(await page.locator('.about-row').nth(1).locator('dd').innerText(), 'MIT License', label);
            await page.locator('#licenseTitle').focus();
            await page.keyboard.press('Space');
            const licenseText = page.locator('.license-text');
            assert.equal(await licenseText.isVisible(), true, label + ': nested disclosure');
            assert.equal((await licenseText.textContent()).trim(), license, label + ': offline license');
            await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
            assert.ok(await licenseText.evaluate(el => Math.abs(el.getBoundingClientRect().bottom) <= el.closest('.dialog-body').getBoundingClientRect().bottom + 1), label + ': license end reachable');
            await page.keyboard.press('Space');
            assert.equal(await licenseText.isVisible(), false, label + ': collapse license');
            await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
            const finalItem = page.locator('#licenseTitle');
            await finalItem.scrollIntoViewIfNeeded();
            const finalBox = await finalItem.boundingBox(), bodyBox = await body.boundingBox();
            console.log('GEOMETRY ' + label + ' ' + JSON.stringify({ finalBox, bodyBox, viewportHeight: height }));
            assert.ok(finalBox && bodyBox && finalBox.y >= 0 && finalBox.y + finalBox.height <= height && finalBox.y >= bodyBox.y - 1 && finalBox.y + finalBox.height <= bodyBox.y + bodyBox.height + 1, label + ': final Help item reachable');
            assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1), label + ': Help width');
            const headerBox = await page.locator('#helpDialog .dialog-header').boundingBox();
            assert.ok(headerBox && headerBox.x >= 0 && headerBox.x + headerBox.width <= width && headerBox.y >= 0 && headerBox.y + headerBox.height <= height, label + ': header visible');
            if (file === 'dist/index.html' && [1360, 320].includes(width)) {
              await page.screenshot({ path: path.join(results, `help-${language}-${width}.png`) });
            }
            const dialogBox = await page.locator('#helpDialog').boundingBox();
            assert.ok(finalBox.y >= dialogBox.y - 1 && finalBox.y + finalBox.height <= dialogBox.y + dialogBox.height + 1, label + ': final item inside dialog');
            assert.ok(dialogBox.y > 1, label + ': top coordinate is genuine backdrop');
            const beforeScroll = await page.evaluate(() => scrollY);
            await page.mouse.move(2, 1);
            await page.mouse.wheel(0, 400);
            await page.waitForTimeout(100);
            assert.equal(await page.evaluate(() => scrollY), beforeScroll, label + ': background locked');
            await page.keyboard.press('Escape');
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': Escape');
            await page.locator('#helpButton').click();
            await page.locator('#closeHelpButton').click();
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': reopen and Close');
            await page.locator('#helpButton').click();
            await page.mouse.click(2, 1);
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': backdrop');
            if (file === 'dist/index.html' && width === 393 && height === 252) {
              await page.locator('#quickStart').click();
              await page.locator('#cameraStart').scrollIntoViewIfNeeded();
              assert.ok(await page.locator('#cameraStart').evaluate(el => {
                const box = el.getBoundingClientRect();
                return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
              }), label + ': short-screen guide leaves camera controls reachable');
              assert.ok(await page.locator('[data-quick-test]').evaluateAll(steps =>
                steps.every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)), label + ': guided steps are tappable');
            }
            if (file === 'dist/index.html' && width === 390 && height === 844) {
              await page.locator('[data-mobile-nav="media"]').click();
              assert.equal(await page.locator('#micResponded').isDisabled(), true, label + ': microphone response cannot be confirmed before capture');
              assert.equal(await page.locator('#micNotResponded').isDisabled(), true, label + ': microphone failure cannot be recorded before capture');
              assert.equal(await page.locator('[data-i18n="micVerifyQuestion"]').isVisible(), true, label + ': microphone confirmation is visible');
              await page.locator('[data-mobile-nav="home"]').click();
              await page.locator('#quickStart').click();
              assert.equal(await page.locator('#quickDiagnosis').isVisible(), true, label + ': quick guide stays visible');
              assert.equal(await page.locator('body').getAttribute('data-mobile-page'), 'media', label + ': quick navigation');
              const currentStep = page.locator('[data-quick-test][aria-current="step"]');
              assert.equal(await currentStep.getAttribute('data-quick-test'), 'camera', label);
              await page.locator('#quickNext').click();
              assert.equal(await currentStep.getAttribute('data-quick-test'), 'mic', label);
              await page.locator('#quickNext').click();
              assert.equal(await currentStep.getAttribute('data-quick-test'), 'speaker', label);
              await page.locator('#quickFinish').click();
              assert.match(await page.locator('#appToastMessage').textContent(), /0\/3/, label + ': incomplete results are not successes');
              await page.locator('[data-mobile-nav="device"]').click();
              await page.locator('.swatch[data-pattern="red"]').click();
              assert.equal(await page.locator('[data-status-for="screen"]').first().getAttribute('data-state'), 'active', label + ': opening screen is not a pass');
              await page.locator('#screenLooksOk').click();
              assert.equal(await page.locator('[data-status-for="screen"]').first().getAttribute('data-state'), 'pass', label + ': confirmation records pass');
              const expectedPatterns = language === 'ja' ?
                { graysteps:'16段階', lines:'細線', rgb:'RGB階調', motion:'60/120Hz' } :
                { graysteps:'16 steps', lines:'Fine lines', rgb:'RGB gradient', motion:'60/120Hz' };
              for (const [pattern, expectedLabel] of Object.entries(expectedPatterns)) {
                await page.locator('.swatch[data-pattern="' + pattern + '"]').click();
                assert.equal((await page.locator('#screenOverlayLabel').textContent()).trim(), expectedLabel,
                  label + ': localized display overlay ' + pattern);
                await page.locator('#screenClose').click();
              }
            }
            if (checkInputs) await verifyCaptureAndReport(page, language, width, label);
            assert.deepEqual(errors, [], label + ': console errors');
            assert.deepEqual(requests, [], label + ': external runtime requests');
            console.log('PASS ' + label);
          } catch (error) {
            await page.screenshot({ path: path.join(results, `failure-${file.replace(/[^a-z0-9]/gi, '-')}-${language}-${width}x${height}.png`) }).catch(() => {});
            throw error;
          } finally {
            await context.close();
          }
        }
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
