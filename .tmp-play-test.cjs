const { chromium } = require('C:/Users/CLICK/AppData/Local/Temp/pwtest/node_modules/playwright');
const OUT = 'C:/Users/CLICK/Documents/resume/.tmp-shots';
const fs = require('fs');
fs.mkdirSync(OUT, { recursive: true });

async function run(name, opts) {
  const browser = await chromium.launch({ args: ['--disable-webgl', '--disable-webgl2'] });
  const ctx = await browser.newContext({
    viewport: opts.viewport,
    reducedMotion: opts.reduced ? 'reduce' : 'no-preference',
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  page.on('requestfailed', r => errors.push('reqfail: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));

  // slow the game document so the loader is visible for the screenshot
  await page.route('https://zixygit.github.io/blob-knight/', async route => {
    await new Promise(r => setTimeout(r, 2500));
    await route.continue();
  });

  await page.goto('http://127.0.0.1:5179/play.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  const loaderState = await page.evaluate(() => {
    const l = document.getElementById('loader');
    const dots = [...document.querySelectorAll('.loader i')];
    const anims = dots.map(d => d.getAnimations().length);
    const cs = getComputedStyle(l);
    const d0 = getComputedStyle(dots[0]);
    const d4 = getComputedStyle(dots[8]);
    return {
      loaderVisibility: cs.visibility, loaderOpacity: cs.opacity,
      dots: dots.length, anims: [...new Set(anims)],
      dot0Anim: d0.animationName, dot8Delay: d4.animationDelay,
      dot0Opacity: d0.opacity, dot8Opacity: d4.opacity,
      stageReady: document.getElementById('stage').classList.contains('is-ready'),
      note: document.getElementById('loader-note').textContent,
      overflowX: document.documentElement.scrollWidth > innerWidth,
      frame: (() => { const r = document.getElementById('game-frame').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
      bar: (() => { const r = document.querySelector('.play-bar').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
    };
  });
  const o1 = await page.locator('.loader i').first().evaluate(el => getComputedStyle(el).opacity);
  await page.waitForTimeout(260);
  const o2 = await page.locator('.loader i').first().evaluate(el => getComputedStyle(el).opacity);
  await page.screenshot({ path: `${OUT}/${name}-loader.png` });

  // wait for the game frame to load and the loader to hide
  await page.waitForFunction(() => document.getElementById('stage').classList.contains('is-ready'), null, { timeout: 30000 });
  await page.waitForTimeout(700);
  const readyState = await page.evaluate(() => {
    const l = document.getElementById('loader');
    const cs = getComputedStyle(l);
    return {
      loaderVisibility: cs.visibility, loaderOpacity: cs.opacity, ariaHidden: l.getAttribute('aria-hidden'),
      activeIsFrame: document.activeElement && document.activeElement.id === 'game-frame',
      note: document.getElementById('loader-note').textContent,
    };
  });
  await page.screenshot({ path: `${OUT}/${name}-loaded.png` });
  console.log(name, JSON.stringify({ loaderState, dotOpacityT0: o1, dotOpacityT260: o2, readyState, errors }));
  await browser.close();
}

(async () => {
  await run('desktop', { viewport: { width: 1280, height: 800 } });
  await run('reduce', { viewport: { width: 1280, height: 800 }, reduced: true });
  await run('mobile', { viewport: { width: 390, height: 760 }, touch: true });
})();
