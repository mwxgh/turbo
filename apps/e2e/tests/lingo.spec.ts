import { expect, test } from '@playwright/test'

test('Lingo: pick a language, then a course, and resume it later', async ({
  page,
}) => {
  await page.goto('/lingo')
  await expect(
    page.getByRole('heading', { name: 'Bạn muốn học tiếng gì?', level: 1 }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /^Học tiếp/ })).toHaveCount(0)

  const main = page.getByRole('main')
  await main.getByRole('link', { name: /Tiếng Nhật/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Tiếng Nhật', level: 1 }),
  ).toBeVisible()
  await expect(main.getByText('Đang chuẩn bị')).toBeVisible()
  await main.getByRole('link', { name: 'Đổi ngôn ngữ' }).click()

  await main.getByRole('link', { name: /Tiếng Anh/ }).click()
  await main.getByRole('link', { name: /TOEIC/ }).click()
  await expect(page).toHaveURL(/\/lingo\?exam=TOEIC_LR$/)
  await expect(
    page.getByRole('heading', { name: /TOEIC/, level: 1 }),
  ).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Lingo' })
  await expect(nav.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute(
    'aria-current',
    'page',
  )

  await page.goto('/lingo')
  await page.getByRole('link', { name: /^Học tiếp: TOEIC/ }).click()
  await expect(page).toHaveURL(/\/lingo\?exam=TOEIC_LR$/)

  // Basic English: a course without tests or roadmap, kept on pages that name no course
  await page.goto('/lingo?lang=en')
  await main.getByRole('link', { name: 'Tiếng Anh cơ bản' }).click()
  await expect(
    page.getByRole('heading', { name: 'Tiếng Anh cơ bản', level: 1 }),
  ).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Đề thi' })).toHaveCount(0)
  await nav.getByRole('link', { name: 'Bài học' }).click()
  await expect(page).toHaveURL(/\/lingo\/lessons\?exam=EN_BASIC$/)
  await nav.getByRole('link', { name: 'Học hôm nay' }).click()
  await expect(
    page.getByRole('heading', { name: 'Buổi học hôm nay', level: 1 }),
  ).toBeVisible()
  await nav.getByRole('link', { name: 'Hỏi AI' }).click()
  await expect(page).toHaveURL(/\/lingo\/chat$/)
  await page.reload()
  await expect(nav.getByRole('link', { name: 'Đề thi' })).toHaveCount(0)

  // A course that is not open yet sends back to the choice
  await page.goto('/lingo?exam=IELTS_AC')
  await expect(page).toHaveURL(/\/lingo$/)
})
