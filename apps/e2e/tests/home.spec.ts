import { expect, test } from '@playwright/test'

test('home lists the apps and the support card', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('heading', { name: 'Where to grow today', level: 1 }),
  ).toBeVisible()
  // Today across the apps, from the planner (ADR 0039)
  const today = page.getByRole('region', { name: /^Today/ })
  await expect(today.getByRole('link', { name: 'Open Planner' })).toBeVisible()
  // `first()`: admins also see Lingo Teach
  for (const name of ['Studio', 'Lingo'])
    await expect(
      page.getByRole('link', { name: new RegExp(name) }).first(),
    ).toBeVisible()
  // Reference apps stay reachable by URL only
  for (const name of ['Hellos', 'Chat', 'Files'])
    await expect(
      page.getByRole('link', { name: new RegExp(name) }),
    ).toHaveCount(0)
  // The Ko-fi panel itself is not opened: e2e stays off the network
  await expect(
    page.getByRole('heading', { name: 'Buy me a coffee', level: 2 }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: /Support/ })).toBeVisible()
})

test('opens an app from its card and comes back from its sidebar', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('region', { name: 'Apps' })
    .getByRole('link', { name: /Studio/ })
    .click()
  await expect(page).toHaveURL(/\/studio$/)
  await expect(
    page.getByRole('heading', { name: 'Studio', level: 1 }),
  ).toBeVisible()
  // The top bar names the app and the section
  const where = page.getByRole('navigation', { name: 'Vị trí' })
  await expect(where).toContainText('Studio')
  await expect(where.getByText('Tổng quan')).toHaveAttribute(
    'aria-current',
    'page',
  )

  await page.getByRole('button', { name: 'Studio: đổi ứng dụng' }).click()
  await page.getByRole('menuitem', { name: 'Tất cả ứng dụng' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('switches the theme in one click from the header and keeps it', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/', { waitUntil: 'networkidle' })
  const html = page.locator('html')
  await expect(html).not.toHaveClass(/\bdark\b/)

  await page.getByRole('button', { name: 'Toggle theme' }).click()
  await expect(html).toHaveClass(/\bdark\b/)

  // Stored in localStorage ("theme"): still dark after a reload
  await page.reload()
  await expect(html).toHaveClass(/\bdark\b/)
})
