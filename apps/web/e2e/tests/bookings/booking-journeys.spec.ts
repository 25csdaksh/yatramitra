import { test, expect } from '../../fixtures/test-fixtures';

test.describe('Complete Booking Journeys E2E', () => {
  test('Flight booking: search, coupon, demo checkout, confirmation, details & invoice PDF', async ({
    page,
    loginAsCustomer,
    flightPage,
    checkoutPage,
  }) => {
    await loginAsCustomer();
    await flightPage.goto();
    await flightPage.bookFirstResult();

    await checkoutPage.fillPassenger(0, 'Aarav Desai', 29, 'male');
    await checkoutPage.applyCoupon('FIRSTTRIP10');
    await expect(checkoutPage.dialog().getByText(/Applied FIRSTTRIP10/i)).toBeVisible();

    await checkoutPage.reserveAndProceed();
    await checkoutPage.completeDemoPayment('success');

    await expect(checkoutPage.dialog().getByText(/Booking Confirmed \(Demo Mode\)/i)).toBeVisible();

    // Verify invoice PDF download triggers cleanly
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      checkoutPage.dialog().getByRole('button', { name: /Download Invoice PDF/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^YatraMitra-YM-FLT-.*\.pdf$/);

    await checkoutPage.dialog().getByRole('button', { name: /View in My Trips/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/bookings/);
  });

  test('Hotel booking: search, room selection, demo payment & invoice download', async ({
    page,
    loginAsCustomer,
    hotelPage,
    checkoutPage,
  }) => {
    await loginAsCustomer();
    await hotelPage.goto();
    await hotelPage.openFirstHotel();
    await hotelPage.bookFirstRoom();

    await checkoutPage.fillPassenger(0, 'Aarav Desai', 30, 'male');
    await checkoutPage.fillPassenger(1, 'Diya Desai', 28, 'female');
    await checkoutPage.reserveAndProceed();
    await checkoutPage.completeDemoPayment('success');

    await expect(checkoutPage.dialog().getByText(/Booking Confirmed \(Demo Mode\)/i)).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      checkoutPage.dialog().getByRole('button', { name: /Download Invoice PDF/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^YatraMitra-YM-HTL-.*\.pdf$/);
  });

  test('Bus booking: female-only seat enforcement, booking confirmation & duplicate seat lock', async ({
    page,
    loginAsCustomer,
    busPage,
    checkoutPage,
  }) => {
    await loginAsCustomer();
    await busPage.goto();
    await busPage.openFirstBusSeatLayout();

    // Select L1A (female_only seat)
    const ladiesSeat = page.getByRole('dialog').locator('button:has-text("L1A")');
    await ladiesSeat.click();
    await page.getByRole('dialog').getByRole('button', { name: /Continue to Passenger Details/i }).click();

    // Male passenger attempting female-only seat must be blocked by server
    await checkoutPage.fillPassenger(0, 'Male Traveller', 27, 'male');
    await checkoutPage.dialog().getByRole('button', { name: /Reserve & Review Payment/i }).click();
    await expect(checkoutPage.dialog().getByRole('alert')).toContainText(/female passengers only/i);

    // Switch passenger to female -> succeeds
    await checkoutPage.fillPassenger(0, 'Diya Desai', 26, 'female');
    await checkoutPage.reserveAndProceed();
    await checkoutPage.completeDemoPayment('success');
    await expect(checkoutPage.dialog().getByText(/Booking Confirmed \(Demo Mode\)/i)).toBeVisible();

    // Reopen same bus & verify L1A is now disabled/reserved
    await busPage.goto();
    await busPage.openFirstBusSeatLayout();
    await expect(page.getByRole('dialog').locator('button:has-text("L1A")')).toBeDisabled();
  });

  test('Train booking: verifies demo disclosure & completes demo booking', async ({
    page,
    loginAsCustomer,
    trainPage,
    checkoutPage,
  }) => {
    await loginAsCustomer();
    await trainPage.goto();
    await expect(page.getByText(/do not issue real Indian Railways \/ IRCTC tickets/i)).toBeVisible();

    await trainPage.selectFirstTrainClass();
    await checkoutPage.fillPassenger(0, 'Aarav Desai', 31, 'male');
    await checkoutPage.reserveAndProceed();
    await checkoutPage.completeDemoPayment('success');
    await expect(checkoutPage.dialog().getByText(/Booking Confirmed \(Demo Mode\)/i)).toBeVisible();
  });

  test('Cab booking: fare summary & demo booking confirmation', async ({
    loginAsCustomer,
    cabPage,
    checkoutPage,
  }) => {
    await loginAsCustomer();
    await cabPage.goto();
    await cabPage.reserveFirstCab();

    await checkoutPage.fillPassenger(0, 'Aarav Desai', 31, 'male');
    await checkoutPage.reserveAndProceed();
    await checkoutPage.completeDemoPayment('success');
    await expect(checkoutPage.dialog().getByText(/Booking Confirmed \(Demo Mode\)/i)).toBeVisible();
  });

  test('Holiday Package booking: itinerary detail & demo booking confirmation', async ({
    page,
    loginAsCustomer,
    packagesPage,
    checkoutPage,
  }) => {
    await loginAsCustomer();
    await packagesPage.goto();
    await packagesPage.openFirstPackage();
    await expect(page.getByRole('heading', { name: /Day-wise Itinerary/i })).toBeVisible();

    await page.getByRole('button', { name: /Book Package/i }).click();
    await checkoutPage.fillPassenger(0, 'Aarav Desai', 31, 'male');
    await checkoutPage.fillPassenger(1, 'Diya Desai', 29, 'female');
    await checkoutPage.reserveAndProceed();
    await checkoutPage.completeDemoPayment('success');
    await expect(checkoutPage.dialog().getByText(/Booking Confirmed \(Demo Mode\)/i)).toBeVisible();
  });
});
