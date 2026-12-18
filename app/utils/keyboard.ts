/**
 * True when a keyboard event's target is somewhere the user types. Game
 * shortcuts (Space to bet/cashout, arrows to steer) must neither fire from
 * nor preventDefault inside a form field — arrow keys in a number input are
 * the input's own stepper, not steering.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.tagName === 'INPUT'
    || target.tagName === 'TEXTAREA'
    || target.tagName === 'SELECT'
    || target.isContentEditable
}

/**
 * True when the target is a button or link the user reached with the
 * keyboard. Space there must stay that control's own activation: a keyboard
 * user who tabs to "Auto-bet" and presses Space means the toggle, not a bet.
 * A control that merely kept focus after a mouse click does not count
 * (:focus-visible is false for it) — there Space is the game shortcut.
 */
export function isKeyboardFocusedControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.tagName !== 'BUTTON' && target.tagName !== 'A' && target.getAttribute('role') !== 'button') return false
  try {
    return target.matches(':focus-visible')
  } catch {
    return false // selector unsupported — treat as mouse focus
  }
}
