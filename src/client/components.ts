/**
 * The visible pieces: the composer button (star, or Revert | Retry after a refine), the
 * status bar, and the follow-up panel that takes the composer seat while questions are open.
 *
 * @module dsh-smart-prompt/client/components
 */

import React from 'react'
import { splitCommand } from '../command.js'
import { DEFAULT_MODE, type Mode } from '../settings-fields.js'
import { MODE_ORDER, SLIDE, useModeSlide, useModeState, type SlideBarView } from './mode.js'
import { hostModule } from './host-modules.js'
import { claimOnboarding, dismissOnboarding, useOnboardingOpen } from './onboarding.js'
import { applyRefine, cancelRefine, draftBaseline, draftMatches, expireFailure, failedIterate, iterateRefine, retryRefine, revertRefine, runImprove } from './refine.js'
import { useRefineShortcut } from './shortcut.js'
import { effortLabel, MODE_COPY } from './settings.js'
import { clear, storeFor, subscribe, type AttachmentSerializer, type InputActionsFace, type Meta } from './store.js'
import { autoSuggest, clickSuggest, closeOnEdit, dismissSuggest, doubtSuggestions, pickSuggestion, requestMoreSuggestions, retireSuggestions } from './suggest.js'
import { SUGGEST_COLUMNS, SUGGEST_RAYS } from './styles.js'

/** Localized copy lookup bound to the plugin namespace. */
export type TFn = (key: string) => string

/** Props the conversation renderer injects into a session-scoped slot entry. */
export interface SeatProps {
  sessionId?: string
  /** Snapshot selector hook over the Session input machine (current renderers). */
  useInput?: (selector: (state: unknown) => unknown) => unknown
  /** Stable public input actions for this session. */
  inputActions?: InputActionsFace
  /** Older-host fallback: a point-in-time input snapshot. */
  input?: { draft?: unknown; phase?: unknown }
  /** Serializes draft attachments; absent on hosts without the conversation service. */
  serializeAttachments?: AttachmentSerializer
  /**
   * Selector hook over the session's lifecycle (ui-session); absent on older hosts, where the
   * star cannot tell whether the agent is replying and suggestions are only made on demand.
   */
  useSession?: (selector: (state: unknown) => unknown) => unknown
  t: TFn
}

/**
 * Keep a press on the chip from taking focus out of the composer.
 *
 * The host's Lexical setDraft() puts the caret at the end of the new text, but Lexical
 * only applies a selection to the DOM while its contenteditable has focus. A plain
 * button press moved focus onto the chip (and the refine then swaps the star for the
 * Revert | Retry capsule, unmounting the focused button), so the caret ended up outside
 * the input. The host's own toolbar buttons use the same mousedown preventDefault
 * (keepDraftFocus in dsh-client-ui-conversation); click and keyboard activation still work.
 */
const keepComposerFocus = (event: React.MouseEvent): void => { event.preventDefault() }

/**
 * Stroke paths (12x12 grid) for the small line glyphs: a back-arrow for Revert, a circular
 * arrow for Retry, a double chevron up for Iterate (one more pass), a cross for closing the
 * follow-up panel.
 */
const STROKE_ICON_PATH = {
  revert: 'M4.6 2.2L1.8 5L4.6 7.8M1.8 5H7.4A3 3 0 0 1 7.4 11H5.2',
  retry: 'M10.2 6A4.2 4.2 0 1 1 8.6 2.7M8.9 0.9L9.2 3.2L6.9 3.6',
  iterate: 'M2.8 6.2L6 3L9.2 6.2M2.8 9.6L6 6.4L9.2 9.6',
  close: 'M3 3L9 9M9 3L3 9',
  apply: 'M2.5 6L5 8.5L9.5 4',
} as const

/** Small stroke glyph that inherits the label colour (capsule halves, panel close). */
export function StrokeIcon(className: string, kind: keyof typeof STROKE_ICON_PATH): React.ReactElement {
  return React.createElement('svg', { className, viewBox: '0 0 12 12', width: '12', height: '12', 'aria-hidden': 'true', focusable: 'false' },
    React.createElement('path', { d: STROKE_ICON_PATH[kind], fill: 'none', stroke: 'currentColor', strokeWidth: '1.4', strokeLinecap: 'round', strokeLinejoin: 'round' }),
  )
}

/**
 * One labelled capsule button (Revert, Retry, Iterate, or the failure bubble's Retry). Every one
 * keeps the composer's focus on press.
 */
function capsuleButton(className: string, icon: keyof typeof STROKE_ICON_PATH, title: string, label: string, onClick: (event: React.MouseEvent) => void, disabled?: boolean): React.ReactElement {
  return React.createElement('button', { type: 'button', className, title, disabled, onMouseDown: keepComposerFocus, onClick }, StrokeIcon('dip-capsule-icon', icon), label)
}

/** Four-point sparkle outline on a 16x16 grid, centred on (8, 8); the Stardea glyph reuses it. */
export const SPARKLE_PATH = 'M8 1.2l1.35 3.9a2 2 0 001.25 1.25l3.9 1.35-3.9 1.35a2 2 0 00-1.25 1.25L8 14.8l-1.35-3.9a2 2 0 00-1.25-1.25L1.5 8.3l3.9-1.35A2 2 0 006.65 5.7L8 1.2z'

