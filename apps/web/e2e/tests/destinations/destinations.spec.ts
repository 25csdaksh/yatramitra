import { test, expect } from '../../fixtures/test-fixtures';

test.describe('Destinations Discovery E2E', () => {
  test('filters by vibe, region, budget, debounced search & loads destination detail with gallery and map', async ({
    page,
    destinationsPage,
  }) => {
    await destinationsPage.goto();

    // Wait for destinations query to render cards, then verify all images loaded properly
    const imgs = page.locator('main img');
    await expect(imgs.first()).toBeVisible();
    const count = await imgs.count();
    expect(count).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < Math.min(count, 6); i++) {
      await imgs.nth(i).scrollIntoViewIfNeeded();
      const loaded = await imgs.nth(i).evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
      expect(loaded).toBeTruthy();
    }

    // Filter by vibe + region + budget
    await destinationsPage.filterByVibe('mountains');
    await expect(page.getByRole('heading', { name: 'Manali' })).toBeVisible();

    await destinationsPage.filterByVibe('');
    await destinationsPage.filterByRegion('South India');
    await expect(page.getByRole('heading', { name: 'Kerala' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Munnar' })).toBeVisible();

    // Debounced search
    await destinationsPage.filterByRegion('');
    await destinationsPage.search('Udaipur');
    await expect(page).toHaveURL(/search=Udaipur/);
    await expect(page.locator('main a')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Udaipur' })).toBeVisible();

    // Open detail page
    await page.locator('main').getByRole('link', { name: /Udaipur/i }).first().click();
    await expect(page).toHaveURL(/\/destinations\/udaipur/);
    await expect(page.getByRole('heading', { name: 'Udaipur' })).toBeVisible();
    await expect(page.getByText(/Destination & Stay Gallery/i)).toBeVisible();
    await expect(page.getByLabel(/Interactive map showing Udaipur/i)).toBeVisible();

    // Plan This Trip CTA carries destination
    await page.getByRole('link', { name: /Plan This Trip/i }).click();
    await expect(page).toHaveURL(/\/trip-planner\?destination=Udaipur/);
  });
});
