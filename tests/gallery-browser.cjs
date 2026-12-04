const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');

module.exports = async function testGallery(page) {
  await page.locator('nav').getByRole('link', {name: 'Gallery', exact: true}).click();
  await page.getByRole('heading', {name: 'Block Dial', exact: true}).waitFor();
  assert.match(await page.getByRole('link', {name: 'Play Block Dial →'}).getAttribute('href'), /^block-dial\/#seed=2004$/);
  await page.getByRole('link', {name: 'Excavate Sound Fossils'}).click();
  await page.getByRole('heading', {name: 'Sound Fossils', exact: true}).waitFor();
  await page.getByRole('button', {name: 'Excavate one layer'}).click();
  await page.waitForFunction(() => document.querySelectorAll('#strata polygon').length === 7);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const pending = page.waitForEvent('download', {timeout: 10000});
  await page.getByRole('button', {name: 'Cast remaining layers to STL'}).click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'sound-fossil-7-bands.stl');
  const mesh = await readFile(await download.path());
  const triangles = mesh.readUInt32LE(80);
  assert.ok(triangles > 0 && mesh.length === 84 + 50 * triangles);
  await page.getByRole('link', {name: 'Demo Gallery'}).click();
  await page.getByRole('heading', {name: 'Demo Gallery', exact: true}).waitFor();
};
