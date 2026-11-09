import { test, expect } from '@playwright/test';
import { withPlayer, errors } from './helpers';
// Étape C: the appel d'offres de Montfavet, from the home banner to the commission's verdict; once won, the next fortnight sends tickets there.
test('the Montfavet tender: banner, rumour, three rounds within the marge, verdict, then Montfavet on the map', async ({ page }) => {
  const e = errors(page);
  await page.addInitScript(() => { localStorage.setItem('capy-dispatch-v1', JSON.stringify({ player: { name: 'Camille', sex: 'femme', look: { fur: 'noisette', acc: 'lavande', outfit: 'veste' } },
    settings: { calm: true }, best: { stars: 24, yield: 0.8, runs: 2 }, agence: { ao: 'ouvert', at: 2, rival: 'prix', last: 25, bestY: 0.846 } })); });
  await withPlayer(page); await page.goto('./');
  await page.locator('#h-ao').click(); await expect(page.locator('.ao-rum')).toContainText('passer sous tout le monde');
  await page.locator('.glb[data-gl="DCE"]').click(); await expect(page.locator('#ao-gl')).toContainText('consultation');
  await page.locator('#ao-go').click();
  await page.locator('.ao-opt[data-o="confort"]').click(); await page.locator('.ao-opt[data-o="secto"]').click();
  await expect(page.locator('.ao-opt[data-o="r84"]')).toBeEnabled(); await expect(page.locator('.ao-opt[data-o="r84"] .cost')).toHaveText('−2 marge');
  await page.locator('.ao-opt[data-o="r84"]').click();
  await expect(page.locator('.ao-big')).toHaveText('Montfavet est à vous !'); await page.locator('#ao-ok').click();
  const ag = await page.evaluate(() => JSON.parse(localStorage.getItem('capy-dispatch-v1')!).agence); expect(ag.ao).toBe('gagne');
  await expect(page.locator('#home')).toContainText('Montfavet est à l’agence');
  expect(e).toEqual([]);
});
test('the marge is a budget: a tight price leaves no room for the strongest engagement', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('capy-dispatch-v1', JSON.stringify({ player: { name: 'Camille', sex: 'femme', look: { fur: 'noisette', acc: 'lavande', outfit: 'veste' } },
    settings: { calm: true }, best: { stars: 20, yield: 0.81, runs: 2 }, agence: { ao: 'ouvert', at: 2, rival: 'equi', last: 20 } })); });
  await page.goto('./'); await page.locator('#h-ao').click(); await page.locator('#ao-go').click();
  await page.locator('.ao-opt[data-o="serre"]').click(); await expect(page.locator('.ao-opt[data-o="renouv"]')).toBeDisabled(); await page.locator('.ao-opt[data-o="secto"]').click();
  await expect(page.locator('.ao-opt[data-o="r82"]')).toBeDisabled(); await expect(page.locator('.ao-opt[data-o="r80"] .cost')).toHaveText('gratuit');
});
