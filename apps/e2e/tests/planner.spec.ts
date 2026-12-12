import { expect, test } from '@playwright/test'

// Tests share the database with other runs: unique, recognisable titles.
const unique = (label: string) =>
  `e2e ${label} ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

test.describe('Planner', () => {
  test('is linked from the home page and opens on its dashboard', async ({
    page,
  }) => {
    await page.goto('/')
    await page
      .getByRole('navigation', { name: 'Ứng dụng' })
      .getByRole('link', { name: /Planner/ })
      .click()
    await expect(page).toHaveURL(/\/planner$/)
    await expect(
      page.getByRole('heading', { level: 1, name: /^Chào buổi/ }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await page.getByRole('link', { name: 'Lịch & Kanban' }).click()
    await expect(page).toHaveURL(/\/planner\/tasks$/)
    await expect(page.getByRole('tab', { name: 'Tháng' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('sends old calendar links to the tasks page', async ({ page }) => {
    await page.goto('/planner?view=board')
    await expect(page).toHaveURL(/\/planner\/tasks\?view=board$/)
    await expect(page.getByRole('tab', { name: 'Kanban' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('quick-adds a task, finds it in the list, undoes it from the log', async ({
    page,
  }) => {
    const title = unique('quick')
    await page.goto('/planner')
    await page
      .getByRole('textbox', { name: 'Hôm nay bạn muốn làm gì?' })
      .fill(`${title} mai !cao`)
    await expect(page.getByText('Tôi hiểu:')).toBeVisible()
    await page.getByRole('button', { name: 'Thêm', exact: true }).click()
    await expect(page.getByText('Đã thêm việc')).toBeVisible()

    await page.getByRole('link', { name: 'Danh sách' }).click()
    await page.getByPlaceholder('Tìm theo tên hoặc ghi chú…').fill(title)
    await expect(page.getByRole('cell', { name: title })).toBeVisible()

    await page.getByRole('link', { name: 'Hoạt động' }).click()
    const entry = page.getByRole('listitem').filter({ hasText: title }).first()
    await entry.getByRole('button', { name: 'Hoàn tác' }).click()
    await expect(page.getByText('Đã hoàn tác', { exact: true })).toBeVisible()
  })

  test('shows the weekly report', async ({ page }) => {
    await page.goto('/planner/report')
    await expect(page.getByTestId('planner-report')).toContainText(
      'Báo cáo tuần',
    )
  })

  test('adds a backlog task, schedules it by drag and moves it on the board', async ({
    page,
  }) => {
    const title = unique('task')
    await page.goto('/planner/tasks?view=month&date=2026-11-10')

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
    await expect(cell.getByText(title)).toBeVisible()
    await expect(backlog.getByText(title)).toBeHidden()

    // Board: drag it from "Cần làm" to "Đang làm"
    await page.getByRole('tab', { name: 'Kanban' }).click()
    const doing = page.getByRole('region', { name: 'Đang làm' })
    await page
      .getByRole('region', { name: 'Cần làm' })
      .getByText(title)
      .dragTo(doing)
    await expect(doing.getByText(title)).toBeVisible()
    await expect(page.getByText('Chuyển sang Đang làm')).toBeVisible()

    // Survives a reload (saved by the API), then delete it
    await page.reload()
    await page
      .getByRole('region', { name: 'Đang làm' })
      .getByText(title)
      .click()
    await page.getByRole('button', { name: 'Xoá' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Xoá' })
      .click()
    await expect(page.getByText(title)).toBeHidden()
  })

  test('ticks a habit, checks in and pins a note, all on the dashboard', async ({
    page,
  }) => {
    const habit = unique('habit')
    const note = unique('note')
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

    // A pinned note
    await page.getByRole('link', { name: 'Ghi chú' }).click()
    await page.getByRole('button', { name: 'Ghi chú mới' }).click()
    await page.getByLabel('Tiêu đề').fill(note)
    await page.getByLabel('Nội dung').fill('Shown on the dashboard')
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click()
    await expect(page.getByText('Đã thêm ghi chú')).toBeVisible()
    await page
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: note }) })
      .getByRole('button', { name: 'Ghim lên đầu' })
      .click()
    await expect(page.getByText('Đã ghim lên đầu')).toBeVisible()

    // The dashboard shows both; the check-in becomes today's journal entry
    await page.getByRole('link', { name: 'Tổng quan' }).click()
    await expect(page.getByRole('checkbox', { name: habit })).toBeChecked()
    await expect(page.getByText(note)).toBeVisible()
    await page.getByRole('radio', { name: 'Tốt' }).click()
    await page.getByLabel('Một dòng về hôm nay').fill(line)
    await page.getByRole('button', { name: /check-in/i }).click()
    await expect(page.getByText('Đã lưu check-in hôm nay')).toBeVisible()
    // Checked in: the panel folds away
    await expect(
      page.getByRole('heading', { name: 'Hôm nay thế nào?' }),
    ).toBeHidden()

    await page.getByRole('link', { name: 'Nhật ký' }).click()
    await page.getByLabel('Tìm trong nhật ký').fill(line)
    await expect(page).toHaveURL(/keyword=/)
    const entry = page.getByRole('listitem').filter({ hasText: line })
    await expect(entry).toBeVisible()

    // Clean up: the entry, the note and the habit
    await entry.getByRole('button', { name: 'Xoá trang nhật ký' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Xoá' })
      .click()
    await expect(page.getByText(line)).toBeHidden()

    await page.getByRole('link', { name: 'Ghi chú' }).click()
    await page
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: note }) })
      .getByRole('button', { name: 'Xoá ghi chú' })
      .click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Xoá' })
      .click()
    await expect(page.getByText(note)).toBeHidden()

    await page.getByRole('link', { name: 'Thói quen' }).click()
    await page.getByRole('button', { name: `Xoá “${habit}”` }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Xoá' })
      .click()
    await expect(page.getByRole('heading', { name: habit })).toBeHidden()
  })
})
