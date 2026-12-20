/**
 * Custom events for Plausible.
 *
 * The loader and its stub are added in nuxt.config.ts; this is the only place
 * the app calls them. Every event here has a matching goal in the Plausible
 * site, and every prop a matching custom property, or it would be recorded
 * and never shown.
 *
 * Two rules:
 *  - No money. Bets, balances and payouts are never sent, which is what the
 *    README promises.
 *  - Nothing per round. Auto-bet can play hundreds of rounds an hour;
 *    milestones say how deep a session went without an event for each.
 */

export type AnalyticsEvent
  = | 'Game Started'
    | 'First Bet'
    | 'Session Milestone'
    | 'Busted'
    | 'Rebuy'
    | 'Strategy Lab Run'
    | 'Stat Detail Opened'
    | 'How To Play Shown'
    | 'Auto Cashout Set'
    | 'Auto Bet Enabled'

export type AnalyticsProps = Record<string, string | number>

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: Record<string, string> }) => void
  }
}

/** Round counts at which a session reports how far it has gone. */
export const SESSION_MILESTONES: readonly number[] = [10, 50, 100, 500]

/** A round count as a coarse band, so the prop stays a handful of values. */
export function roundsBand(rounds: number): string {
  if (rounds < 10) return '1-9'
  if (rounds < 50) return '10-49'
  if (rounds < 100) return '50-99'
  if (rounds < 500) return '100-499'
  return '500+'
}

/**
 * Send an event. A no-op on the server, on localhost (Plausible ignores it)
 * and whenever the script is blocked or missing: analytics must never be able
 * to break a round.
 */
export function track(event: AnalyticsEvent, props?: AnalyticsProps): void {
  if (typeof window === 'undefined' || typeof window.plausible !== 'function') return
  try {
    const stringProps = props
      ? Object.fromEntries(Object.entries(props).map(([key, value]) => [key, String(value)]))
      : undefined
    window.plausible(event, stringProps ? { props: stringProps } : undefined)
  } catch {
    // never let analytics throw into the game
  }
}