/** Short burst rays (16x16 grid) on the diagonals between the Stardea star's four points. */
const STARDEA_RAYS_PATH = 'M12.2 3.8L13.6 2.4M3.8 3.8L2.4 2.4M12.2 12.2L13.6 13.6M3.8 12.2L2.4 13.6'
/** Shrinks the composer sparkle about its centre so the rays fit around it. */
const STARDEA_STAR_TRANSFORM = 'translate(8 8) scale(.68) translate(-8 -8)'

/**
 * The Stardea glyph: a four-point star with burst rays. `pops` counts clicks: a new count
 * remounts the svg, which replays the pop/burst animation in styles.ts once per click.
 * Shared by the follow-up panel's Stardea buttons and the composer star's next-step face.
 * The star sits in its own group because the animation's CSS transform would otherwise
 * replace the path's shrinking transform.
 */
export function StardeaGlyph(pops: number): React.ReactElement {
  return React.createElement('svg', {
    key: pops,
    className: 'dip-stardea-glyph',
    viewBox: '0 0 16 16',
    'data-pop': pops > 0 ? 'true' : 'false',
    'aria-hidden': 'true',
    focusable: 'false',
  },
  React.createElement('g', { className: 'dip-stardea-star' },
    React.createElement('path', { d: SPARKLE_PATH, transform: STARDEA_STAR_TRANSFORM, fill: 'currentColor' })),
  React.createElement('path', { className: 'dip-stardea-rays', d: STARDEA_RAYS_PATH, fill: 'none', stroke: 'currentColor', strokeWidth: '1.4', strokeLinecap: 'round' }),
  )
}

/** One path of a mode glyph: filled with the text colour, or stroked with it. */
interface GlyphPath {
  readonly d: string
  readonly paint: 'fill' | 'stroke'
  readonly transform?: string
  /** Class of the part a running animation moves (styles.ts); absent on still parts. */
  readonly className?: string
  /**
   * Class of a group drawn around the path, for an animation that must not replace the path's
   * own transform attribute (a CSS transform on the path itself would).
   */
  readonly groupClassName?: string
  /** Normalised path length, so a stroke can be drawn on with a dash of 1 whatever its real length. */
  readonly pathLength?: string
}

/** Stroke width of the outlined glyph parts (16x16 grid), as heavy as the filled parts read at 14px. */
const GLYPH_STROKE_WIDTH = '1.2'

/**
 * The star's glyph per mode, on the same 16x16 grid as the sparkle (user decision):
 * - standard: the original sparkle, unchanged.
 * - detailed: the sparkle stretched into a pen, its lower point on the end of the last
 *   (handwritten) line of a page.
 * - light: a lightning bolt.
 */
const MODE_GLYPH: Readonly<Record<Mode, readonly GlyphPath[]>> = {
  standard: [{ d: SPARKLE_PATH, paint: 'fill' }],
  detailed: [
    // The page with a gap in its right edge where the pen crosses it, and three written lines.
    { d: 'M8.5 9.6V2.5H1.5v12h7v-1.6M3.5 5.5h3M3.5 8h3M3.5 10.5h2.2', paint: 'stroke' },
    // The handwriting stroke the pen is drawing; it ends at the pen's point. While a rewrite runs
    // it is written out again and again (styles.ts).
    { d: 'M3.5 12.6c.8-.7 1.5.6 2.3 0s1.2-.4 1.9-.4', paint: 'stroke', className: 'dip-glyph-ink', pathLength: '1' },
    // The sparkle, narrowed and lengthened, tilted 40 degrees so its lower point lands at (8, 12).
    // While a rewrite runs it travels along the handwriting stroke (styles.ts).
    { d: SPARKLE_PATH, paint: 'fill', transform: 'translate(11.41 7.94) rotate(40) scale(.42 .78) translate(-8 -8)', groupClassName: 'dip-glyph-pen' },
  ],
  light: [{ d: 'M9.6 1.2L3.2 9.2h4.1l-1 5.6 6.5-8.1H8.6l1-5.5z', paint: 'fill' }],
}

/**
 * The glyph of one mode in the text colour, so it follows the host theme: the composer star and
 * the first-use window's mode list draw the same icons.
 *
 * @param className - the svg's class.
 * @param mode - whose glyph.
 */
export function ModeIcon(className: string, mode: Mode): React.ReactElement {
  return React.createElement('svg', { className, viewBox: '0 0 16 16', 'data-mode': mode, 'aria-hidden': 'true', focusable: 'false' },
    ...MODE_GLYPH[mode].map((part, index) => {
      const shape = { d: part.d, transform: part.transform, className: part.className, pathLength: part.pathLength }
      const path = React.createElement('path', part.paint === 'fill'
        ? { key: index, ...shape, fill: 'currentColor' }
        : { key: index, ...shape, fill: 'none', stroke: 'currentColor', strokeWidth: GLYPH_STROKE_WIDTH, strokeLinecap: 'round', strokeLinejoin: 'round' })
      return part.groupClassName !== undefined ? React.createElement('g', { key: index, className: part.groupClassName }, path) : path
    }),
  )
}

