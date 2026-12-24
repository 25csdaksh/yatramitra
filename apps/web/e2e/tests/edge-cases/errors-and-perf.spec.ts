import { test, expect } from '../../fixtures/test-fixtures';

test.describe('Error Handling, Edge Cases & Performance Instrumentation', () => {
  test('handles empty search results, invalid coupon & simulated payment failure cleanly', async ({
    page,
    loginAsCustomer,
    flightPage,
    checkoutPage,
  }) => {
    // Empty search results on Destinations
    await page.goto('/destinations?search=NonExistentAtlantisXYZ');
    await expect(page.getByText(/No destinations matched/i)).toBeVisible();

    // Invalid coupon + failed demo payment
    await loginAsCustomer();
    await flightPage.goto();
    await flightPage.bookFirstResult();
    await checkoutPage.fillPassenger(0, 'Aarav Desai', 28, 'male');
    await checkoutPage.applyCoupon('INVALIDCOUPON999');
    await expect(checkoutPage.dialog().getByRole('alert')).toContainText(/invalid or expired/i);

    await checkoutPage.dialog().getByPlaceholder('FIRSTTRIP10').fill('');
    await checkoutPage.reserveAndProceed();
    await checkoutPage.completeDemoPayment('failure');
    await expect(checkoutPage.dialog().getByText(/Payment Failed — Inventory Released/i)).toBeVisible();
  });

  test('shows meaningful error banner when backend API returns 500 or times out', async ({ page }) => {
    await page.route('**/api/v1/destinations**', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Simulated outage' } }) })
    );
    await page.goto('/destinations');
    await expect(page.getByRole('alert')).toContainText(/Could not load destinations/i);
  });

  test('collects initial page load metrics with zero JS errors or failed local assets', async ({ page }) => {
    const pageErrors: string[] = [];
    const failedAssets: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.url().startsWith('http://localhost:5175/images/') && res.status() >= 400) {
        failedAssets.push(`${res.status()} ${res.url()}`);
      }
    });

    const start = Date.now();
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const loadMs = Date.now() - start;

    expect(pageErrors).toEqual([]);
    expect(failedAssets).toEqual([]);
    expect(loadMs).toBeLessThan(15_000);
  });
});
