/**
 * The star's keyboard shortcut: press the left and right Shift keys together to do what a click
 * on the star does (refine a draft, or open the next-step suggestions on an empty composer).
 *
 * DSH's shortcut registry cannot express this chord: it records one non-modifier key plus
 * modifiers (and reserves Tab), so a two-Shift chord is not a registrable command. The plugin
 * therefore watches the composer's keydown stream itself, the way the mode bar watches Escape.
 * The handler only observes: it never prevents or stops the event, so the composer, the IME and
 * DSH keep their own Shift behaviour.
 *
 * The chord fires only with the composer focused. The editor carries `data-composer-input` and
 * the star is mounted inside that editor's `data-composer-card`; comparing the two cards keeps
 * a resident or hidden composer from refining another session's draft.
 *
 * @module dsh-smart-prompt/client/shortcut
 */

import React from 'react'

/** `KeyboardEvent.code` of the two physical Shift keys. */
const LEFT_SHIFT = 'ShiftLeft'
const RIGHT_SHIFT = 'ShiftRight'

/** The host's composer markers (InputBar); see {@link isComposerEvent}. */
const COMPOSER_INPUT = '[data-composer-input="true"]'
const COMPOSER_CARD = '[data-composer-card]'
/** Fallback for hosts that do not mark the editor but still expose a contenteditable. */
const CONTENT_EDITABLE = '[contenteditable="true"]'

/** A keydown target as a DOM element, without requiring the same realm's `Element` class. */
function asElement(value: EventTarget | null): Element | null {
  const element = value as Element | null
  return element !== null && typeof element === 'object' && typeof element.closest === 'function' ? element : null
}

/**
 * Whether a key event happened in the composer that owns `star`.
 *
 * The star itself also counts, so a star focused by keyboard takes the chord too. Without a star
 * element (tests, or a host that has not mounted the ref yet) the editor marker alone decides;
 * without a card (older hosts) the chord is allowed rather than silently lost.
 *
 * @param target - the key event's target.
 * @param star - the star's root element, or null before it is mounted.
 */
export function isComposerEvent(target: EventTarget | null, star: Element | null): boolean {
  const element = asElement(target)
  if (element === null) return false
  if (star !== null && typeof star.contains === 'function' && star.contains(element)) return true
  const editor = element.closest(COMPOSER_INPUT) ?? element.closest(CONTENT_EDITABLE)
  if (editor === null) return false
  if (star === null || typeof star.closest !== 'function') return true
  const card = star.closest(COMPOSER_CARD)
  return card === null || card.contains(editor)
}

/**
 * Run `refine` (the star's click action) when the left and right Shift keys are pressed together
 * in the composer.
 *
 * The two keydowns may arrive in either order. The chord fires once per press: holding either
 * Shift does not repeat it, and both must be released before the next chord. A non-Shift key
 * pressed between the two Shifts, or Ctrl/Alt/Meta held with them, cancels the chord. Losing
 * the window or moving focus out of the composer clears the held keys, so a missing keyup can
 * not make a later single Shift look like half of a chord.
 *
 * @param refine - the star's own action: the same callback its click uses.
 * @param enabled - false while the star is replaced by the Revert | Retry | Iterate capsule.
 * @param star - ref to the star's root element, used to identify its composer card.
 */
export function useBothShiftRefine(refine: () => void, enabled: boolean, star: React.RefObject<Element>): void {
  const latest = React.useRef(refine)
  React.useEffect(() => { latest.current = refine }, [refine])

  React.useEffect(() => {
    if (!enabled) return undefined
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined

    let left = false
    let right = false
    /** The current chord already ran; released only when both Shifts are up. */
    let fired = false
    /** A non-Shift key was pressed while a Shift was down, so this is not the two-key chord. */
    let dirty = false

    const reset = (): void => {
      left = false
      right = false
      fired = false
      dirty = false
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      // An IME owns the keystroke; refining mid-composition would read half a draft.
      if (event.isComposing) return
      if (!isComposerEvent(event.target, star.current)) {
        // Keys elsewhere must not leave half a chord behind for the next composer visit.
        reset()
        return
      }
      if (event.code === LEFT_SHIFT || event.code === RIGHT_SHIFT) {
        if (event.ctrlKey || event.altKey || event.metaKey) {
          dirty = true
          return
        }
        if (event.code === LEFT_SHIFT) left = true
        else right = true
        if (left && right && !fired && !dirty) {
          fired = true
          latest.current()
        }
        return
      }
      if (left || right) dirty = true
    }

    const onKeyUp = (event: KeyboardEvent): void => {
      if (event.code === LEFT_SHIFT) left = false
      else if (event.code === RIGHT_SHIFT) right = false
      else return
      if (!left && !right) {
        fired = false
        dirty = false
      }
    }

    const onFocusIn = (event: FocusEvent): void => {
      if (!isComposerEvent(event.target, star.current)) reset()
    }

    // Losing the editor to a blank area may not fire focusin anywhere, so clear on the way out
    // too; moving focus to the star keeps the chord alive.
    const onFocusOut = (event: FocusEvent): void => {
      if (isComposerEvent(event.target, star.current) && !isComposerEvent(event.relatedTarget, star.current)) reset()
    }

    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('focusin', onFocusIn, true)
    window.addEventListener('focusout', onFocusOut, true)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('focusin', onFocusIn, true)
      window.removeEventListener('focusout', onFocusOut, true)
      window.removeEventListener('blur', reset)
    }
  }, [enabled, star])
}