/** Read the live draft, preferring the injected hook and falling back to a snapshot prop. */
function readDraft(props: SeatProps): string {
  if (typeof props.useInput === 'function') {
    const value = props.useInput((state: unknown) => {
      const s = state as { draft?: unknown } | null
      return s !== null && s !== undefined && typeof s.draft === 'string' ? s.draft : ''
    })
    if (typeof value === 'string') return value
  }
  const fallback = props.input !== undefined ? props.input.draft : undefined
  return typeof fallback === 'string' ? fallback : ''
}

/** Stable empty list: a selector must not return a fresh array on every read. */
const NO_ATTACHMENTS: readonly string[] = Object.freeze([])

/** Read the composer's ordered attachment ids (empty on hosts whose input state has none). */
function readAttachmentIds(props: SeatProps): readonly string[] {
  if (typeof props.useInput !== 'function') return NO_ATTACHMENTS
  const value = props.useInput((state: unknown) => {
    const ids = (state as { attachmentIds?: unknown } | null)?.attachmentIds
    return Array.isArray(ids) ? ids : NO_ATTACHMENTS
  })
  return Array.isArray(value) ? value as readonly string[] : NO_ATTACHMENTS
}

/**
 * The Stardea rays the star wears on an empty composer, one arm per corner (styles.ts shows a short
 * dash of each as a ray, or a long one as an arm of the X while the suggestions are open).
 */
