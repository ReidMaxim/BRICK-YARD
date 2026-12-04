const assert = require('node:assert/strict');

module.exports = async function assertPublishedGallery(page) {
  const galleryLink = page.locator('nav').getByRole('link', {name: 'Gallery', exact: true});
  await galleryLink.click();
  await page.getByRole('heading', {name: 'Demo Gallery', exact: true}).waitFor();
  const image = page.getByRole('img', {name: /isometric night-time city block/});
  await image.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('img[src="block-dial/seed-2004.svg"]').naturalWidth > 0);
  await page.getByRole('link', {name: 'Play Block Dial →', exact: true}).click();
  await page.getByRole('heading', {name: 'Block Dial', exact: true}).waitFor();
  assert.equal(new URL(page.url()).hash, '#seed=2004');
  assert.equal(await page.getByLabel('Seed', {exact: true}).inputValue(), '2004');
  const route = page.getByRole('button', {name: 'Hide route', exact: true});
  await route.click();
  assert.equal(await page.getByRole('button', {name: 'Show route', exact: true}).getAttribute('aria-pressed'), 'false');
  await page.getByRole('button', {name: 'Show route', exact: true}).click();
  assert.equal(await route.getAttribute('aria-pressed'), 'true');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole('link', {name: /Demo gallery/i}).click();
  await page.getByRole('heading', {name: 'Demo Gallery', exact: true}).waitFor();
};
