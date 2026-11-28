import { MessageSquarePlus } from 'lucide-react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { ContextMenuItem } from '@/components/ui/context-menu'
import { useTranslate } from '@/i18n/use-translate'

type AgentSessionContinuationMenuItemProps = {
  disabled?: boolean
  /** The menu family this item renders into; each wraps its own menu-item primitive. */
  menuKind?: 'context' | 'dropdown'
  onSelect: () => void
}

export function AgentSessionContinuationMenuItem({
  onSelect,
  disabled = false,
  menuKind = 'dropdown'
}: AgentSessionContinuationMenuItemProps): React.JSX.Element {
  const t = useTranslate()
  const Item = menuKind === 'context' ? ContextMenuItem : DropdownMenuItem
  return (
    <Item disabled={disabled} onSelect={onSelect}>
      <MessageSquarePlus />
      {t('components.agentSessionContinuation.handOffToAnotherAgent', 'Hand off to agent')}
    </Item>
  )
}
