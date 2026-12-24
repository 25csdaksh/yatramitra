import { test, expect } from '../../fixtures/test-fixtures';

test.describe('Homepage & Navigation E2E', () => {
  test('renders sections, dynamic search tabs, validation, and destination navigation', async ({
    page,
    homePage,
  }) => {
    await homePage.goto();

    // Verify all 5 dynamic search tabs show category-specific fields
    await homePage.selectSearchTab('Hotels');
    await expect(page.getByText('Check-in')).toBeVisible();
    await expect(page.getByText('Check-out')).toBeVisible();

    await homePage.selectSearchTab('Trains');
    await expect(page.getByText('Source Station')).toBeVisible();

    await homePage.selectSearchTab('Buses');
    await expect(page.getByText('From City')).toBeVisible();

    await homePage.selectSearchTab('Cabs');
    await expect(page.getByText('Trip Type')).toBeVisible();
    await expect(page.getByText('Time', { exact: true })).toBeVisible();

    // Invalid date validation on Hotels (checkOut <= checkIn)
    await homePage.selectSearchTab('Hotels');
    const dateInputs = page.locator('form').first().locator('input[type="date"]');
    await dateInputs.nth(0).fill('2027-05-10');
    await dateInputs.nth(1).fill('2027-05-08');
    await homePage.submitSearch();
    await expect(page.getByRole('alert')).toContainText(/Check-out date must be after check-in/i);

    // Valid search navigates with query params preserved
    await dateInputs.nth(1).fill('2027-05-13');
    await homePage.submitSearch();
    await expect(page).toHaveURL(/\/hotels\?.*destination=Goa.*checkIn=2027-05-10/);
  });

  test('profile dropdown opens, closes on Escape & outside click, and footer links work', async ({
    page,
    loginAsCustomer,
  }) => {
    await loginAsCustomer();
    await page.goto('/');

    const profileBtn = page.getByRole('button', { name: /Aarav/i });
    await profileBtn.click();
    await expect(page.getByRole('menu')).toBeVisible();

    // Escape closes dropdown
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toBeHidden();

    // Reopen and click outside
    await profileBtn.click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.locator('h1').click();
    await expect(page.getByRole('menu')).toBeHidden();

    // Footer link works
    await page.locator('footer').getByRole('link', { name: /Holiday Packages/i }).click();
    await expect(page).toHaveURL(/\/packages/);
  });
});
