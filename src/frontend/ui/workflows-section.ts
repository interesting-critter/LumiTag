/**
 * LumiTag "Workflows" section renderer.
 *
 * Lists saved workflows with buttons to run, edit, or delete each one.
 * Creating a new workflow opens the editor dialog.
 *
 * Like the other sections this module owns no logic: every mutation goes
 * through `store.actions` and every confirmation through `requestDialog`.
 * The shell re-renders the section on every store change, so this renderer
 * does not subscribe to the store itself.
 */
import type { StoreView, TagManagerStore } from '../store'
import type { Workflow } from '../../shared/workflow'
import { requestDialog } from './dialog-host'
import { button, clear, el, emptyState, sectionEl, setDisabled, text } from './dom'

export function renderWorkflowsSection(options: {
  container: HTMLElement
  store: TagManagerStore
}): { destroy(): void } {
  const { container, store } = options
  let destroyed = false

  const root = sectionEl('lt-workflows')

  const destroy = (): void => {
    if (destroyed) return
    destroyed = true
    clear(root)
  }

  const render = (): void => {
    if (destroyed) return
    clear(root)
    const view: StoreView = store.view

    const toolbar = el('div', { class: 'lt-workflows__toolbar' })
    toolbar.appendChild(
      button('Create Workflow', {
        variant: 'primary',
        onClick: () => {
          requestDialog({ kind: 'workflow_editor' })
        },
      }),
    )
    root.appendChild(toolbar)

    if (view.workflows.length === 0) {
      root.appendChild(
        emptyState(
          'No workflows yet',
          'Create a workflow to merge or delete tags across your library with one click.',
        ),
      )
      container.appendChild(root)
      return
    }

    const list = el('div', { class: 'lt-workflows__list' })
    for (const workflow of view.workflows) {
      list.appendChild(renderWorkflowRow(workflow, store))
    }
    root.appendChild(list)
    container.appendChild(root)
  }

  render()

  return { destroy }
}

function renderWorkflowRow(workflow: Workflow, store: TagManagerStore): HTMLElement {
  const row = el('div', { class: 'lt-workflow-row' })

  const main = el('div', { class: 'lt-workflow-row__main' })
  main.appendChild(el('div', { class: 'lt-workflow-row__name' }, [text(workflow.name)]))
  main.appendChild(
    el('div', { class: 'lt-workflow-row__summary' }, [text(summarizeWorkflow(workflow))]),
  )
  row.appendChild(main)

  const actions = el('div', { class: 'lt-workflow-row__actions' })

  const runBtn = button('Run', {
    variant: 'primary',
    onClick: () => {
      setDisabled(runBtn, true)
      void store.actions.runWorkflow(workflow.id).finally(() => {
        setDisabled(runBtn, false)
      })
    },
  })
  actions.appendChild(runBtn)

  actions.appendChild(
    button('Edit', {
      variant: 'ghost',
      onClick: () => {
        requestDialog({ kind: 'workflow_editor', workflow })
      },
    }),
  )

  actions.appendChild(
    button('Delete', {
      variant: 'danger-ghost',
      onClick: () => {
        requestDialog({ kind: 'delete_workflow', id: workflow.id })
      },
    }),
  )

  row.appendChild(actions)
  return row
}

/** Produce a short human-readable summary of a workflow's rules. */
function summarizeWorkflow(workflow: Workflow): string {
  if (workflow.rules.length === 0) return '(no rules)'
  const parts: string[] = []
  for (const rule of workflow.rules) {
    if (rule.op === 'merge') {
      const shown = rule.targetTags.slice(0, 3).join(', ')
      const more = rule.targetTags.length > 3 ? ` +${rule.targetTags.length - 3} more` : ''
      parts.push(`Merge ${rule.primaryTag} ← ${shown}${more}`)
    } else {
      const shown = rule.targetTags.slice(0, 3).join(', ')
      const more = rule.targetTags.length > 3 ? ` +${rule.targetTags.length - 3} more` : ''
      parts.push(`Delete ${shown}${more}`)
    }
  }
  return parts.join('; ')
}
