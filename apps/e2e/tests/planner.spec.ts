import { type Locator, expect, test } from '@playwright/test'

// Tests share the database with other runs: unique, recognisable titles.
const unique = (label: string) =>
  `e2e ${label} ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

/**
 * Drags `title` from `from` onto `to` until it shows up there. shortcut: retries because an HTML5
 * drag right after a client navigation in `next dev` sometimes lands before the board reacts;
 * drop the retry if it ever hides a real failure.
 */
async function dragUntilThere(from: Locator, to: Locator, title: string) {
  await expect(async () => {
    if ((await to.getByText(title).count()) === 0)
      await from.getByText(title).dragTo(to)
    await expect(to.getByText(title)).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 15_000 })
}

test.describe('Planner', () => {
  test('is linked from the home page and opens on Today', async ({ page }) => {
    await page.goto('/')
    await page
      .getByRole('navigation', { name: 'Ứng dụng' })
      .getByRole('link', { name: /Planner/ })
      .click()
    await expect(page).toHaveURL(/\/planner$/)
    await expect(
      page.getByRole('heading', { level: 1, name: /^Chào buổi/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Hôm nay', exact: true }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(
      page.getByRole('region', { name: 'Lịch hôm nay' }),
    ).toBeVisible()

    await page.getByRole('link', { name: 'Lịch', exact: true }).click()
    await expect(page).toHaveURL(/\/planner\/calendar$/)
    await expect(page.getByRole('tab', { name: 'Tháng' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('sends old links to the new pages', async ({ page }) => {
    await page.goto('/planner/tasks?view=week')
    await expect(page).toHaveURL(/\/planner\/calendar\?view=week$/)
    await expect(page.getByRole('tab', { name: 'Tuần' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await page.goto('/planner?view=day')
    await expect(page).toHaveURL(/\/planner\/calendar\?view=day$/)
    await page.goto('/planner/list')
    await expect(page).toHaveURL(/\/planner\/all$/)
    await page.goto('/planner/report')
    await expect(page).toHaveURL(/\/planner\/review$/)
  })

  test('a daily task comes back once it is done, and the week review can undo', async ({
    page,
  }) => {
    const title = unique('daily')
    await page.goto('/planner')
    await page
      .getByRole('textbox', { name: 'Hôm nay bạn muốn làm gì?' })
      .fill(`${title} mỗi ngày 7h`)
    await expect(page.getByText('Hằng ngày')).toBeVisible()
    await page.getByRole('button', { name: 'Thêm', exact: true }).click()
    await expect(page.getByText('Đã thêm việc')).toBeVisible()

    const plan = page.getByRole('region', { name: 'Kế hoạch hôm nay' })
    await plan.getByRole('checkbox', { name: title }).click()
    await expect(page.getByText('Xong. Lần tới: hằng ngày')).toBeVisible()
    await expect(plan.getByRole('checkbox', { name: title })).toBeChecked()

    // Done today, and the next one is waiting for tomorrow
    await page.goto(
      `/planner/all?view=list&keyword=${encodeURIComponent(title)}`,
    )
    await expect(page.getByRole('cell', { name: title })).toHaveCount(2)

    await page.goto('/planner/review')
    await expect(page.getByTestId('planner-report')).toContainText(
      'Báo cáo tuần',
    )
    const entry = page.getByRole('listitem').filter({ hasText: title }).first()
    await entry.getByRole('button', { name: 'Hoàn tác' }).click()
    await expect(page.getByText('Đã hoàn tác', { exact: true })).toBeVisible()
  })

  test('plans an inbox task for today, then deletes it', async ({ page }) => {
    const title = unique('inbox')
    await page.goto('/planner')
    await page
      .getByRole('textbox', { name: 'Hôm nay bạn muốn làm gì?' })
      .fill(title)
    await page.getByRole('button', { name: 'Thêm', exact: true }).click()
    await expect(page.getByText('Đã thêm việc')).toBeVisible()

    const inbox = page.getByRole('region', { name: /^Hộp thư/ })
    await inbox.getByRole('button', { name: `Làm “${title}” hôm nay` }).click()
    const plan = page.getByRole('region', { name: 'Kế hoạch hôm nay' })
    await expect(plan.getByText(title)).toBeVisible()
    await expect(inbox.getByText(title)).toBeHidden()

    await plan.getByRole('button', { name: title }).click()
    await page.getByRole('button', { name: 'Xoá' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Xoá' })
      .click()
    await expect(plan.getByText(title)).toBeHidden()
  })

  test('schedules a backlog task by drag, then moves it on the board', async ({
    page,
  }) => {
    const title = unique('task')
    await page.goto('/planner/calendar?view=month&date=2026-11-10')

    await page.getByRole('button', { name: 'Thêm việc chưa lên lịch' }).click()
    await page.getByLabel('Tên việc').fill(title)
    await page.getByRole('button', { name: 'Thêm việc', exact: true }).click()
    await expect(page.getByText('Đã thêm việc')).toBeVisible()
    const backlog = page.getByRole('complementary', { name: 'Chưa lên lịch' })
    await expect(backlog.getByText(title)).toBeVisible()

    // Drag from the backlog onto 12 November
    const cell = page
      .getByRole('button', { name: 'Xem ngày 2026-11-12' })
      .locator('xpath=../..')
    await backlog.getByText(title).dragTo(cell)
    // Left the backlog (the cell may fold it into "+N việc nữa" when other runs left tasks there)
    await expect(backlog.getByText(title)).toBeHidden()

    // "Tất cả việc" board: drag it from "Cần làm" to "Đang làm"
    await page.getByRole('link', { name: 'Tất cả việc' }).click()
    const doing = page.getByRole('region', { name: 'Đang làm' })
    await dragUntilThere(
      page.getByRole('region', { name: 'Cần làm' }),
      doing,
      title,
    )

    // Survives a reload (saved by the API), then delete it
    await page.reload()
    await doing.getByText(title).click()
    await page.getByRole('button', { name: 'Xoá' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Xoá' })
      .click()
    await expect(page.getByText(title)).toBeHidden()
  })

  test('ticks a habit and closes the day from Today', async ({ page }) => {
    const habit = unique('habit')
    const line = unique('check-in')

    // A habit, ticked today (the last of its seven days)
    await page.goto('/planner/habits')
    await page.getByRole('button', { name: 'Thêm thói quen' }).click()
    await page.getByLabel('Tên thói quen').fill(habit)
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Thêm thói quen' })
      .click()
    await expect(page.getByText('Đã thêm thói quen')).toBeVisible()
    const card = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: habit }) })
    await card.getByRole('checkbox').last().click()
    await expect(card.getByRole('checkbox').last()).toBeChecked()

    // Today shows the habit; the day's summary becomes today's journal entry
    await page.getByRole('link', { name: 'Hôm nay', exact: true }).click()
    await expect(
      page.getByRole('checkbox', { name: habit, exact: true }),
    ).toBeChecked()
    await page.getByRole('radio', { name: 'Tốt' }).click()
    await page.getByLabel('Một dòng về hôm nay').fill(line)
    await page.getByRole('button', { name: /tổng kết/i }).click()
    await expect(page.getByText('Đã lưu tổng kết hôm nay')).toBeVisible()

    await page.getByRole('link', { name: 'Nhật ký' }).click()
    await page.getByLabel('Tìm trong nhật ký').fill(line)
    await expect(page).toHaveURL(/keyword=/)
    const entry = page.getByRole('listitem').filter({ hasText: line })
    await expect(entry).toBeVisible()

    // Clean up: the entry and the habit
    await entry.getByRole('button', { name: 'Xoá trang nhật ký' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Xoá' })
      .click()
    await expect(page.getByText(line)).toBeHidden()

    await page.getByRole('link', { name: 'Thói quen' }).click()
    await page.getByRole('button', { name: `Xoá “${habit}”` }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Xoá' })
      .click()
    await expect(page.getByRole('heading', { name: habit })).toBeHidden()
  })
})
