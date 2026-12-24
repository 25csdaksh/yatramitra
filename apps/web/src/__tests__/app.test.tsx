import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { formatDuration, formatINR, rupeesToPaise } from '@yatra-mitra/shared';
import { AuthProvider } from '../context/AuthContext';
import { Navbar } from '../components/layout/Navbar';
import { LoginPage } from '../pages/AuthPages';
import HomePage from '../pages/HomePage';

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

describe('Yatra Mitra Frontend', () => {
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

  it('switches UI language in Navbar between English, Gujarati, and Hindi', async () => {
    renderWithProviders(<Navbar />);
    expect(screen.getByText('Flights')).toBeInTheDocument();

    const selector = screen.getByLabelText('Select language');
    fireEvent.change(selector, { target: { value: 'gu' } });
    expect(screen.getByText('ફ્લાઇટ્સ')).toBeInTheDocument();

    fireEvent.change(selector, { target: { value: 'hi' } });
    expect(screen.getByText('फ़्लाइट्स')).toBeInTheDocument();
  });

  it('renders Homepage hero heading, search tabs, and demo badge', () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByRole('heading', { name: /Explore More\. Spend Smarter\./i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Flights/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Hotels/i })).toBeInTheDocument();
    expect(screen.getByText(/Demo Mode/i)).toBeInTheDocument();
  });

  it('validates empty LoginPage submit without crashing', async () => {
    renderWithProviders(<LoginPage />);
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
  });
});
