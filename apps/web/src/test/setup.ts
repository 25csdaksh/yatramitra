import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Mock Recharts ResizeObserver for jsdom
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
window.scrollTo = vi.fn();
