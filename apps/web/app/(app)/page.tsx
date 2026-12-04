import { GrowingTree } from '@/components/growing-tree'
import { launcherApps } from '@/lib/apps'
import { currentUser } from '@/lib/current-user'

import { AppCard } from './_components/app-card'
import { SupportCard } from './_components/support-card'

/** Launcher: one card per app (`lib/apps.ts`) beside the daily-growth tree, then "buy me a coffee". */
export default async function Home() {
  const user = await currentUser()
  const apps = launcherApps(user?.role === 'ADMIN')

  return (
    <main
      className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10
        sm:py-14"
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight text-balance">
          Where to grow today
        </h1>
        <p className="text-muted-foreground">
          1% better every day. Pick an app, or keep this page open and watch the
          tree grow.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <section aria-labelledby="apps-heading" className="flex flex-col">
          <h2 id="apps-heading" className="sr-only">
            Apps
          </h2>
          <ul className="grid h-full gap-4 sm:grid-cols-2">
            {apps.map((app) => (
              <li key={app.id}>
                <AppCard app={app} />
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="growth-heading"
          className="flex flex-col gap-2 rounded-xl border bg-card p-5
            shadow-xs"
        >
          <h2 id="growth-heading" className="text-sm font-medium">
            Daily watering
          </h2>
          <GrowingTree />
        </section>
      </div>

      <SupportCard />
    </main>
  )
}
