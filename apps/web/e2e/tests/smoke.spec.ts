import { test, expect } from '../fixtures/test-fixtures';

test.describe('Smoke Suite @smoke', () => {
  test('homepage, navigation, catalog pages, and API health work', async ({ page, homePage }) => {
    const res = await page.request.get('/api/v1/health');
    expect(res.ok()).toBeTruthy();
    const health = await res.json();
    expect(health.database.mode).toBe('memory');

    await homePage.goto();
    await expect(page.getByRole('link', { name: 'Flights', exact: true }).first()).toBeVisible();

    for (const path of ['/destinations', '/flights', '/hotels', '/trains', '/buses', '/cabs', '/packages', '/trip-planner']) {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
    }
  });
});
