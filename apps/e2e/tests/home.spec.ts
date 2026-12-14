import { expect, test } from '@playwright/test'

test('home lists the apps and Support in the top bar', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('heading', { name: 'Where to grow today', level: 1 }),
  ).toBeVisible()
  // The apps live in the top bar only
  const apps = page.getByRole('navigation', { name: 'Ứng dụng' })
  for (const name of ['Studio', 'Planner', 'Lingo'])
    await expect(apps.getByRole('link', { name })).toBeVisible()
  // Support sits with the apps; the Ko-fi panel is not opened (e2e stays off the network)
  await expect(apps.getByRole('button', { name: 'Support' })).toBeVisible()
})

test('opens an app from the top bar and comes back from its sidebar', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Ứng dụng' })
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

  await page.getByRole('link', { name: 'Turbo Dev: trang chủ' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('on a phone the apps drop down from the menu, the rest from the avatar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 414, height: 896 })
  await page.goto('/')
  // Nothing in the top bar spills past the screen
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  await expect(page.getByRole('navigation', { name: 'Ứng dụng' })).toBeHidden()

  await page.getByRole('button', { name: 'Menu ứng dụng' }).click()
  await page.getByRole('menuitem', { name: 'Planner' }).click()
  await expect(page).toHaveURL(/\/planner/)

  await page.getByRole('button', { name: /^Tài khoản/ }).click()
  await expect(page.getByRole('menuitem', { name: /Thông báo/ })).toBeVisible()
  await expect(
    page.getByRole('menuitem', { name: /Giao diện (sáng|tối)/ }),
  ).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Đăng xuất' })).toBeVisible()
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
