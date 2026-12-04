/**
 * Workflow editor dialog.
 *
 * Lets the user create a new workflow or edit an existing one.
 * Rules are edited inline: merge (primary + targets) or delete (targets).
 */
import { emptyWorkflow, validateWorkflowName } from '../../shared/workflow'
import type { Workflow, WorkflowRule } from '../../shared/workflow'
import type { DialogHost } from './dialogs'
import { openOverlay, setActions, type OverlayHandle } from './dialog-host'
import {
  badge,
  button,
  clear,
  el,
  on,
  setDisabled,
  text,
} from './dom'
import { tagKey, dedupeTargets, normalizeRule } from '../../shared/workflow'

interface RuleRow {
  op: 'merge' | 'delete'
  primary: string
  targets: string
}

function toRule(row: RuleRow): WorkflowRule | null {
  const targets = dedupeTargets(row.targets.split(',').map((s) => s.trim()))
  if (targets.length === 0) return null
  if (row.op === 'merge') {
    const primary = row.primary.trim()
    if (primary === '') return null
    return { op: 'merge', primaryTag: primary, targetTags: targets }
  }
  return { op: 'delete', targetTags: targets }
}

export function openWorkflowEditor(host: DialogHost, workflow?: Workflow): void {
  const { store } = host
  const isNew = !workflow
  const base: Workflow = workflow ?? emptyWorkflow(`wf-${Date.now().toString(36)}`, '')
  let current: Workflow = { ...base, id: workflow?.id ?? base.id }

  let rows: RuleRow[] = (base.rules ?? []).map((r): RuleRow => {
    if (r.op === 'merge') return { op: 'merge', primary: r.primaryTag, targets: r.targetTags.join(', ') }
    return { op: 'delete', primary: '', targets: r.targetTags.join(', ') }
  })

  const handle = openOverlay(
    host.root,
    isNew ? 'New workflow' : `Edit workflow: ${base.name}`,
    'A workflow merges and/or deletes tags across the whole library. Press "Run workflow" to apply it.',
  )

  const body = el('div')
  // Name
  const nameRow = el('div', { class: 'lt-workflow-editor__name' })
  const nameInput = el('input', { class: 'lt-input' }) as HTMLInputElement
  nameInput.value = base.name
  on(nameInput, 'input', () => {
    // no-op, read on confirm
  })
  nameRow.appendChild(el('label', {}, ['Name: ', nameInput]))
  body.appendChild(nameRow)

  // Rules container
  const rulesHost = el('div', { class: 'lt-workflow-editor__rules' })

  const renderRules = (): void => {
    clear(rulesHost)
    for (const row of rows) {
      const rowEl = el('div', { class: 'lt-workflow-editor__rule' })
      // Op select
      const opSelect = el('select') as HTMLSelectElement
      opSelect.appendChild(el('option', { value: 'merge' }, ['Merge']))
      opSelect.appendChild(el('option', { value: 'delete' }, ['Delete']))
      opSelect.value = row.op
      on(opSelect, 'change', () => {
        row.op = opSelect.value as 'merge' | 'delete'
        renderRules()
      })
      rowEl.appendChild(opSelect)

      // Primary (merge only)
      if (row.op === 'merge') {
        const primaryInput = el('input', { class: 'lt-input' }) as HTMLInputElement
        primaryInput.value = row.primary
        on(primaryInput, 'input', () => (row.primary = primaryInput.value))
        rowEl.appendChild(el('span', {}, [' Primary: ', primaryInput]))
      }

      // Targets
      const targetsInput = el('input', { class: 'lt-input' }) as HTMLInputElement
      targetsInput.value = row.targets
      on(targetsInput, 'input', () => (row.targets = targetsInput.value))
      rowEl.appendChild(el('span', {}, [' Tags: ', targetsInput]))

      // Remove button
      const removeBtn = button({
        class: 'lt-btn lt-btn--danger-ghost',
        text: 'Remove',
        onClick: () => {
          const idx = rows.indexOf(row)
          if (idx >= 0) rows.splice(idx, 1)
          renderRules()
        },
      })
      rowEl.appendChild(removeBtn)
      rulesHost.appendChild(rowEl)
    }

    // Add rule button
    const addBtn = button({
      class: 'lt-btn lt-btn--ghost',
      text: 'Add rule',
      onClick: () => {
        rows.push({ op: 'merge', primary: '', targets: '' })
        renderRules()
      },
    })
    rulesHost.appendChild(addBtn)
  }

  renderRules()
  body.appendChild(rulesHost)
  handle.replaceBody(body)

  // Confirm
  const confirmBtn = button('Save', {
    variant: 'primary',
    onClick: () => {
      const name = nameInput.value.trim()
      const validation = validateWorkflowName(name, store.view.workflows, isNew ? null : current.id)
      if (!validation.ok) {
        handle.showMessage('warning', validation.message)
        return
      }
      const rules: WorkflowRule[] = []
      for (const row of rows) {
        const rule = toRule(row)
        if (rule) rules.push(rule)
      }
      if (rules.length === 0) {
        handle.showMessage('warning', 'Add at least one rule.')
        return
      }
      if (isNew) {
        const wf: Workflow = { ...current, name, rules, updatedAt: Date.now() }
        store.actions.addWorkflow(wf)
      } else {
        store.actions.updateWorkflow(current.id, { name, rules })
      }
      handle.close()
    },
  })

  const cancelBtn = button('Cancel', {
    variant: 'default',
    onClick: () => handle.close(),
  })

  setActions(handle, cancelBtn, confirmBtn)
}
