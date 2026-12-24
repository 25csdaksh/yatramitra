import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { formatDuration, formatINR, rupeesToPaise } from '@yatra-mitra/shared';
import { AuthProvider } from '../context/AuthContext';
import { Navbar } from '../components/layout/Navbar';
import { LoginPage, RegisterPage } from '../pages/AuthPages';
import HomePage from '../pages/HomePage';
import TripPlannerPage from '../pages/TripPlannerPage';

function renderWithProviders(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <BrowserRouter>{ui}</BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe('Yatra Mitra Frontend — Phase 02 Suite', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const s = String(url);
        if (s.includes('/auth/me')) {
          return new Response(JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }), {
            status: 401,
          });
        }
        return new Response(JSON.stringify({ success: true, data: [], demoMode: true }), { status: 200 });
      })
    );
  });

  it('formats INR paise and duration accurately', () => {
    expect(rupeesToPaise(1000)).toBe(100000);
    expect(formatINR(100000)).toContain('1,000');
    expect(formatDuration(135)).toBe('2h 15m');
    expect(formatDuration(45)).toBe('45m');
  });

  it('switches UI language in Navbar and opens mobile drawer', () => {
    renderWithProviders(<Navbar />);
    expect(screen.getByText('Flights')).toBeInTheDocument();

    const selector = screen.getByLabelText('Select language');
    fireEvent.change(selector, { target: { value: 'gu' } });
    expect(screen.getByText('ફ્લાઇટ્સ')).toBeInTheDocument();

    fireEvent.change(selector, { target: { value: 'hi' } });
    expect(screen.getByText('फ़्लाइट्स')).toBeInTheDocument();

    const mobileBtn = screen.getByLabelText('Toggle navigation menu');
    fireEvent.click(mobileBtn);
    expect(mobileBtn).toHaveAttribute('aria-expanded', 'true');
  });

  it('renders Homepage hero and switches category search fields dynamically', () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByRole('heading', { name: /Explore More\. Spend Smarter\./i })).toBeInTheDocument();

    // Hotels tab displays Check-in / Check-out / Rooms / Guests
    fireEvent.click(screen.getByRole('tab', { name: /Hotels/i }));
    expect(screen.getByText('Check-in')).toBeInTheDocument();
    expect(screen.getByText('Check-out')).toBeInTheDocument();
    expect(screen.getByText('Rooms')).toBeInTheDocument();

    // Cabs tab displays Pickup / Time / Trip Type
    fireEvent.click(screen.getByRole('tab', { name: /Cabs/i }));
    expect(screen.getByText('Trip Type')).toBeInTheDocument();
    expect(screen.getByText('Time')).toBeInTheDocument();
  });

  it('validates LoginPage and supports password visibility toggle & strength meter on RegisterPage', async () => {
    renderWithProviders(<LoginPage />);
    const toggleBtn = screen.getByLabelText('Show password');
    fireEvent.click(toggleBtn);
    expect(screen.getByLabelText('Hide password')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();

    renderWithProviders(<RegisterPage />);
    const pwdInput = screen.getByPlaceholderText('Create a strong password');
    fireEvent.change(pwdInput, { target: { value: 'Strong@123' } });
    expect(screen.getByText('Uppercase')).toBeInTheDocument();
    expect(screen.getByText('Symbol')).toBeInTheDocument();
  });

  it('navigates through the 10-step AI Trip Planner wizard', () => {
    renderWithProviders(<TripPlannerPage />);
    expect(screen.getByText('Step 1 of 10')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText('Step 2 of 10')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Back/i }));
    expect(screen.getByText('Step 1 of 10')).toBeInTheDocument();
  });
});
