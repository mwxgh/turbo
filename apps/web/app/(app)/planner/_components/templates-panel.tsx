'use client'

import { Button } from '@repo/ui/components/button'

import { useCreateMany } from '@/app/(app)/planner/use-planner-mutations'
import { todayKey } from '@/lib/planner'
import { TEMPLATES, templateTasks } from '@/lib/planner-templates'

/** Ready-made plans: each card shows its steps; one click puts its tasks on the calendar from today. */
export function TemplatesPanel() {
  const { mutate, isPending } = useCreateMany()
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {TEMPLATES.map((template) => (
        <li
          key={template.id}
          className="flex flex-col gap-3 rounded-lg border p-4"
        >
          <div className="flex flex-col gap-1">
            <h3 className="font-medium">{template.name}</h3>
            <p className="text-sm text-muted-foreground">
              {template.description}
            </p>
          </div>
          <ol className="list-decimal pl-5 text-sm text-muted-foreground">
            {template.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <Button
            variant="outline"
            size="sm"
            className="mt-auto self-start"
            disabled={isPending}
            onClick={() => mutate(templateTasks(template, todayKey()))}
          >
            Dùng mẫu · {template.tasks.length} việc
          </Button>
        </li>
      ))}
    </ul>
  )
}
