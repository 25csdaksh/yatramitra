import { test, expect } from '../../fixtures/test-fixtures';

test.describe('Visual Regression Baselines @visual', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  async function stableSnapshot(page: import('@playwright/test').Page, name: string, maskLocators: import('@playwright/test').Locator[] = []) {
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(name, {
      fullPage: false,
      animations: 'disabled',
      mask: maskLocators,
    });
  }

  test('captures & compares desktop and mobile baselines', async ({
    page,
    loginAsCustomer,
    loginAsAdmin,
  }) => {
    // 1. Homepage Desktop
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await stableSnapshot(page, 'home-desktop.png', [page.locator('input[type="date"]')]);

    // 2. Homepage Mobile
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await stableSnapshot(page, 'home-mobile.png', [page.locator('input[type="date"]')]);

    // 3. Destinations & Detail
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/destinations');
    await stableSnapshot(page, 'destinations.png');

    await page.goto('/destinations/udaipur');
    await stableSnapshot(page, 'destination-detail.png');

    // 4. Flights & Hotels
    await page.goto('/flights');
    await stableSnapshot(page, 'flights.png', [page.locator('input[type="date"]')]);

    await page.goto('/hotels');
    await stableSnapshot(page, 'hotels.png', [page.locator('input[type="date"]')]);

    // 5. Bus Seat Selection Modal
    await page.goto('/buses');
    await page.getByRole('button', { name: /Select Seats/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await stableSnapshot(page, 'bus-seat-modal.png');

    // 6. Trip Planner & Login
    await page.goto('/trip-planner');
    await stableSnapshot(page, 'trip-planner.png', [page.locator('input[type="date"]')]);

    await page.goto('/login');
    await stableSnapshot(page, 'login.png');

    // 7. Customer Dashboard
    await loginAsCustomer();
    await stableSnapshot(page, 'customer-dashboard.png');

    // 8. Admin Dashboard
    await page.goto('/logout').catch(() => {});
    await loginAsAdmin();
    await stableSnapshot(page, 'admin-dashboard.png');
  });
});
