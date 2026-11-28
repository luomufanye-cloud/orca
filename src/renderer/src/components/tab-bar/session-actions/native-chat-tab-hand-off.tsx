import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { useAppStore } from '@/store/index'
import { translate } from '@/i18n/i18n'
import { AgentSessionContinuationDialog } from '@/components/agent-session-continuation/AgentSessionContinuationDialog'
import { isAiVaultDatabaseAgent } from '../../../../../shared/ai-vault/contracts/ai-vault-session-handoff'
import {
  buildAgentSessionContinuationPrompt,
  type AgentSessionContinuationRequest
} from '../../../../../shared/agent-session/conversation-context/agent-session-continuation'
import { prepareAiVaultSessionContinuation } from '../../../../../shared/ai-vault/resume/ai-vault-session-continuation'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import type { TerminalTab } from '../../../../../shared/workspace-layout/terminal-tab-types'
import { loadDatabaseAiVaultSessionContinuation } from '../../right-sidebar/ai-vault/session-actions/ai-vault-session-continuation'
import { resolveAiVaultTargetWorkspacePath } from '../../right-sidebar/ai-vault/session-actions/ai-vault-session-launch-target'
import {
  lookupTabSessionHistoryRow,
  resolveTabSessionHistorySubject,
  type NativeChatTabSession
} from './tab-session-history-switch'

// One hand-off at a time, owned by the tab that opened it: the dialog must outlive the
// context menu that launched it, so the request lives here rather than in the menu.
type ActiveTabHandOff = { tabId: string; attempt: number; request: AgentSessionContinuationRequest }
let activeHandOff: ActiveTabHandOff | null = null
const handOffListeners = new Set<() => void>()
const handOffChanged = () => handOffListeners.forEach((listener) => listener())

const noContextMessage = () =>
  translate(
    'components.agentSessionContinuation.noContext',
    'No session context is available to continue in a new session.'
  )

/** Resolves the tab's conversation through Session History and opens the hand-off dialog. */
export async function runNativeChatTabHandOff(args: {
  tab: Pick<TerminalTab, 'id' | 'worktreeId'>
  nativeChat: NativeChatTabSession
}): Promise<void> {
  const { tab, nativeChat } = args
  const state = useAppStore.getState()
  const subject = resolveTabSessionHistorySubject(state, { tab, nativeChat })
  if (!subject || subject.kind !== 'chat') {
    toast.error(noContextMessage())
    return
  }
  const targetWorkspacePath = resolveAiVaultTargetWorkspacePath(state, tab.worktreeId)
  if (!targetWorkspacePath) {
    toast.error(
      translate(
        'auto.components.right.sidebar.AiVaultPanel.openWorkspaceBeforeResuming',
        'Open a workspace before resuming a session.'
      )
    )
    return
  }
  const attempt = Date.now()
  try {
    const row = await lookupTabSessionHistoryRow(
      subject,
      (listArgs) => window.api.aiVault.listSessions(listArgs),
      {
        requestToken: createNonSecureContextUuid(),
        isCancelled: () => activeHandOff !== null && activeHandOff.attempt !== attempt,
        userRequested: true
      }
    )
    if (!row) {
      toast.error(
        translate(
          'components.tab.bar.nativeChatTabHandOff.noSavedConversation',
          'This chat has no saved conversation to hand off.'
        )
      )
      return
    }
    const target = { session: row, targetWorktreeId: tab.worktreeId, targetWorkspacePath }
    const request = isAiVaultDatabaseAgent(row.agent)
      ? await loadDatabaseAiVaultSessionContinuation(target)
      : prepareAiVaultSessionContinuation(target)
    if (!request || !buildAgentSessionContinuationPrompt(request.source, 'focused')) {
      toast.error(noContextMessage())
      return
    }
    activeHandOff = { tabId: tab.id, attempt, request }
    handOffChanged()
  } catch (error) {
    console.error('Tab hand-off preparation failed', error)
    toast.error(noContextMessage())
  }
}

function closeNativeChatTabHandOff(): void {
  activeHandOff = null
  handOffChanged()
}

/** Renders the owning tab's hand-off dialog; other tabs and closed menus render nothing. */
export function NativeChatTabHandOffDialogHost(props: { tabId: string }): React.JSX.Element | null {
  const active = useSyncExternalStore(
    (listener) => {
      handOffListeners.add(listener)
      return () => handOffListeners.delete(listener)
    },
    () => (activeHandOff?.tabId === props.tabId ? activeHandOff : null),
    () => null
  )
  if (!active) {
    return null
  }
  return (
    <AgentSessionContinuationDialog
      key={active.attempt}
      open
      request={active.request}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          closeNativeChatTabHandOff()
        }
      }}
    />
  )
}
