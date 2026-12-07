import { describe, expect, it } from 'vitest'

import { TEMPLATES, templateTasks } from './planner-templates'

describe('templates', () => {
  it('date every task from the start day', () => {
    const sprint = TEMPLATES.find((t) => t.id === 'sprint')!
    const tasks = templateTasks(sprint, '2026-11-24')
    expect(tasks[0]).toMatchObject({
      title: 'Sprint planning',
      date: '2026-11-24',
      startMinute: 540,
    })
    expect(tasks.at(-1)?.date).toBe('2026-12-05')
  })

  it('each have steps and tasks that fit the API limits', () => {
    for (const template of TEMPLATES) {
      expect(template.steps.length).toBeGreaterThan(0)
      for (const task of template.tasks) {
        expect(task.title.length).toBeLessThanOrEqual(200)
        expect(task.startMinute ?? 0).toBeLessThan(1440)
        expect(task.durationMinutes ?? 60).toBeGreaterThanOrEqual(5)
      }
    }
  })
})
