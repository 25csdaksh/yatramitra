import { test, expect } from '../../fixtures/test-fixtures';
import { TEST_ACCOUNTS } from '../../helpers/api-helper';

test.describe('Authentication E2E', () => {
  test('signup validates inputs, toggles password, shows strength meter, verifies email & rejects duplicates', async ({
    page,
    signupPage,
  }) => {
    const uniqueEmail = `e2e.user.${Date.now()}@example.com`;
    await signupPage.goto();

    // Password strength & visibility toggle
    const pwdInput = page.getByPlaceholder('Create a strong password');
    await pwdInput.fill('Strong@123');
    await expect(page.getByText('Uppercase')).toBeVisible();
    await expect(page.getByText('Symbol')).toBeVisible();

    await page.getByLabel('Show password').click();
    await expect(pwdInput).toHaveAttribute('type', 'text');

    // Valid registration
    await signupPage.register('E2E Traveller', uniqueEmail, 'Strong@Password123');
    await expect(page.getByRole('heading', { name: /Account Created/i })).toBeVisible();

    // Demo verification link works
    await page.getByRole('link', { name: /Verify Email Now/i }).click();
    await page.getByRole('button', { name: /Confirm Email Verification/i }).click();
    await expect(page.getByText(/verified successfully/i)).toBeVisible();

    // Duplicate email rejected
    await signupPage.goto();
    await signupPage.register('Duplicate User', uniqueEmail, 'Strong@Password123');
    await expect(page.getByRole('alert')).toContainText(/already exists/i);
  });

  test('login handles empty fields, invalid password, unknown email, persistence & logout', async ({
    page,
    loginPage,
  }) => {
    await loginPage.goto();

    // Empty submit
    await page.getByRole('button', { name: /Sign in/i }).click();
    await expect(page.getByText(/valid email/i)).toBeVisible();

    // Wrong password
    await loginPage.login(TEST_ACCOUNTS.customer.email, 'WrongPass@999');
    await expect(page.getByRole('alert')).toContainText(/Invalid email or password/i);

    // Unknown account
    await loginPage.login('nobody.missing@example.com', 'Strong@123');
    await expect(page.getByRole('alert')).toContainText(/Invalid email or password/i);

    // Valid login + session persistence across reload
    await loginPage.login(TEST_ACCOUNTS.customer.email, TEST_ACCOUNTS.customer.password);
    await expect(page).toHaveURL(/\/dashboard/);
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);

    // Customer cannot access admin page (redirected back to /dashboard)
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/dashboard/);

    // Logout via profile dropdown
    await page.getByRole('button', { name: /Aarav/i }).click();
    await page.getByRole('menuitem', { name: /Sign out/i }).click();
    await expect(page).toHaveURL('/');

    // Protected route redirects to login
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('password recovery validates email & completes demo reset flow', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.getByPlaceholder('you@example.com').fill(TEST_ACCOUNTS.customer.email);
    await page.getByRole('button', { name: /Send Reset Link/i }).click();

    await expect(page.getByRole('link', { name: /Open Reset Password Link/i })).toBeVisible();
    await page.getByRole('link', { name: /Open Reset Password Link/i }).click();
    await expect(page.getByRole('heading', { name: /Choose a new password/i })).toBeVisible();

    const newPwd = page.getByPlaceholder(/Min 8 chars/i);
    await newPwd.fill('Travel@Yatra2026!');
    await page.getByRole('button', { name: /Update Password/i }).click();
    await expect(page.getByText(/Password updated/i)).toBeVisible();
  });
});