function SuggestRays(): React.ReactElement {
  const { centre, tips, strokeWidth } = SUGGEST_RAYS
  return React.createElement('svg', { className: 'dip-rays', viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' },
    ...tips.map(([x, y], index) => React.createElement('path', {
      key: index,
      className: 'dip-ray',
      d: 'M' + String(centre) + ' ' + String(centre) + 'L' + String(x) + ' ' + String(y),
      fill: 'none', stroke: 'currentColor', strokeWidth: String(strokeWidth), strokeLinecap: 'round',
    })))
}

/** What the session's agent is doing, as far as next-step suggestions care. */
interface AgentActivity {
  /**
   * The agent is replying now, or a message just sent is on its way to it: there is no finished
   * reply to suggest from yet.
   */
  readonly running: boolean
  /** Nothing was ever sent in this session. */
  readonly blank: boolean
}

/** Without the lifecycle hook nothing is known, and the host decides (it refuses an empty session). */
const ACTIVITY_UNKNOWN: AgentActivity = Object.freeze({ running: false, blank: false })

/** Placement of a pending submission that becomes the next turn (not one queued behind or steering a running turn). */
const SUBMISSION_IN_TRANSCRIPT = 'transcript'

/**
 * A sent message the host accepted but whose turn has not been observed yet. The composer clears on
 * acceptance while `running` arrives later on a separate status stream; without this the star would
 * show the empty-composer (suggest) state for that gap after every send (user bug report).
 */
function hasSubmissionInFlight(state: unknown): boolean {
  const pending = (state as { pendingSubmissions?: unknown } | null)?.pendingSubmissions
  return Array.isArray(pending) && pending.some((item: unknown) =>
    (item as { placement?: unknown } | null)?.placement === SUBMISSION_IN_TRANSCRIPT)
}

/** Read the agent's activity from the injected session hook (primitive selectors, so no new object per read). */
function readActivity(props: SeatProps): AgentActivity {
  if (typeof props.useSession !== 'function') return ACTIVITY_UNKNOWN
  const running = props.useSession((state: unknown) => (state as { running?: unknown } | null)?.running === true)
  const sending = props.useSession(hasSubmissionInFlight)
  const blank = props.useSession((state: unknown) => (state as { blank?: unknown } | null)?.blank === true)
  return { running: running === true || sending === true, blank: blank === true }
}

/** Force a re-render whenever this session's store entry changes. */
export function useSessionState(sessionId: string | undefined): number {
  const [version, setVersion] = React.useState(0)
  React.useLayoutEffect(() => {
    if (sessionId === undefined) return undefined
    return subscribe(sessionId, () => { setVersion((v: number) => v + 1) })
  }, [sessionId])
  return version
}

/**
 * Composer button: one click replaces the draft in place; a second click while
 * busy cancels. Disabled on a slash command with no body. While the composer
 * still holds the refined text it renders as the Revert | Retry capsule instead.
 *
 * On an empty composer a click opens the next-step suggestions instead (suggest.ts), and a click
 * while they are open closes them. The mode glyph then wears the Stardea rays, and while the
 * suggestions are open it fades out and the rays close into an X (user decision). Disabled on an
 * empty composer until the agent has finished a reply.
 */
export function ImproveButton(props: SeatProps): React.ReactElement | null {
  const t = props.t
  const sessionId = props.sessionId
  useSessionState(sessionId)
  const modeState = useModeState()
  const slide = useModeSlide()
  const draft = readDraft(props)
  const attachmentIds = readAttachmentIds(props)
  const rawRevision = props.useInput?.((input) => (input as { draftRev?: unknown } | null)?.draftRev)
  const revision = typeof rawRevision === 'number' ? rawRevision : undefined
  const inputPhase = props.useInput?.((input) => (input as { phase?: unknown } | null)?.phase) ?? props.input?.phase
  const frozen = inputPhase === 'adjudicating' || inputPhase === 'submitting' || inputPhase === 'sending'
  // A leading slash token belongs to the harness; only the text after it is ours.
  // A command with no body therefore has nothing to enhance — but a command WITH a
  // body is exactly the case worth enhancing.
  const split = splitCommand(draft)
  const commandOnly = split.command !== '' && split.body === ''
  const blocked = split.body === ''
  const state = sessionId !== undefined ? storeFor(sessionId) : null
  const busy = state !== null && state.phase === 'busy'
  const activity = readActivity(props)
  // An empty composer (attachments do not count: a suggestion only fills in the text): a click
  // works the next-step suggestions rather than a refine.
  const suggestMode = !busy && draft.trim() === ''
  const actions = props.inputActions ?? null
  const pending = state?.phase === 'pending'
  const conflict = pending && !draftMatches(state.baseline, draft, revision, attachmentIds, actions)

  // Sibling slots can use the mounted composer for suggestions and failure Retry. A
  // request that outlives this slot keeps its baseline, never these mutable input actions.
  React.useLayoutEffect(() => {
    if (state === null) return undefined
    state.actions = actions
    state.attachmentIds = attachmentIds
    state.serialize = props.serializeAttachments ?? null
    return () => {
      if (state.actions !== actions) return
      state.actions = null
      state.attachmentIds = NO_ATTACHMENTS
      state.serialize = null
    }
  }, [state, actions, attachmentIds, props.serializeAttachments])

  React.useLayoutEffect(() => {
    if (pending && !conflict && !frozen && sessionId !== undefined && actions !== null) {
      applyRefine(sessionId, draft, revision, actions)
    }
  }, [pending, conflict, frozen, sessionId, actions, draft, revision, attachmentIds])

  // The star's click and configured shortcut share this action and its disabled check.
  // On an empty composer the star asks for next-step suggestions, which need a finished reply.
  const noReplyYet = activity.blank || activity.running
  const isDisabled = pending || (!busy && (suggestMode ? actions === null || noReplyYet : blocked || actions === null))

  const onClick = React.useCallback((event?: React.MouseEvent) => {
    // The click that ends a slide on the star only picked the mode.
    if (event !== undefined && slide.endsSlide(event)) return
    if (isDisabled) return
    dismissOnboarding()
    if (sessionId === undefined || actions === null) return
    if (storeFor(sessionId).phase === 'busy') {
      cancelRefine(sessionId, t)
      return
    }
    if (draft.trim() === '') {
      clickSuggest(sessionId, t)
      return
    }
    runImprove(sessionId, draft, draftBaseline(draft, revision, attachmentIds, actions), t)
  }, [sessionId, actions, draft, revision, attachmentIds, t, slide.endsSlide, isDisabled])

  // The suggestions belong to an empty composer: typing (or sending) closes them. Rechecked when the
  // popover opens too: a reply that lands after the user started typing must not leave it open.
  const suggestOpen = state !== null && state.suggest.open
  React.useEffect(() => { if (sessionId !== undefined) closeOnEdit(sessionId, draft) }, [sessionId, draft, suggestOpen])

  // Back from another session: replies there went unseen, so the made suggestions wait for the host
  // to confirm them. Declared before the auto-suggest effect so it runs first on mount.
  React.useEffect(() => { if (sessionId !== undefined) doubtSuggestions(sessionId) }, [sessionId])

  // Auto-suggest: whenever the session shows (it returns) and whenever the agent finishes a reply,
  // fetch that reply's suggestions; the host made them already, or makes them once.
  const draftNow = React.useRef(draft)
  draftNow.current = draft
  const auto = modeState.autoSuggest && !activity.blank
  React.useEffect(() => {
    if (sessionId === undefined || !auto || activity.running) return
    void autoSuggest(sessionId, () => draftNow.current, t)
  }, [sessionId, auto, activity.running, t])
  // A message was sent and the agent is replying: the suggestions belong to the reply before it.
  React.useEffect(() => { if (sessionId !== undefined && activity.running) retireSuggestions(sessionId) }, [sessionId, activity.running])

  const action = busy
    ? t('buttonTitleBusy')
    : suggestMode
      ? noReplyYet ? t('suggestWaitTitle') : suggestOpen ? t('suggestCloseTitle') : t('suggestTitle')
      : commandOnly ? t('commandOnlyTitle') : split.command !== '' ? t('buttonTitleCommand') : t('buttonTitle')
  const title = modeState.switchable ? action + '\n' + t('starDragHint') : action

  // Refined = the composer still holds exactly the text we wrote. Editing or sending
  // the draft changes it, which returns the chip to the star with no extra bookkeeping.
  // A failed Iterate leaves the version it started from in the composer: it keeps its capsule.
  const refined = state !== null && !busy && (
    (state.phase === 'done' && state.enhanced !== '' && draft === state.enhanced)
    || (sessionId !== undefined && failedIterate(sessionId) && draft === state.backup))

  // The first-use window explains the slide, so it opens only once the star is on screen and the
  // slide works.
  const starSwitchable = modeState.switchable && !refined && !pending
  React.useEffect(() => { if (starSwitchable) claimOnboarding() }, [starSwitchable])

  // The shortcut follows the star, so the Revert | Retry | Iterate capsule has no shortcut.
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  useRefineShortcut(onClick, modeState.refineShortcut, !refined && !isDisabled, rootRef)

  // Revert steps back one version: the refined prompt an Iterate built on, else the draft.
  const onRevert = React.useCallback(() => {
    if (sessionId === undefined) return
    revertRefine(sessionId, actions)
  }, [sessionId, actions])

  // Retry regenerates from the text the refine started from (the Revert target), not from
  // the current refined text, so repeated retries never compound rewrites.
  const onRetry = React.useCallback(() => {
    if (sessionId === undefined || actions === null) return
    retryRefine(sessionId, t, draftBaseline(draft, revision, attachmentIds, actions))
  }, [sessionId, actions, draft, revision, attachmentIds, t])

  // Iterate refines the refined text again, in the mode that made it; that is what compounds.
  const onIterate = React.useCallback(() => {
    if (sessionId === undefined || actions === null) return
    iterateRefine(sessionId, draftBaseline(draft, revision, attachmentIds, actions), t)
  }, [sessionId, actions, draft, revision, attachmentIds, t])

  if (conflict && sessionId !== undefined) {
    return React.createElement('div', { className: 'dip-root', role: 'group', 'aria-label': t('pendingResult') },
      capsuleButton('dip-apply', 'apply', t('applyResultHint'), t('applyResult'), () => {
        if (actions !== null && !frozen) applyRefine(sessionId, draft, revision, actions, true)
      }, actions === null || frozen),
      React.createElement('span', { className: 'dip-divider', 'aria-hidden': 'true' }),
      capsuleButton('dip-revert', 'close', t('discardResultHint'), t('discardResult'), () => {
        if (storeFor(sessionId).phase === 'pending') clear(sessionId)
      }),
    )
  }

  if (refined) {
    // After a refine the button itself becomes the Revert | Retry | Iterate capsule: the same
    // plate, three segments split by hairline dividers (user decision: a third segment, not a menu).
    return React.createElement('div', { className: 'dip-root', 'data-refined': 'true', role: 'group' },
      capsuleButton('dip-revert', 'revert', t('revertTitle'), t('revert'), onRevert),
      React.createElement('span', { className: 'dip-divider', 'aria-hidden': 'true' }),
      capsuleButton('dip-retry', 'retry', t('retryTitle'), t('retry'), onRetry),
      React.createElement('span', { className: 'dip-divider', 'aria-hidden': 'true' }),
      capsuleButton('dip-iterate', 'iterate', t('iterateTitle'), t('iterate'), onIterate),
    )
  }

  // A click improves (or cancels while busy). Holding the star, or sliding it sideways, opens the
  // mode bar instead (see mode.ts); the glyph shows the active mode. The pointer handlers sit on the
  // capsule around the button, which then keeps the pointer for the rest of the slide.
  return React.createElement('div', {
    ref: rootRef,
    className: 'dip-root',
    'data-busy': busy ? 'true' : 'false',
    'data-mode': modeState.mode,
    // Absent with a draft, and while disabled (no reply yet, agent replying): a disabled star stays
    // plain and low-key, the rays appearing only once a click would work (user decision).
    'data-suggest': suggestMode && !isDisabled ? (suggestOpen ? 'open' : 'ready') : undefined,
    // A draft the star can act on: its rim turns blue, so it reads as active in its other role
    // (refine rather than next-step suggestions; user decision). Not while it is disabled.
    'data-armed': !suggestMode && !isDisabled ? 'true' : undefined,
    ...slide.handlers,
  },
  React.createElement('button', {
    type: 'button',
    className: 'dip-btn',
    onMouseDown: keepComposerFocus,
    disabled: isDisabled,
    'aria-label': suggestMode ? t('suggestAria') : t('buttonAria'),
    'aria-expanded': suggestMode ? suggestOpen : undefined,
    'data-mode': modeState.mode,
    title,
    onClick,
  },
  ModeIcon('dip-icon', modeState.mode),
  SuggestRays(),
  ),
  slide.bar !== null ? SlideBar({ view: slide.bar, t }) : null,
  )
}

/**
 * The mode bar's segment names: shorter than the settings page's mode names (user decision), so
 * each fits its segment.
 */
const SLIDE_LABEL: Readonly<Record<Mode, string>> = Object.freeze({ detailed: 'slideDetailed', standard: 'slideStandard', light: 'slideLight' })

/** Host module that draws the mode bar into the page body. */
const REACT_DOM_MODULE = 'react-dom'

type CreatePortal = (children: React.ReactNode, container: Element) => React.ReactPortal

/** ReactDOM's createPortal; null on a host that does not serve it, where the bar is not drawn. */
function loadCreatePortal(): CreatePortal | null {
  const mod = hostModule(REACT_DOM_MODULE) as { createPortal?: unknown } | undefined
  return typeof mod?.createPortal === 'function' ? mod.createPortal as CreatePortal : null
}

/**
 * The mode bar a press on the star opens: a capsule with one segment per mode, icon and name,
 * and a thumb on the selected one. It is drawn into the page body at a fixed position above the
 * star (mode.ts places it), so it covers the page without taking or moving any layout, and the
 * composer's overflow cannot clip it. The host's theme tokens are set on the body, so it still
 * follows the theme. It takes no pointer input: the star keeps the pointer while it is open.
 * Without a page body or ReactDOM nothing is drawn; the slide still picks the mode on release.
 */
function SlideBar(props: { view: SlideBarView; t: TFn }): React.ReactElement | null {
  const { view, t } = props
  const createPortal = loadCreatePortal()
  if (createPortal === null || typeof document === 'undefined' || document.body === null || document.body === undefined) return null
  const index = MODE_ORDER.indexOf(view.selected)
  return createPortal(React.createElement('div', {
    className: 'dip-slide',
    role: 'listbox',
    'aria-label': t('settingsMode'),
    style: { left: view.left, bottom: view.bottom, transformOrigin: String(view.originX) + 'px 100%' },
  },
  React.createElement('span', { className: 'dip-slide-thumb', 'aria-hidden': 'true', style: { transform: 'translateX(' + String(index * SLIDE.segmentPx) + 'px)' } }),
  ...MODE_ORDER.map((mode) => React.createElement('span', {
    key: mode,
    className: 'dip-slide-seg',
    role: 'option',
    'data-mode': mode,
    'data-selected': mode === view.selected ? 'true' : 'false',
    'aria-selected': mode === view.selected,
  },
  ModeIcon('dip-slide-icon', mode),
  React.createElement('span', { className: 'dip-slide-label' }, t(SLIDE_LABEL[mode])),
  )),
  ), document.body)
}

/**
 * Clicks inside the overlay must not reach the composer card around its anchor, whose own click
 * handler (workspace trigger) would also fire.
 */
const keepInOverlay = (event: React.MouseEvent): void => { event.stopPropagation() }

/**
 * The first-use window: a small card floating above the composer, by the star, that explains the
 * press-and-slide and what each mode does. Open once per browser (see onboarding.ts); it takes no
 * focus and no composer space, so typing carries on while it shows. The active mode's row is
 * highlighted, so a slide tried while reading it shows its effect here too.
 */
export function OnboardingWindow(props: { t: TFn }): React.ReactElement | null {
  const { t } = props
  const open = useOnboardingOpen()
  const { mode } = useModeState()
  const titleId = React.useId()
  if (!open) return null
  return React.createElement('div', { className: 'dip-onboard', role: 'dialog', 'aria-labelledby': titleId, onClick: keepInOverlay },
    React.createElement('div', { className: 'dip-onboard-head' },
      React.createElement('p', { id: titleId, className: 'dip-onboard-title' }, t('onboardingTitle')),
      React.createElement('button', { type: 'button', className: 'dip-onboard-close', 'aria-label': t('onboardingClose'), title: t('onboardingClose'), onMouseDown: keepComposerFocus, onClick: dismissOnboarding },
        StrokeIcon('dip-onboard-close-icon', 'close'))),
    React.createElement('p', { className: 'dip-onboard-text' }, t('onboardingDrag')),
    React.createElement('ul', { className: 'dip-onboard-modes' },
      ...MODE_ORDER.map((value) => React.createElement('li', { key: value, className: 'dip-onboard-mode', 'data-mode': value, 'data-active': value === mode ? 'true' : 'false' },
        ModeIcon('dip-onboard-icon', value),
        React.createElement('span', { className: 'dip-onboard-desc' },
          t(MODE_COPY[value].hint),
          value === DEFAULT_MODE ? React.createElement('span', { className: 'dip-onboard-tag' }, t('onboardingDefault')) : null)))),
    React.createElement('p', { className: 'dip-onboard-text dip-onboard-note' }, t('onboardingSettings')),
    React.createElement('div', { className: 'dip-onboard-foot' },
      React.createElement('button', { type: 'button', className: 'dip-onboard-ok', onMouseDown: keepComposerFocus, onClick: dismissOnboarding }, t('onboardingDismiss'))),
  )
}

/**
 * The Stardea button at the foot of the suggestions panel: the only control that asks for more
 * (user decision). Its glyph pops on every click and turns while the new row is on its way.
 */
function MoreSuggestionsButton(props: { busy: boolean; t: TFn; onClick: () => void }): React.ReactElement {
  const { busy, t } = props
  const [pops, setPops] = React.useState(0)
  return React.createElement('button', {
    type: 'button',
    className: 'dip-stardea dip-suggest-more',
    'aria-label': t('suggestMoreTitle'),
    title: t('suggestMoreTitle'),
    'data-busy': busy ? 'true' : 'false',
    disabled: busy,
    onMouseDown: keepComposerFocus,
    onClick: () => { setPops((count: number) => count + 1); props.onClick() },
  },
  StardeaGlyph(pops),
  React.createElement('span', { className: 'dip-stardea-label' }, t('suggestMore')),
  )
}

/**
 * The next-step suggestions panel, in the composer above its card (the dock slot), spanning its
 * width, so it pushes the transcript up rather than covering it. Suggestions are cards, two per
 * row; the Stardea button at its foot adds a row below. A card writes its sentence into the
 * composer and closes the panel. Closing keeps the suggestions.
 */
export function SuggestPopover(props: { sessionId?: string; t: TFn }): React.ReactElement | null {
  const { sessionId, t } = props
  useSessionState(sessionId)
  const titleId = React.useId()
  if (sessionId === undefined) return null
  const state = storeFor(sessionId)
  const suggest = state.suggest
  if (!suggest.open) return null
  const loading = suggest.generating
  const note = suggest.error !== null
    ? React.createElement('p', { className: 'dip-suggest-note', 'data-kind': 'error', role: 'alert' }, suggest.error)
    : React.createElement('p', { className: 'dip-suggest-note', role: 'status' }, loading ? t('suggestLoading') : t('suggestMoreHint'))
  const footer = React.createElement('div', { className: 'dip-suggest-foot' },
    note,
    React.createElement(MoreSuggestionsButton, { busy: suggest.controller !== null, t, onClick: () => { requestMoreSuggestions(sessionId, t) } }))
  return React.createElement('div', { className: 'dip-suggest', role: 'dialog', 'aria-labelledby': titleId, 'aria-busy': loading, onClick: keepInOverlay },
    React.createElement('div', { className: 'dip-suggest-head' },
      React.createElement('p', { id: titleId, className: 'dip-suggest-title' }, t('suggestTitleHead')),
      React.createElement('button', {
        type: 'button', className: 'dip-onboard-close', 'aria-label': t('suggestClose'), title: t('suggestClose'),
        onMouseDown: keepComposerFocus, onClick: () => { dismissSuggest(sessionId) },
      }, StrokeIcon('dip-onboard-close-icon', 'close'))),
    React.createElement('ul', { className: 'dip-suggest-list' },
      // Suggestions not yet confirmed for this point are from a past round: only placeholders show.
      ...(suggest.current ? suggest.suggestions : []).map((text) => React.createElement('li', { key: text },
        React.createElement('button', {
          type: 'button', className: 'dip-suggest-item', onMouseDown: keepComposerFocus,
          onClick: () => { pickSuggestion(sessionId, text, state.actions) },
        }, text))),
      // The row on its way: placeholder cards where it will land.
      ...(loading ? Array.from({ length: SUGGEST_COLUMNS }, (_unused, index) => React.createElement('li', { key: 'loading-' + String(index), 'aria-hidden': 'true' },
        React.createElement('div', { className: 'dip-suggest-item', 'data-loading': 'true' }))) : [])),
    footer,
  )
}

/** Token use as `input(cached) - output`, e.g. `1200(3400) - 560`, in plain integers. */
function tokenReport(usage: NonNullable<Meta['usage']>): string {
  return String(usage.input) + '(' + String(usage.cached) + ') - ' + String(usage.output)
}

const EFFORT_FALLBACK_COPY = {
  'unsupported-override': 'effortUnsupported',
  'unsupported-session': 'effortSessionUnsupported',
  'capabilities-unavailable': 'effortCapabilitiesUnavailable',
} as const

function reasoningText(report: Meta['reasoning'], t: TFn): string {
  if (report === undefined) return ''
  const requested = effortLabel(report.requested, t)
  const effective = effortLabel(report.effective, t)
  const value = report.requested === report.effective ? effective : requested + ' → ' + effective
  const reason = report.fallback !== undefined ? ' (' + t(EFFORT_FALLBACK_COPY[report.fallback]) + ')' : ''
  return ' \u00b7 ' + t('settingsEffort') + ' ' + value + reason
}

/** Human-readable certificate: "保真 12/12 · 1.4x · 2.1s · tokens 1200(3400) - 560". */
function certificate(meta: Meta, t: TFn): string {
  const parts: string[] = []
  if (meta.anchors.total > 0) {
    parts.push(t('fidelity') + ' ' + String(meta.anchors.kept) + '/' + String(meta.anchors.total))
  }
  parts.push(meta.ratioLabel)
  parts.push((Math.round(meta.elapsedMs / 100) / 10).toFixed(1) + 's')
  if (meta.contextUsed !== 'none') parts.push(t('contextTag'))
  if (meta.questions !== undefined && meta.questions.answered > 0) {
    parts.push(t('answeredTag') + ' ' + String(meta.questions.answered) + '/' + String(meta.questions.asked))
  }
  if (meta.usage !== undefined) parts.push(t('tokens') + ' ' + tokenReport(meta.usage))
  return parts.join(' \u00b7 ')
}

/** Exit duration of the status bubble; must match `dip-bar-out` in styles.ts. */
const BUBBLE_EXIT_MS = 160
/** How long a success bubble stays before it hides. */
const BUBBLE_DONE_MS = 8000
/** How long a failure bubble stays before the session returns to idle. */
const BUBBLE_ERROR_MS = 12000

/** What the status bubble shows; null when it should be hidden. */
interface Bubble { kind: 'done' | 'error' | 'pending'; text: string }

function sameBubble(a: Bubble | null, b: Bubble | null): boolean {
  return a === b || (a !== null && b !== null && a.kind === b.kind && a.text === b.text)
}

function bubbleFor(state: ReturnType<typeof storeFor> | null, phase: string, hidden: boolean, t: TFn): Bubble | null {
  if (state === null || hidden) return null
  if (phase === 'pending') return { kind: 'pending', text: t('pendingStatus') + reasoningText(state.meta?.reasoning, t) }
  if (phase !== 'done' && phase !== 'error') return null
  if (phase === 'error') return { kind: 'error', text: state.error !== null ? state.error : t('err_UNKNOWN') }
  const meta = state.meta
  const note = meta !== null && meta.note !== '' ? t('preserved') + ' ' + meta.note : ''
  return { kind: 'done', text: t('done') + (meta !== null ? reasoningText(meta.reasoning, t) + ' \u00b7 ' + certificate(meta, t) : '') + (note !== '' ? ' \u00b7 ' + note : '') }
}

/**
 * Status bar, rendered above the composer card. Reads the store directly,
 * so it needs no slot props beyond the session id.
 */
export function StatusBar(props: { sessionId?: string; t: TFn }): React.ReactElement | null {
  const { sessionId, t } = props
  useSessionState(sessionId)
  const state = sessionId !== undefined ? storeFor(sessionId) : null
  const phase = state !== null ? state.phase : 'idle'
  const token = state !== null ? [state.enhanced.length, state.error ?? '', state.meta !== null ? state.meta.elapsedMs : 0].join(':') : ''
  const [hiddenToken, setHiddenToken] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (sessionId === undefined) return undefined
    if (phase !== 'done' && phase !== 'error') return undefined
    const ms = phase === 'done' ? BUBBLE_DONE_MS : BUBBLE_ERROR_MS
    // A finished refine only hides the bar: clearing the store would drop the backup the
    // composer capsule needs for Revert/Retry until the draft is edited or sent.
    const timer = window.setTimeout(() => {
      if (phase === 'done') setHiddenToken(token)
      else expireFailure(sessionId)
    }, ms)
    return () => { window.clearTimeout(timer) }
  }, [sessionId, phase, token])

  // Each refine's success bubble shows once. The bar that first displays it claims it in the
  // store; a bar that later finds it claimed by someone else stays hidden. That covers both
  // ways the host can bring a session back: remounting the bar, or re-rendering the same bar
  // with another session id and then this one — hence a claim token per (instance, session).
  const claim = React.useRef<{ sessionId: string | undefined; token: object }>({ sessionId, token: {} })
  if (claim.current.sessionId !== sessionId) claim.current = { sessionId, token: {} }
  const self = claim.current.token
  const claimable = state !== null && phase === 'done' && state.doneBubbleOwner === null
  React.useEffect(() => {
    // Claimed after commit so a discarded render (StrictMode) cannot claim it unseen.
    if (claimable && state !== null) state.doneBubbleOwner = self
  }, [claimable, state, self])
  const doneHidden = hiddenToken === token || (state !== null && state.doneBubbleOwner !== null && state.doneBubbleOwner !== self)
  const bubble = bubbleFor(state, phase, phase === 'done' && doneHidden, t)

  // Keep the last bubble mounted briefly after it is hidden so it can slide down and fade
  // out; React would otherwise remove it at once. Adjusting state during render is React's
  // documented way to react to a prop/store change without an extra committed frame.
  const [shown, setShown] = React.useState<Bubble | null>(null)
  const [leaving, setLeaving] = React.useState<Bubble | null>(null)
  if (!sameBubble(bubble, shown)) {
    setLeaving(bubble === null ? shown : null)
    setShown(bubble)
  }

  React.useEffect(() => {
    if (leaving === null) return undefined
    // A timer rather than animationend: with reduced motion the animation never runs.
    const timer = window.setTimeout(() => { setLeaving(null) }, BUBBLE_EXIT_MS)
    return () => { window.clearTimeout(timer) }
  }, [leaving])

  // Retry resends the draft the failed request started from (kept as `backup`); the host
  // still holds any follow-up answers given for it, so the follow-up panel is not shown again.
  // The overlay anchor sits inside the composer card, whose own click handler (workspace
  // trigger) must not also fire.
  const onRetry = React.useCallback((event: React.MouseEvent) => {
    event.stopPropagation()
    if (sessionId === undefined) return
    const current = storeFor(sessionId)
    if (current.phase !== 'error' || current.actions === null) return
    retryRefine(sessionId, t)
  }, [sessionId, t])

  const visible = bubble ?? leaving
  if (visible === null) return null
  const canRetry = visible.kind === 'error' && state !== null && splitCommand(state.backup).body !== ''
  return React.createElement('div', {
    className: 'dip-bar',
    'data-kind': visible.kind,
    'data-state': bubble === null ? 'leaving' : 'entering',
  },
  React.createElement('span', { className: 'dip-bar-text', title: visible.kind !== 'error' ? visible.text : undefined, role: visible.kind === 'pending' ? 'status' : undefined }, visible.text),
  canRetry
    ? capsuleButton('dip-bar-retry', 'retry', t('retryFailedTitle'), t('retry'), onRetry)
    : null,
  )
}

