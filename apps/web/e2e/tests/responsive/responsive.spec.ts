import { test, expect } from '../../fixtures/test-fixtures';

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

test.describe('Responsive Viewport E2E', () => {
  for (const vp of VIEWPORTS) {
    test(`zero horizontal overflow across core pages at ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const path of ['/', '/destinations', '/flights', '/hotels', '/buses', '/trip-planner', '/login']) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1
        );
        expect(hasOverflow, `Horizontal overflow detected on ${path} at ${vp.width}px`).toBe(false);
      }

      if (vp.width < 1280) {
        const drawerBtn = page.getByLabel('Toggle navigation menu');
        await expect(drawerBtn).toBeVisible();
        await drawerBtn.click();
        await expect(drawerBtn).toHaveAttribute('aria-expanded', 'true');
        await drawerBtn.click();
      }
    });
  }
});
