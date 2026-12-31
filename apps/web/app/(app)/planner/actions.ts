'use server'

// Writes of the planner area. Callers invalidate `plannerKeys.all` (see use-planner-mutations).
import type {
  ApiErrorBody,
  PlannerHabit,
  PlannerJournalEntry,
  PlannerNote,
  PlannerTask,
} from '@repo/types'

import type { ActionState } from '@/lib/action-toast'
import { ApiError, apiFetch } from '@/lib/api'

/** Body of POST /planner/tasks (PATCH takes any subset); `date` is `yyyy-MM-dd` or null. */
export type PlannerTaskInput = Partial<
  Pick<
    PlannerTask,
    | 'title'
    | 'note'
    | 'status'
    | 'priority'
    | 'date'
    | 'startMinute'
    | 'durationMinutes'
    | 'color'
    | 'position'
    | 'repeat'
  >
>

/** Validation lives in the API's DTOs; surface its messages to the caller. */
function toState(error: unknown): ActionState {
  if (error instanceof ApiError) {
    const message = (error.body as ApiErrorBody | null)?.message
    return { errors: [message ?? error.message].flat() }
  }
  throw error
}

/** One planner write: API messages become `errors`, the response body is dropped. */
async function send(
  path: string,
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  body?: object,
): Promise<ActionState> {
  try {
    await apiFetch(path, {
      method,
      ...(body && { body: JSON.stringify(body) }),
    })
  } catch (error) {
    return toState(error)
  }
  return {}
}

const at = (base: string, id: string) => `${base}/${encodeURIComponent(id)}`

export async function createTask(
  input: PlannerTaskInput,
): Promise<ActionState> {
  return send('/planner/tasks', 'POST', input)
}

export async function updateTask(
  id: string,
  input: PlannerTaskInput,
): Promise<ActionState> {
  return send(at('/planner/tasks', id), 'PATCH', input)
}

/** Moves every unfinished task of past days to today. */
export async function rollOverTasks(): Promise<ActionState> {
  return send('/planner/tasks/roll-over', 'POST')
}

export async function deleteTask(id: string): Promise<void> {
  await apiFetch(`/planner/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

// ─── Habits ──────────────────────────────────────────────────────────────────

export type PlannerHabitInput = Partial<
  Pick<PlannerHabit, 'name' | 'why' | 'color'>
>

export async function createHabit(input: PlannerHabitInput) {
  return send('/planner/habits', 'POST', input)
}

export async function updateHabit(id: string, input: PlannerHabitInput) {
  return send(at('/planner/habits', id), 'PATCH', input)
}

export async function deleteHabit(id: string) {
  return send(at('/planner/habits', id), 'DELETE')
}

/** Ticks (`done`) or clears one day (`yyyy-MM-dd`) of a habit. */
export async function setHabitDay(id: string, date: string, done: boolean) {
  return send(
    `${at('/planner/habits', id)}/checks/${encodeURIComponent(date)}`,
    done ? 'PUT' : 'DELETE',
  )
}

// ─── Journal ─────────────────────────────────────────────────────────────────

/** `date` is `yyyy-MM-dd` (omitted on create = today). */
export type PlannerEntryInput = Partial<
  Pick<PlannerJournalEntry, 'mood' | 'title' | 'body' | 'prompt'>
> & { date?: string }

export async function createEntry(input: PlannerEntryInput) {
  return send('/planner/journal', 'POST', input)
}

export async function updateEntry(id: string, input: PlannerEntryInput) {
  return send(at('/planner/journal', id), 'PATCH', input)
}

export async function deleteEntry(id: string) {
  return send(at('/planner/journal', id), 'DELETE')
}

// ─── Notes ───────────────────────────────────────────────────────────────────

export type PlannerNoteInput = Partial<
  Pick<PlannerNote, 'title' | 'body' | 'tag' | 'pinned'>
>

export async function createNote(input: PlannerNoteInput) {
  return send('/planner/notes', 'POST', input)
}

export async function updateNote(id: string, input: PlannerNoteInput) {
  return send(at('/planner/notes', id), 'PATCH', input)
}

export async function deleteNote(id: string) {
  return send(at('/planner/notes', id), 'DELETE')
}

/** A copy of the task ("… (bản sao)"). */
export async function duplicateTask(id: string): Promise<void> {
  await apiFetch<PlannerTask>(
    `/planner/tasks/${encodeURIComponent(id)}/duplicate`,
    { method: 'POST' },
  )
}

/** Put one logged change back (409 when it was undone already). */
export async function undoActivity(id: string): Promise<void> {
  await apiFetch(`/planner/activity/${encodeURIComponent(id)}/undo`, {
    method: 'POST',
  })
}
