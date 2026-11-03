import { test, expect } from '@playwright/test';

test('dashboard renders simulated city data', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('SIMULATED DATA', { exact: false })).toBeVisible();
  await expect(page.getByText('Survey Routes')).toBeVisible();
  await expect(page.getByText('Cleanup Priority Ranking')).toBeVisible();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.getByText('Central Parkway')).toBeVisible();
});
