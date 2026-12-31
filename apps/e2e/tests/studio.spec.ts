import { expect, test } from '@playwright/test'

// Content comes from fixtures/studio-content.json (prepare-db.ts); progress is per user and shared between runs
test.describe('Studio', () => {
  test('follows a roadmap to a lesson, passes its quiz and goes on', async ({
    page,
  }) => {
    await page.goto('/studio')
    // The next lesson, or a roadmap to pick once there is none
    await expect(page.locator('#next-heading')).toBeVisible()
    const nav = page.getByRole('navigation', { name: 'Studio' })
    await nav.getByRole('link', { name: 'Lộ trình' }).click()
    await expect(page).toHaveURL(/\/studio\/roadmaps$/)
    await page.getByRole('link', { name: /^Frontend/ }).click()
    await expect(
      page.getByRole('heading', { name: 'Lộ trình Frontend', level: 1 }),
    ).toBeVisible()

    // The step is open while it is the current one, folded once finished (earlier runs)
    const steps = page.getByRole('list', { name: 'Các bước' })
    await steps
      .locator('details')
      .first()
      .evaluate((d) => {
        ;(d as HTMLDetailsElement).open = true
      })
    await steps.getByRole('link', { name: /Biến và kiểu dữ liệu/ }).click()
    await expect(
      page.getByRole('heading', { name: 'Biến và kiểu dữ liệu', level: 1 }),
    ).toBeVisible()
    await expect(page.getByText(/^Bài 1\/1/)).toBeVisible()
    // Highlighted code block from the Markdown
    await expect(page.locator('pre code.language-js').first()).toBeVisible()

    const quiz = page.getByRole('region', { name: 'Kiểm tra nhanh' })
    await quiz.getByRole('radio', { name: 'const' }).check()
    await quiz.getByRole('radio', { name: 'false' }).check()
    await quiz.getByRole('radio', { name: "'object'" }).check()
    await quiz.getByRole('button', { name: 'Nộp bài' }).click()
    await expect(quiz.getByText('Đúng 3/3')).toBeVisible()
    await expect(page.getByText('Đã học xong').first()).toBeVisible()

    await nav.getByRole('link', { name: 'Ôn tập' }).click()
    await expect(
      page.getByRole('heading', { name: 'Ôn tập', level: 1 }),
    ).toBeVisible()
  })

  test('finds tracks in the library and links frameworks with their languages', async ({
    page,
  }) => {
    // Old group pages land on their tab of the library
    await page.goto('/studio/patterns')
    await expect(page).toHaveURL(/\/studio\/library\?category=patterns$/)
    await expect(
      page.getByRole('button', { name: 'Design pattern' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByRole('link', { name: /Pattern hành vi/ }),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Tất cả' }).click()
    await page.getByLabel('Tìm chủ đề').fill('react')
    await expect(
      page.getByRole('link', { name: /Pattern hành vi/ }),
    ).toBeHidden()
    await page.getByRole('link', { name: /^React/ }).click()

    const before = page.getByRole('region', { name: 'Cần biết trước' })
    await before.getByRole('link', { name: /^JavaScript/ }).click()
    await expect(
      page.getByRole('heading', { name: 'JavaScript', level: 1 }),
    ).toBeVisible()
    await expect(
      page
        .getByRole('region', { name: 'Framework dùng JavaScript' })
        .getByRole('link', { name: /^React/ }),
    ).toBeVisible()
  })

  test('sends the old project generator to the overview', async ({ page }) => {
    await page.goto('/studio/generator')
    await expect(page).toHaveURL(/\/studio$/)
    await expect(
      page
        .getByRole('navigation', { name: 'Studio' })
        .getByRole('link', { name: 'Tạo project' }),
    ).toHaveCount(0)
  })
})
