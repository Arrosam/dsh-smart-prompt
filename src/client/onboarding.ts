/**
 * The first-use window's state: whether it is open, and the record that it was shown.
 *
 * It opens once per DSH profile: the first time the composer star appears while its slide can
 * switch modes (a window teaching a gesture that cannot work would mislead). That is also when the
 * host entry form has loaded, so the saved record is known before anything renders and the window
 * never flashes.
 *
 * The record is the host Config field `onboardingSeen` of this plugin's entry, written through the
 * same entry form as the mode (see mode.ts). It used to live only in `localStorage`, which is per
 * origin; the DSH Web GUI listens on a port the OS picks at every launch, so each restart was a new
 * origin with empty storage and the window came back. The field is written as soon as the window
 * opens and again on every dismissal (Got it, ×, a click on the star), so no later load opens it,
 * even when it was never dismissed. The old `localStorage` key is still read and written: a
 * browser that recorded it before keeps it closed, and it covers a profile write that failed.
 *
 * @module dsh-smart-prompt/client/onboarding
 */

import React from 'react'
import { onboardingSeenInProfile, recordOnboardingSeen } from './mode.js'

/** `localStorage` key recording that the window was shown in this browser origin; only its presence counts. */
export const ONBOARDING_SHOWN_KEY = 'dsh-smart-prompt.onboarding-shown'
/** Value written under {@link ONBOARDING_SHOWN_KEY}. */
const SHOWN_VALUE = '1'

/** `undecided` until the star first appears with the slide available; then open or closed for this page load. */
type Phase = 'undecided' | 'open' | 'closed'

let phase: Phase = 'undecided'
const listeners = new Set<() => void>()

function setPhase(next: Phase): void {
  phase = next
  for (const listener of listeners) {
    try { listener() } catch { /* one bad subscriber must not stop the rest */ }
  }
}

/** Read the browser-local record; storage that is missing or denied reads as not recorded. */
function seenInBrowser(): boolean {
  try { return window.localStorage.getItem(ONBOARDING_SHOWN_KEY) !== null } catch { return false }
}

/** Write the browser-local record; storage that is missing or denied is skipped. */
function recordInBrowser(): void {
  try { window.localStorage.setItem(ONBOARDING_SHOWN_KEY, SHOWN_VALUE) } catch { /* the profile record still holds */ }
}

/** Record that the window was shown or dismissed, in the profile and in this browser. */
function recordSeen(): boolean {
  recordInBrowser()
  return recordOnboardingSeen()
}

/** Open the window unless it was shown before. Call once the slide can switch modes; later calls do nothing. */
export function claimOnboarding(): void {
  if (phase !== 'undecided') return
  const seen = onboardingSeenInProfile() || seenInBrowser()
  // Seen only in this browser (recorded before the profile field existed): copy it to the profile.
  // Unseen but impossible to record: stay closed, or it would return on every load.
  setPhase(recordSeen() && !seen ? 'open' : 'closed')
}

/** Close the window for good: for this page load, and recorded so no later load opens it. */
export function dismissOnboarding(): void {
  if (phase !== 'open') return
  recordSeen()
  setPhase('closed')
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function isOpen(): boolean {
  return phase === 'open'
}

/** Whether the window is open; re-renders when that changes. */
export function useOnboardingOpen(): boolean {
  return React.useSyncExternalStore(subscribe, isOpen, isOpen)
}
