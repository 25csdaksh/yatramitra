import { test, expect } from '../../fixtures/test-fixtures';

test.describe('Admin Dashboard E2E', () => {
  test('admin navigates analytics, inventory, coupons, confirmation dialog, audit logs & CSV export', async ({
    page,
    loginAsAdmin,
    adminDashboard,
  }) => {
    await loginAsAdmin();
    await adminDashboard.goto();

    await expect(page.getByText('Total Users')).toBeVisible();
    await expect(page.getByText('Verified Revenue')).toBeVisible();

    // Users & Bookings
    await adminDashboard.openSection('Users');
    await expect(page.getByText('traveller@yatramitra.in')).toBeVisible();

    await adminDashboard.openSection('Bookings');
    await expect(page.getByRole('link', { name: /Export Bookings CSV/i })).toBeVisible();

    // Coupons creation + delete confirmation dialog
    await adminDashboard.openSection('Coupons');
    const code = `E2E${Date.now().toString().slice(-5)}`;
    await page.getByPlaceholder(/CODE/i).fill(code);
    await page.getByPlaceholder(/Title/i).fill('E2E Test Coupon');
    await page.getByRole('button', { name: /Create Flat ₹400 Coupon/i }).click();
    await expect(page.getByText(code)).toBeVisible();

    // Delete confirmation modal
    await page.getByLabel('Delete E2E Test Coupon').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Delete Permanently/i }).click();
    await expect(page.getByText(/Deleted "E2E Test Coupon"/i)).toBeVisible();

    // Audit Logs & Settings
    await adminDashboard.openSection('Audit Logs');
    await expect(page.getByText(/ADMIN_CREATE_COUPON/i).first()).toBeVisible();

    await adminDashboard.openSection('Settings');
    await expect(page.getByText('demo_mode')).toBeVisible();
  });

  test('unauthenticated requests to admin API are rejected with 401', async ({ page }) => {
    const res = await page.request.get('/api/v1/admin/analytics');
    expect(res.status()).toBe(401);
  });
});
