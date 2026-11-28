import { isTuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent-config'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'

// The agent a session was last handed off to. Hand-offs usually repeat the same target
// (e.g. Codex to Claude), so the picker preselects it over the source and default agents.
const STORAGE_KEY = 'orca.agentSessionContinuation.lastTarget'

export function readLastContinuationTarget(): TuiAgent | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return isTuiAgent(saved) ? saved : null
  } catch {
    return null
  }
}

export function writeLastContinuationTarget(agent: TuiAgent): void {
  try {
    localStorage.setItem(STORAGE_KEY, agent)
  } catch {
    // Persistence is a convenience; an unavailable store must not fail the hand-off.
  }
}
