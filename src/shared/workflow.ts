/**
 * Workflow model for LumiTag.
 *
 * A workflow is a saved set of tag rules the user can apply to their whole
 * character library with a single button. Each rule either merges several
 * tags into a primary one, or deletes several tags everywhere they appear.
 *
 * Tag matching inside a workflow is case-insensitive (tagKey semantics).
 */
import { tagKey } from '../frontend/tag-index'

/** One merge rule: merge every targetTag into the single primaryTag. */
export interface WorkflowMergeRule {
  op: 'merge'
  /** Tag to keep — all target tags will be merged into it. */
  primaryTag: string
  /** Tags to merge into primaryTag. */
  targetTags: string[]
}

/** One delete rule: remove every targetTag from every character carrying it. */
export interface WorkflowDeleteRule {
  op: 'delete'
  /** Tags to remove everywhere they appear. */
  targetTags: string[]
}

export type WorkflowRule = WorkflowMergeRule | WorkflowDeleteRule

/** A saved workflow: an ordered list of rules applied when the user runs it. */
export interface Workflow {
  id: string
  name: string
  /** Creation timestamp (epoch ms). */
  createdAt: number
  /** Last-edit timestamp (epoch ms). */
  updatedAt: number
  rules: WorkflowRule[]
}

/**
 * Dedupe and normalise a target tag list: keeps first spelling, drops
 * non-strings and blanks.
 */
export function dedupeTargets(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of input) {
    const name = typeof raw === 'string' ? raw.trim() : ''
    if (name === '') continue
    const key = tagKey(name)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(name)
  }
  return out
}

/** Parse and normalise a raw rule (from the editor's comma-separated input). */
export function normalizeRule(raw: unknown): WorkflowRule | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as {
    op?: unknown
    primaryTag?: unknown
    targetTags?: unknown
  }
  const op = record.op
  if (op !== 'merge' && op !== 'delete') return null
  const targetTags = dedupeTargets(record.targetTags)
  if (targetTags.length === 0) return null
  if (op === 'delete') return { op: 'delete', targetTags }
  const primaryTag = typeof record.primaryTag === 'string' ? record.primaryTag.trim() : ''
  if (primaryTag === '') return null
  return { op: 'merge', primaryTag, targetTags }
}

/** True when a tag name is present in a tag list, case-insensitively. */
export function hasTag(tags: readonly string[], tag: string): boolean {
  const key = tagKey(tag)
  return tags.some((t) => tagKey(t) === key)
}

export type WorkflowNameValidation =
  | { ok: true }
  | { ok: false; reason: 'blank' | 'duplicate'; message: string }

/** Validate a workflow name: non-blank, unique (ignoring `excludeId`). */
export function validateWorkflowName(
  name: string,
  existing: readonly Workflow[],
  excludeId: string | null = null,
): WorkflowNameValidation {
  const value = name.trim()
  if (value === '') {
    return { ok: false, reason: 'blank', message: 'Workflow name cannot be empty.' }
  }
  const hit = existing.find((w) => w.id !== excludeId && w.name.toLowerCase() === value.toLowerCase())
  if (hit) {
    return { ok: false, reason: 'duplicate', message: `A workflow named "${value}" already exists.` }
  }
  return { ok: true }
}

/** Mint a workflow with an id and given name; rules empty. */
export function emptyWorkflow(id: string, name: string): Workflow {
  const now = Date.now()
  return { id, name, rules: [], createdAt: now, updatedAt: now }
}

/**
 * Compare two workflows by identity (id, name, rules, timestamps).
 * Used by the store to decide whether an update changed anything.
 */
export function sameWorkflow(a: Workflow, b: Workflow): boolean {
  if (a.id !== b.id) return false
  if (a.name !== b.name) return false
  if (JSON.stringify(a.rules) !== JSON.stringify(b.rules)) return false
  return a.createdAt === b.createdAt && a.updatedAt === b.updatedAt
}
