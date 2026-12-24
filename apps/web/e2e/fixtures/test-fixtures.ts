import { test as base, expect } from '@playwright/test';
import { TEST_ACCOUNTS } from '../helpers/api-helper';
import {
  AdminDashboardPage,
  BookingCheckoutPage,
  BusSearchPage,
  CabSearchPage,
  CustomerDashboardPage,
  DestinationsPage,
  FlightSearchPage,
  HolidayPackagesPage,
  HomePage,
  HotelSearchPage,
  LoginPage,
  SignupPage,
  TrainSearchPage,
  TripPlannerPage,
} from '../pages/PageObjects';

interface YatraFixtures {
  homePage: HomePage;
  loginPage: LoginPage;
  signupPage: SignupPage;
  destinationsPage: DestinationsPage;
  flightPage: FlightSearchPage;
  hotelPage: HotelSearchPage;
  trainPage: TrainSearchPage;
  busPage: BusSearchPage;
  cabPage: CabSearchPage;
  packagesPage: HolidayPackagesPage;
  tripPlannerPage: TripPlannerPage;
  customerDashboard: CustomerDashboardPage;
  adminDashboard: AdminDashboardPage;
  checkoutPage: BookingCheckoutPage;
  loginAsCustomer: () => Promise<void>;
  loginAsAdmin: () => Promise<void>;
}

export const test = base.extend<YatraFixtures>({
  homePage: async ({ page }, use) => use(new HomePage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  signupPage: async ({ page }, use) => use(new SignupPage(page)),
  destinationsPage: async ({ page }, use) => use(new DestinationsPage(page)),
  flightPage: async ({ page }, use) => use(new FlightSearchPage(page)),
  hotelPage: async ({ page }, use) => use(new HotelSearchPage(page)),
  trainPage: async ({ page }, use) => use(new TrainSearchPage(page)),
  busPage: async ({ page }, use) => use(new BusSearchPage(page)),
  cabPage: async ({ page }, use) => use(new CabSearchPage(page)),
  packagesPage: async ({ page }, use) => use(new HolidayPackagesPage(page)),
  tripPlannerPage: async ({ page }, use) => use(new TripPlannerPage(page)),
  customerDashboard: async ({ page }, use) => use(new CustomerDashboardPage(page)),
  adminDashboard: async ({ page }, use) => use(new AdminDashboardPage(page)),
  checkoutPage: async ({ page }, use) => use(new BookingCheckoutPage(page)),
  loginAsCustomer: async ({ page }, use) => {
    await use(async () => {
      const lp = new LoginPage(page);
      await lp.goto();
      await lp.login(TEST_ACCOUNTS.customer.email, TEST_ACCOUNTS.customer.password);
      await expect(page).toHaveURL(/\/dashboard/);
    });
  },
  loginAsAdmin: async ({ page }, use) => {
    await use(async () => {
      const lp = new LoginPage(page);
      await lp.goto();
      await lp.login(TEST_ACCOUNTS.admin.email, TEST_ACCOUNTS.admin.password);
      await expect(page).toHaveURL(/\/admin/);
    });
  },
});

export { expect };
