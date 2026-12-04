const assert = require('node:assert/strict');

// Mission 005 served 222 entries and did not contain this fixture.
// This keeps browser checks from passing against a stale release bundle.
module.exports = async function assertExpandedInventory(page) {
  const summary = await page.locator('#summary').innerText();
  const count = Number(summary.match(/\/\s*(\d+)\s+unique repositories/)?.[1]);
  assert.ok(count >= 1000, `Expected expanded inventory, got: ${summary}`);

  await page.locator('#search').fill('Auburn/FastNoiseLite');
  const result = page.locator('#results article').filter({
    has: page.getByRole('checkbox', {name:'Add Auburn/FastNoiseLite to bench', exact:true}),
  });
  await result.waitFor();
  assert.match(await result.innerText(), /Level 0/);
  assert.equal(
    await result.getByRole('link', {name:'Repository ↗', exact:true}).getAttribute('href'),
    'https://github.com/Auburn/FastNoiseLite',
  );
};
