import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const output = process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
const errors = [];
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', offline: true });
  page.setDefaultTimeout(3000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (!request.url().startsWith('file:')) errors.push(request.url());
  });
  const home = new URL('index.html', import.meta.url).href;
  const targets = new Set();
  const links = new Set();
  const programmes = ['personal-intelligence', 'collective-intelligence', 'crystallization', 'adaptive-architectures', 'sovereignty'];
  for (const route of ['mission/', 'research/', ...programmes.map(p => 'research/' + p + '/'), 'privacy/', 'developers/', 'resonance/', 'try/', '']) {
    const url = new URL(route + 'index.html', home).href;
    await page.goto(url);
    targets.add(url);
    assert.equal(await page.locator('meta[name="color-scheme"]').getAttribute('content'), 'only light');
    for (const colorScheme of ['dark', 'light']) {
      await page.emulateMedia({ colorScheme });
      const scheme = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
      assert.deepEqual(scheme.split(/\s+/).sort(), ['light', 'only']);
    }
    assert(await page.evaluate(() => [...document.images].every(img => img.naturalWidth)));
    assert.equal(await page.locator('h1').count(), 1);
    for (const id of await page.locator('[id]').evaluateAll(nodes => nodes.map(n => n.id))) targets.add(url+'#'+id);
    for (const href of await page.locator('a').evaluateAll(as => as.map(a => a.href))) {
      if (href.startsWith('file:')) links.add(href);
      else assert.match(href, /^https:\/\/github\.com\/Planetary-e\/(planetary|resonance)(\/|$)/);
    }
    if (!route) continue;
    for (const width of [1440,820,390,320]) {
      await page.setViewportSize({width,height:850});
      await page.waitForFunction(() => document.getElementById('menu').hidden === (innerWidth > 800));
      assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'Overflow at ' + route + width);
      if (output && [1440,390].includes(width)) {
        await page.screenshot({path:join(output,route.split('/').at(-2)+'-'+width+'.jpg'), quality:85});
      }
    }
    if (route === 'research/') assert.equal(await page.locator('.programme-list a').count(), 5);
    if (route === 'research/adaptive-architectures/') {
      const study = readFileSync(new URL('../docs/experiments/EXP-171.md', import.meta.url), 'utf8');
      const rows = study.split('\n').filter(line => /^\| (luna|terra|astra) \|/.test(line))
        .map(line => line.split('|').slice(1).map(field => field.trim().replaceAll(',', '')));
      assert.equal(rows.length, 15);
      for (const [i, profile] of ['all','luna','terra','astra'].entries()) {
        await page.selectOption('#profile', {index:i});
        for (const [j, field] of [2,7,10].entries()) {
          await page.selectOption('#measure', {index:j});
          const visible = await page.locator('.series strong').allTextContents();
          const expected = ['direct','minimal','full','adaptive','procedure'].map(method =>
            rows.filter(r => (profile === 'all' || profile === r[0]) && r[1] === method)
              .reduce((sum,r) => sum + Number(r[field]), 0));
          assert.deepEqual(visible.map(s => Number(s.split('/')[0].replaceAll(',', ''))), expected);
        }
      }
      await page.selectOption('#profile', {index:0});
      await page.selectOption('#measure', {index:0});
      assert.equal(await page.locator('.series').count(), 5);
      assert.equal(await page.locator('.series strong').first().textContent(), '32/36');
      await page.selectOption('#measure', {label:'Model calls'});
      assert.equal(await page.locator('.series strong').nth(2).textContent(), '138');
      await page.selectOption('#profile', {label:'Astra'});
      await page.selectOption('#measure', {label:'Total tokens'});
      assert.equal(await page.locator('.series strong').nth(2).textContent(), '565,806');
      await page.click('#numbers summary');
      assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
      await page.setViewportSize({width:1280,height:850});
      if (output) await page.locator('#benchmark').screenshot({path:join(output,'research-chart.png')});
    }
    if (route === 'try/') {
      assert.match(await page.textContent('#waiting'), /Cy/);
      await page.check('[value="review"]');
      assert.match(await page.textContent('#review'), /Cy/);
      assert.doesNotMatch(await page.textContent('#waiting'), /Cy/);
      await page.click('#received');
      await page.check('[value="open"]');
      assert.doesNotMatch(await page.textContent('#waiting'), /Cy/);
      assert(await page.isHidden('#review'));
      await page.click('#received');
      assert.match(await page.textContent('#waiting'), /Cy/);
    }
    console.log('Passed', route);
  }
  for (const link of links) assert(targets.has(link), 'Missing internal destination ' + link);
  for (const [width, height] of [[1440,900],[1280,720],[1024,768],[820,1180],[768,1024],[600,900],[600,680],[390,844],[375,667],[320,640]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => scrollTo(0,0));
    await page.waitForFunction(() => document.getElementById('menu').hidden === (innerWidth > 800));
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'Overflow at ' + width);
    if (output) await page.screenshot({path:join(output,'planetary-'+width+'.jpg'), quality:92});
    if (width <= 800) {
      await page.click('#menu');
      await page.keyboard.press('Escape');
      assert(await page.isHidden('nav'));
      assert(await page.locator('#menu:focus').count());
      await page.click('#menu');
      await page.click('nav a[href="#developers"]');
      assert(await page.isHidden('nav'));
      assert(page.url().endsWith('#developers'));
    }
    await page.click('.primary');
    assert(page.url().endsWith('#story'));
    await page.locator('input[value=yes]').check();
    await page.focus('input[value=yes]');
    await page.keyboard.press('ArrowDown');
    assert.match(await page.textContent('#result'), /Tuesday/);
    if (output && [1440,390].includes(width)) {
      await page.locator('#story').screenshot({path:join(output,'story-'+width+'.jpg'),quality:92});
    }
    await page.getByText('We’ll sit this term out.', {exact:false}).click();
    assert.match(await page.textContent('#result'), /on hold/);
    await page.getByText('Friday at ten works', {exact:false}).click();
    assert.match(await page.textContent('#result'), /Friday at 10/);
    console.log('Passed', width, height);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
