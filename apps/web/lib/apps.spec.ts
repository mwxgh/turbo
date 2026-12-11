import { describe, expect, it } from 'vitest'

import { APPS, appById, appOf, launcherApps } from './apps'

describe('app registry', () => {
  it('finds the app of a path, including its sub-pages', () => {
    expect(appOf('/lingo')?.id).toBe('lingo')
    expect(appOf('/planner/tasks')?.id).toBe('planner')
    expect(appOf('/')).toBeUndefined()
    // A prefix of another word is not that app
    expect(appOf('/lingoes')).toBeUndefined()
  })

  it('has unique ids and paths', () => {
    expect(new Set(APPS.map((a) => a.id)).size).toBe(APPS.length)
    expect(new Set(APPS.map((a) => a.href)).size).toBe(APPS.length)
  })

  it('lists admin-only apps for admins only', () => {
    expect(launcherApps(false).map((a) => a.id)).toEqual([
      'studio',
      'planner',
      'lingo',
    ])
    expect(launcherApps(true).map((a) => a.id)).toEqual([
      'studio',
      'planner',
      'lingo',
      'teach',
      'admin',
    ])
  })

  it('throws on an unknown id', () => {
    expect(() => appById('nope')).toThrow(/Unknown app/)
  })
})
