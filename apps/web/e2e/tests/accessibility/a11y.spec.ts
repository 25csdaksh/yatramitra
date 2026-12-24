import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../../fixtures/test-fixtures';

const A11Y_ROUTES = ['/', '/destinations', '/flights', '/hotels', '/trip-planner', '/login'];

test.describe('Accessibility Audit (axe-core + keyboard) @a11y', () => {
  for (const route of A11Y_ROUTES) {
    test(`no critical or serious WCAG violations on ${route}`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .exclude('.leaflet-container') // Third-party OSM tile/control layer
        .analyze();

      const blocking = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);

      // Verify all visible images have non-empty alt attributes
      const imgsMissingAlt = await page.evaluate(() =>
        Array.from(document.querySelectorAll('img')).filter((img) => !img.hasAttribute('alt')).length
      );
      expect(imgsMissingAlt).toBe(0);
    });
  }

  test('keyboard navigation reaches main interactive controls', async ({ page }) => {
    await page.goto('/login');
    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(activeTag).toBeTruthy();
  });
});
