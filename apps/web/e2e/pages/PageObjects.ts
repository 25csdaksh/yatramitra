import { expect, type Page } from '@playwright/test';

export class HomePage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/');
    await expect(this.page.getByRole('heading', { name: /Explore More\. Spend Smarter\./i })).toBeVisible();
  }

  async selectSearchTab(name: 'Flights' | 'Hotels' | 'Trains' | 'Buses' | 'Cabs') {
    await this.page.getByRole('tab', { name: new RegExp(name, 'i') }).click();
  }

  async submitSearch() {
    await this.page.locator('form').first().getByRole('button', { name: /Search/i }).click();
  }
}

export class LoginPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/login');
    await expect(this.page.getByRole('heading', { name: /Welcome back/i })).toBeVisible();
  }

  async login(email: string, password: string) {
    await this.page.getByPlaceholder('traveller@yatramitra.in').fill(email);
    await this.page.getByPlaceholder('Enter your password').fill(password);
    await this.page.getByRole('button', { name: /Sign in/i }).click();
  }
}

export class SignupPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/register');
    await expect(this.page.getByRole('heading', { name: /Create your account/i })).toBeVisible();
  }

  async register(fullName: string, email: string, password: string, phone = '+919876543210') {
    await this.page.getByPlaceholder('Aarav Desai').fill(fullName);
    await this.page.getByPlaceholder('you@example.com').fill(email);
    await this.page.getByPlaceholder('+919876543210').fill(phone);
    await this.page.getByPlaceholder('Create a strong password').fill(password);
    await this.page.getByRole('button', { name: /Sign up/i }).click();
  }
}

export class DestinationsPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/destinations');
    await expect(this.page.getByRole('heading', { name: /Explore Indian Destinations/i })).toBeVisible();
  }

  async search(query: string) {
    await this.page.getByLabel('Search destinations').fill(query);
  }

  async filterByVibe(vibe: string) {
    await this.page.getByLabel('Filter by vibe').selectOption(vibe);
  }

  async filterByRegion(region: string) {
    await this.page.getByLabel('Filter by region').selectOption(region);
  }

  async filterByMaxBudget(budget: string) {
    await this.page.getByLabel('Filter by max budget').selectOption(budget);
  }
}

export class BookingCheckoutPage {
  constructor(public readonly page: Page) {}

  dialog() {
    return this.page.getByRole('dialog');
  }

  async fillPassenger(index: number, name: string, age: number, gender: 'male' | 'female' | 'other') {
    const dlg = this.dialog();
    const nameInputs = dlg.getByPlaceholder('Full name as per ID');
    await nameInputs.nth(index).fill(name);
    const selects = dlg.locator('select');
    await selects.nth(index).selectOption(gender);
    const ageInputs = dlg.locator('input[type="number"]');
    await ageInputs.nth(index).fill(String(age));
  }

  async applyCoupon(code: string) {
    const dlg = this.dialog();
    await dlg.getByPlaceholder('FIRSTTRIP10').fill(code);
    await dlg.getByRole('button', { name: /Apply/i }).click();
  }

  async reserveAndProceed() {
    await this.dialog().getByRole('button', { name: /Reserve & Review Payment/i }).click();
    await expect(this.dialog().getByRole('button', { name: /Complete Test Payment/i })).toBeVisible();
  }

  async completeDemoPayment(outcome: 'success' | 'failure' = 'success') {
    const dlg = this.dialog();
    if (outcome === 'failure') {
      await dlg.getByRole('button', { name: /Simulate Failed Payment/i }).click();
    } else {
      await dlg.getByRole('button', { name: /Complete Test Payment/i }).click();
    }
  }
}

export class FlightSearchPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/flights');
    await expect(this.page.getByRole('heading', { name: /^Flights$/i })).toBeVisible();
  }

  async bookFirstResult() {
    const btn = this.page.getByRole('button', { name: /Book Now/i }).first();
    await expect(btn).toBeVisible();
    await btn.click();
  }
}

export class HotelSearchPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/hotels');
    await expect(this.page.getByRole('heading', { name: /Hotels & Stays/i })).toBeVisible();
  }

  async openFirstHotel() {
    const btn = this.page.getByRole('button', { name: /View Rooms/i }).first();
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(this.page.getByRole('button', { name: /Book Room/i }).first()).toBeVisible();
  }

  async bookFirstRoom() {
    await this.page.getByRole('button', { name: /Book Room/i }).first().click();
  }
}

export class TrainSearchPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/trains');
    await expect(this.page.getByRole('heading', { name: /^Trains$/i })).toBeVisible();
  }

  async selectFirstTrainClass() {
    const classCard = this.page.locator('button:has-text("seats")').first();
    await expect(classCard).toBeVisible();
    await classCard.click();
  }
}

export class BusSearchPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/buses');
    await expect(this.page.getByRole('heading', { name: /^Buses$/i })).toBeVisible();
  }

  async openFirstBusSeatLayout() {
    const btn = this.page.getByRole('button', { name: /Select Seats/i }).first();
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(this.page.getByRole('dialog')).toBeVisible();
  }
}

export class CabSearchPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/cabs');
    await expect(this.page.getByRole('heading', { name: /Cabs & Transfers/i })).toBeVisible();
  }

  async reserveFirstCab() {
    const btn = this.page.getByRole('button', { name: /Reserve Cab/i }).first();
    await expect(btn).toBeVisible();
    await btn.click();
  }
}

export class HolidayPackagesPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/packages');
    await expect(this.page.getByRole('heading', { name: /Holiday Packages/i })).toBeVisible();
  }

  async openFirstPackage() {
    const btn = this.page.getByRole('button', { name: /View Itinerary & Book/i }).first();
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(this.page.getByRole('button', { name: /Book Package/i })).toBeVisible();
  }
}

export class TripPlannerPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/trip-planner');
    await expect(this.page.getByText('Step 1 of 10')).toBeVisible();
  }

  async nextStep() {
    await this.page.getByRole('button', { name: /^Next$/i }).click();
  }

  async prevStep() {
    await this.page.getByRole('button', { name: /^Back$/i }).click();
  }

  async generatePlan() {
    await this.page.getByRole('button', { name: /Generate Trip Plan|Quick-Generate/i }).first().click();
  }
}

export class CustomerDashboardPage {
  constructor(public readonly page: Page) {}

  async goto(section = '') {
    await this.page.goto(section ? `/dashboard/${section}` : '/dashboard');
  }
}

export class AdminDashboardPage {
  constructor(public readonly page: Page) {}

  async goto() {
    await this.page.goto('/admin');
    await expect(this.page.getByRole('heading', { name: /Operations Admin Panel/i })).toBeVisible();
  }

  async openSection(label: string) {
    await this.page.locator('aside').getByRole('button', { name: new RegExp(`^${label}$`, 'i') }).click();
  }
}
