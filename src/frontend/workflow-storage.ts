/**
 * Workflow persistence helpers.
 *
 * LumiTag has no storage API of its own in the worker; workflows live in the
 * frontend only. This module reads and writes the `lumitag:workflows:v1` key
 * in localStorage, and treats an absent Storage object (tests, SSR) as
 * "nothing saved yet".
 */
import type { Workflow } from '../shared/workflow'

const WORKFLOW_STORAGE_KEY = 'lumitag:workflows:v1'

/** Read the saved workflow array, or `[]` when storage is unavailable/corrupt. */
export function loadWorkflows(storage?: Storage): Workflow[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(WORKFLOW_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Workflow[]) : []
  } catch {
    return []
  }
}

/** Persist the workflow array; silently ignores a missing/quota-full storage. */
export function saveWorkflows(workflows: readonly Workflow[], storage?: Storage): void {
  if (!storage) return
  try {
    storage.setItem(WORKFLOW_STORAGE_KEY, JSON.stringify(workflows))
  } catch {
    // Quota or private mode — nothing we can do; the in-memory list stays.
  }
}
