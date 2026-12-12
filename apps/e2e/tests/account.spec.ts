import { expect, test } from '@playwright/test'

// Changing the password signs out other devices: a fresh account, never the shared test user
test.use({ storageState: { cookies: [], origins: [] } })

test('opens the account settings from the header, edits the profile and the password', async ({
  page,
}) => {
  const email = `e2e-account-${Date.now()}@example.com`
  await page.goto('/register')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('e2e password 123')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('button', { name: /^Tài khoản:/ })).toBeVisible()

  await page.getByRole('button', { name: /^Tài khoản:/ }).click()
  await page.getByRole('menuitem', { name: 'Cài đặt tài khoản' }).click()
  await expect(page).toHaveURL(/\/account$/)
  await expect(
    page.getByRole('heading', { name: 'Cài đặt tài khoản' }),
  ).toBeVisible()

  const current = page.getByLabel('Mật khẩu hiện tại')
  const next = page.getByLabel('Mật khẩu mới', { exact: true })
  const repeat = page.getByLabel('Nhập lại mật khẩu mới')
  const submit = page.getByRole('button', { name: 'Đổi mật khẩu' })

  await current.fill('e2e password 123')
  await next.fill('new e2e password 1')
  await repeat.fill('something else')
  await submit.click()
  await expect(page.getByText('Hai mật khẩu mới chưa khớp')).toBeVisible()

  await current.fill('wrong password')
  await repeat.fill('new e2e password 1')
  await submit.click()
  await expect(page.getByText('Không đổi được mật khẩu')).toBeVisible()

  await current.fill('e2e password 123')
  await submit.click()
  await expect(page.getByText(/^Đã đổi mật khẩu/)).toBeVisible()
  await expect(current).toHaveValue('')

  const username = `e2e.${Date.now()}`
  await page.getByLabel('Tên hiển thị').fill('E2E Account')
  await page.getByLabel('Username').fill(username)
  await page.getByRole('button', { name: 'Lưu thông tin' }).click()
  await expect(page.getByText('Đã lưu thông tin')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Tài khoản: E2E Account' }),
  ).toBeVisible()

  // The new password signs in, with the new username
  await page.getByRole('button', { name: /^Tài khoản:/ }).click()
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
  await page.getByLabel('Email or username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill('new e2e password 1')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('button', { name: /^Tài khoản:/ })).toBeVisible()
})
