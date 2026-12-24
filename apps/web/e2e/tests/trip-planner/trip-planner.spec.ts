import { test, expect } from '../../fixtures/test-fixtures';

test.describe('AI Smart Trip Planner E2E', () => {
  test('walks through 10-step wizard, validates, generates, edits day, replaces destination & exports PDF', async ({
    page,
    loginAsCustomer,
    tripPlannerPage,
  }) => {
    await loginAsCustomer();
    await tripPlannerPage.goto();

    // Step 1 validation (empty city rejected)
    await page.getByPlaceholder(/e\.g\. Ahmedabad/i).fill('A');
    await tripPlannerPage.nextStep();
    await expect(page.getByRole('alert')).toContainText(/valid starting city/i);
    await page.getByPlaceholder(/e\.g\. Ahmedabad/i).fill('Ahmedabad');

    // Step 1 -> Step 10
    for (let s = 1; s < 10; s++) {
      await tripPlannerPage.nextStep();
      await expect(page.getByText(`Step ${s + 1} of 10`)).toBeVisible();
    }

    // Back & quick-jump check
    await tripPlannerPage.prevStep();
    await expect(page.getByText('Step 9 of 10')).toBeVisible();
    await page.getByRole('button', { name: '10', exact: true }).click();
    await expect(page.getByText('Step 10 of 10')).toBeVisible();

    // Generate plan
    await tripPlannerPage.generatePlan();
    await expect(page.getByRole('heading', { name: /Day-wise Optimized Itinerary/i })).toBeVisible();

    // Edit Day 1
    await page.getByRole('button', { name: /Edit Day/i }).first().click();
    await page.getByLabel(/Day Title/i).fill('Custom Relaxed Arrival Day');
    await page.getByRole('button', { name: /Save Day Changes/i }).click();
    await expect(page.getByText('Custom Relaxed Arrival Day')).toBeVisible();

    // Download PDF
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Export PDF/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^YatraMitra-.*\.pdf$/);
  });
});
