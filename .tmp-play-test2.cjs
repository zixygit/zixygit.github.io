const { chromium } = require('C:/Users/CLICK/AppData/Local/Temp/pwtest/node_modules/playwright');
const OUT = 'C:/Users/CLICK/Documents/resume/.tmp-shots';
(async () => {
  const browser = await chromium.launch({ args: ['--disable-webgl', '--disable-webgl2'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:5179/play.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.getElementById('stage').classList.contains('is-ready'), null, { timeout: 30000 });
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${OUT}/desktop-started.png` });
  console.log('focus in frame:', await page.evaluate(() => document.activeElement && document.activeElement.id));

  // index play links
  const p2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await p2.goto('http://127.0.0.1:5179/index.html', { waitUntil: 'domcontentloaded' });
  const links = await p2.evaluate(() => [...document.querySelectorAll('a')].filter(a => /play\.html|blob-knight\/$/.test(a.getAttribute('href') || '')).map(a => ({ text: a.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), href: a.getAttribute('href'), target: a.getAttribute('target') })));
  console.log('index play links:', JSON.stringify(links));
  await p2.locator('.card a.solid', { hasText: 'Play now' }).scrollIntoViewIfNeeded();
  await p2.waitForTimeout(400);
  await p2.locator('.card a.solid', { hasText: 'Play now' }).screenshot({ path: `${OUT}/play-btn.png` });
  await p2.locator('.card a.solid', { hasText: 'Play now' }).click();
  await p2.waitForLoadState('domcontentloaded');
  console.log('after click url:', p2.url());
  console.log('errors:', JSON.stringify(errors));
  await browser.close();
})();
