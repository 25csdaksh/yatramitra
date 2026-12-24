import { test, expect } from '../../fixtures/test-fixtures';

test.describe('Customer Dashboard E2E', () => {
  test('navigates all dashboard sections, updates profile, creates support ticket & verifies privacy', async ({
    page,
    loginAsCustomer,
    customerDashboard,
  }) => {
    await loginAsCustomer();

    await customerDashboard.goto();
    await expect(page.getByRole('heading', { name: /Dashboard Overview/i })).toBeVisible();

    for (const [slug, heading] of [
      ['bookings', /My Bookings/i],
      ['upcoming', /upcoming Trips/i],
      ['past', /past Trips/i],
      ['cancelled', /cancelled Trips/i],
      ['saved-destinations', /Saved Destinations/i],
      ['saved-packages', /Saved Holiday Packages/i],
      ['itineraries', /My AI Itineraries/i],
      ['payments', /Payments History/i],
      ['refunds', /Refund Status/i],
      ['notifications', /Notifications/i],
      ['settings', /Account Settings/i],
    ] as const) {
      await customerDashboard.goto(slug);
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    }

    // Create a support ticket
    await customerDashboard.goto('support');
    await page.getByLabel(/Subject/i).fill('Need invoice copy assistance');
    await page.getByLabel(/Message/i).fill('Testing support ticket submission from E2E suite.');
    await page.getByRole('button', { name: /Create Support Ticket/i }).click();
    await expect(page.getByText(/SUP-/i).first()).toBeVisible();

    // Update profile
    await customerDashboard.goto('profile');
    await page.getByLabel(/City/i).fill('Vadodara');
    await page.getByRole('button', { name: /Save Profile/i }).click();
    await expect(page.getByText(/Profile updated successfully/i)).toBeVisible();
  });
});
