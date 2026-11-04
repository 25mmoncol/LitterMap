import { test, expect } from '@playwright/test';

test('mission planner shows configurable simulated itinerary', async ({ page }) => {
  await page.goto('/missions');
  await expect(page.getByRole('heading', { name: 'Cleanup Mission Planner' })).toBeVisible();
  await expect(page.getByLabel('Available volunteers')).toBeVisible();
  await expect(page.getByLabel('Time per crew')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Suggested cleanup itinerary' })).toBeVisible();
  await expect(page.getByText('Demonstration only')).toBeVisible();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.getByText('straight-line', { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Calculate street-aware walking route' })).toBeVisible();
});
