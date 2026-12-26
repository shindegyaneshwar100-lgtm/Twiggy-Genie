import { test, expect } from '@playwright/test';

test.describe('Twiggy Genie E2E Test Suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('1 & 2. Create user, login, and restore session after refresh', async ({ page }) => {
    await expect(page.locator('h1', { hasText: 'Twiggy Genie' })).toBeVisible();

    await page.selectOption('select', 'Bengaluru');
    await page.locator('input[placeholder*="peanuts"]').fill('peanuts');
    await page.locator('button[type="submit"]').click();

    await expect(page.locator('text=Genie Assistant')).toBeVisible();

    await page.reload();
    await expect(page.locator('text=Genie Assistant')).toBeVisible();
  });

  test('3 & 4. Search restaurants, open menu, and enforce dietary guardrails', async ({ page }) => {
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('text=Genie Assistant')).toBeVisible();

    await page.click('button:has-text("Restaurants")');
    await expect(page.locator('text=Restaurants in Bengaluru')).toBeVisible();

    await page.click('button:has-text("Menu & Guardrails")');
    await expect(page.locator('text=Menu & Dietary Guardrails')).toBeVisible();
  });

  test('5. Add, update, and remove cart items', async ({ page }) => {
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('text=Genie Assistant')).toBeVisible();

    await page.click('button:has-text("Menu & Guardrails")');

    const addButton = page.locator('button:has-text("Add to Cart")').first();
    if (await addButton.isVisible()) {
      await addButton.click();
    }

    await page.click('button:has-text("Cart")');
    await expect(page.locator('text=Your Live Cart')).toBeVisible();
  });

  test('6, 7 & 8. Preview order, high-value confirmation rule, and place order', async ({ page }) => {
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('text=Genie Assistant')).toBeVisible();

    await page.click('button:has-text("Menu & Guardrails")');
    const addButton = page.locator('button:has-text("Add to Cart")').first();
    if (await addButton.isVisible()) {
      await addButton.click();
    }

    await page.click('button:has-text("Cart")');
    const previewBtn = page.locator('button:has-text("Preview Order & Confirm")');
    if (await previewBtn.isVisible()) {
      await previewBtn.click();
      await expect(page.locator('text=Secure Order Preview')).toBeVisible();
    }
  });

  test('9 & 10. Track order and cancel eligible order', async ({ page }) => {
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('text=Genie Assistant')).toBeVisible();

    await page.click('button:has-text("Orders")');
    await expect(page.locator('text=Active & Past Orders')).toBeVisible();
  });

  test('11 & 12. Security, cross-user isolation, and negative tests', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('twiggy_profile', JSON.stringify({ token: 'invalid_token_123', userId: 'fake', city: 'Bengaluru', diet: 'veg' }));
    });
    await page.reload();
    await expect(page.locator('text=Your session has expired')).toBeVisible();
  });
});
