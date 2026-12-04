/**
 * The refine flow, as store transitions. A draft goes to the host; the reply either rewrites
 * the composer, fails, or opens the follow-up panel, whose answers continue the same refine.
 * The composer button, the status bubble and the panel all drive refines through these
 * functions, so each step has one implementation.
 *
 * @module dsh-smart-prompt/client/refine
 */

import { splitCommand } from '../command.js'
import type { TFn } from './components.js'
import { ENDPOINT, isAbort, postJson, type AnswerBody, type ApiResponse, type Endpoint } from './api.js'
import { isOneOf, MODE_VALUES, type Mode } from '../settings-fields.js'
import { clear, closeAsk, notify, storeFor, type AskNotice, type AskQuestion, type AskRun, type DraftBaseline, type Idea, type InputActionsFace } from './store.js'

/** `kind` of the pending interaction the follow-up panel is published as. */
export const FOLLOW_UP_KIND = 'dsh-smart-prompt-follow-up'

/** The pending interaction that puts the follow-up panel into a session's composer seat. */
export interface FollowUpInteraction {
  readonly kind: typeof FOLLOW_UP_KIND
  /** The host's run id: a new refine gets a new key. */
  readonly key: string
  readonly sessionId: string
}

/** The host's publisher: shows one interaction, returns the function that withdraws it. */
export type FollowUpPublisher = (interaction: FollowUpInteraction, delegate: () => Promise<void>) => () => void

/**
 * Set once the uiSession mount ran. Refines ask for follow-up questions only while it is set:
 * without it the panel could not be shown, and the host would wait for answers forever.
 */
let publisher: FollowUpPublisher | null = null

/**
 * Make follow-up questions possible.
 *
 * @param publish - the host's pending-interaction publisher.
 * @returns undoes it (refines started after that ask no questions).
 */
export function providePublisher(publish: FollowUpPublisher): () => void {
  publisher = publish
  return () => { if (publisher === publish) publisher = null }
}

/**
 * The interaction if it is this plugin's follow-up panel, else null (the composer-chain
 * selector: another domain's interaction leaves the seat to its own entry).
 *
 * @param value - a session's current pending interaction (any domain's).
 */
export function asFollowUp(value: unknown): FollowUpInteraction | null {
  if (typeof value !== 'object' || value === null) return null
  const { kind, key, sessionId } = value as { kind?: unknown; key?: unknown; sessionId?: unknown }
  return kind === FOLLOW_UP_KIND && typeof key === 'string' && typeof sessionId === 'string' ? value as FollowUpInteraction : null
}

/**
 * Localized copy for a failure reply: the copy for its code, else the host's own message,
 * else the generic failure.
 */
export function failureText(data: ApiResponse, t: TFn): string {
  const key = 'err_' + (typeof data.code === 'string' ? data.code : 'UNKNOWN')
  const localized = t(key)
  if (localized !== key) return localized
  return typeof data.message === 'string' && data.message !== '' ? data.message : t('err_UNKNOWN')
}

/** Localized copy for a request that never got a reply. */
export function transportFailureText(error: unknown, t: TFn): string {
  return isAbort(error) ? t('err_ABORTED') : t('err_UPSTREAM')
}

/** End the refine as failed. The draft is untouched; `backup` keeps the request's draft for Retry. */
function fail(sessionId: string, message: string): void {
  closeAsk(sessionId)
  const latest = storeFor(sessionId)
  latest.phase = 'error'
  latest.error = message
  latest.controller = null
  notify(sessionId)
}

/** The follow-up questions of a reply, or null when it carries none (or a malformed set). */
function parseAsk(value: unknown): { runId: string; questions: { id: string; question: string }[] } | null {
  if (typeof value !== 'object' || value === null) return null
  const { runId, questions } = value as { runId?: unknown; questions?: unknown }
  if (typeof runId !== 'string' || runId === '' || !Array.isArray(questions)) return null
  const valid = questions.flatMap((item) => {
    const question = item as { id?: unknown; question?: unknown } | null
    return typeof question === 'object' && question !== null && typeof question.id === 'string' && typeof question.question === 'string'
      ? [{ id: question.id, question: question.question }]
      : []
  })
  return valid.length > 0 ? { runId, questions: valid } : null
}

/** The well-formed ideas of a `/stardea` reply. */
function parseIdeas(value: readonly unknown[]): Idea[] {
  return value.flatMap((item) => {
    const idea = item as { id?: unknown; text?: unknown; source?: unknown } | null
    return typeof idea === 'object' && idea !== null && typeof idea.id === 'string' && typeof idea.text === 'string' && idea.text !== ''
      ? [{ id: idea.id, text: idea.text, source: typeof idea.source === 'string' ? idea.source : '' }]
      : []
  })
}

/** Tell the host to drop a waiting refine. The panel is gone either way, so the reply is not needed. */
function postCancel(runId: string): Promise<void> {
  return postJson(ENDPOINT.cancel, { runId }).then(() => undefined, () => undefined)
}

/** Cancel the refine whose panel is open: the refine ends as cancelled, the draft untouched. */
function cancelAsk(sessionId: string, t: TFn): Promise<void> {
  const run = storeFor(sessionId).ask
  if (run === null) return Promise.resolve()
  fail(sessionId, t('err_ABORTED'))
  return postCancel(run.runId)
}

/** Show the follow-up panel for a refine the host keeps waiting until it is answered. */
function openAsk(sessionId: string, reply: { runId: string; questions: { id: string; question: string }[] }, t: TFn): void {
  const publish = publisher
  if (publish === null) {
    // The seat went away while the request ran (plugin teardown): nothing can answer.
    void postCancel(reply.runId)
    fail(sessionId, t('err_ABORTED'))
    return
  }
  const run: AskRun = {
    runId: reply.runId,
    questions: reply.questions.map(({ id, question }) => ({ id, question, ideas: [], selected: new Set<string>(), custom: '', pending: false, notice: null })),
    stardea: new AbortController(),
    unpublish: () => {},
  }
  const state = storeFor(sessionId)
  state.ask = run
  // Nothing is in flight while the panel is open; the busy star cancels through /cancel instead.
  state.controller = null
  try {
    // The panel cannot be handed to another UI, so a host teardown that takes it away cancels the refine.
    run.unpublish = publish({ kind: FOLLOW_UP_KIND, key: run.runId, sessionId }, () => (storeFor(sessionId).ask === run ? cancelAsk(sessionId, t) : Promise.resolve()))
  } catch (error) {
    console.error('[dsh-smart-prompt] follow-up panel could not be shown', error)
    void cancelAsk(sessionId, t)
    return
  }
  notify(sessionId)
}

/** Apply one refine reply: `/improve` and `/answer` answer in the same shapes. */
function settle(sessionId: string, data: ApiResponse, t: TFn): void {
  if (data.ok === true && typeof data.text === 'string' && data.text !== '') {
    const latest = storeFor(sessionId)
    latest.enhanced = data.text
    latest.meta = data.meta !== undefined ? data.meta : null
    latest.phase = 'pending'
    latest.controller = null
    notify(sessionId)
    return
  }
  const ask = data.ok === true ? parseAsk(data.ask) : null
  if (ask !== null) openAsk(sessionId, ask, t)
  else fail(sessionId, failureText(data, t))
}

/** Settle only the current request, including when a transport replies after cancellation. */
async function send(sessionId: string, controller: AbortController, endpoint: Endpoint, body: unknown, t: TFn): Promise<void> {
  try {
    const data = await postJson(endpoint, body, controller.signal)
    if (storeFor(sessionId).controller !== controller || controller.signal.aborted) {
      if (storeFor(sessionId).controller === controller) fail(sessionId, t('err_ABORTED'))
      return
    }
    settle(sessionId, data, t)
  } catch (error) {
    if (storeFor(sessionId).controller === controller) fail(sessionId, transportFailureText(error, t))
  }
}

/** Save a comparison point without keeping a detached composer's actions alive. */
export function draftBaseline(text: string, revision: number | undefined, attachmentIds: readonly string[], actions: InputActionsFace | null): DraftBaseline {
  return { text, revision, attachmentIds: [...attachmentIds], owner: revision !== undefined && actions !== null ? new WeakRef(actions) : undefined }
}

/** A recreated shell has a new revision counter, so compare its restored text. */
export function draftMatches(baseline: DraftBaseline | null, text: string, revision: number | undefined, attachmentIds: readonly string[], actions: InputActionsFace | null): boolean {
  return baseline !== null && baseline.text === text
    && baseline.attachmentIds.length === attachmentIds.length
    && baseline.attachmentIds.every((id, index) => id === attachmentIds[index])
    && (baseline.owner?.deref() !== actions || baseline.revision === revision)
}

/** Apply through the committed composer only. A click explicitly permits replacing an edited draft. */
export function applyRefine(sessionId: string, text: string, revision: number | undefined, actions: InputActionsFace, explicit = false): void {
  const state = storeFor(sessionId)
  if (state.phase !== 'pending' || state.actions !== actions) return
  const liveRevision = actions.captureInsertion?.().draftRev
  if (revision !== undefined && liveRevision !== undefined && revision !== liveRevision) return
  const unchanged = draftMatches(state.baseline, text, revision, state.attachmentIds, actions)
  if (!unchanged && !explicit) return
  state.phase = 'done'
  state.baseline = null
  actions.setDraft(state.enhanced)
  notify(sessionId)
}

/** How a refine relates to the ones before it. */
export interface RefineOptions {
  /** The mode to ask for; omitted or null leaves it to the settings page. */
  mode?: Mode | null
  /**
   * Keep the Iterate trail: true when the refine redoes or builds on the current one (Retry,
   * Iterate). A refine started from the star begins a new trail.
   */
  keepTrail?: boolean
}

/**
 * Send one draft to the host and hold the result for the mounted composer.
 *
 * Shared by the composer button, Iterate and both Retries, so all follow the same state
 * transitions: busy -> pending (result ready to apply), busy -> error (draft
 * untouched), or busy with the follow-up panel open, which continues the refine through
 * {@link submitAsk}. A slash-command draft with no body is ignored.
 *
 * @param sessionId - the session whose composer is rewritten.
 * @param text - the draft to enhance; becomes the Revert target.
 * @param baseline - composer draft that may be replaced automatically.
 * @param t - localized copy lookup for failure messages.
 * @param options - the mode to ask for, and whether the Iterate trail stays.
 */
export function runImprove(sessionId: string, text: string, baseline: DraftBaseline | null, t: TFn, options: RefineOptions = {}): void {
  if (splitCommand(text).body === '') return
  const mode = options.mode ?? null
  const current = storeFor(sessionId)
  const controller = new AbortController()
  current.controller = controller
  current.phase = 'busy'
  current.error = null
  current.backup = text
  current.baseline = baseline
  current.mode = mode
  if (options.keepTrail !== true) current.trail = []
  current.meta = null
  current.enhanced = ''
  // A new refine gets its own success bubble.
  current.doneBubbleOwner = null
  notify(sessionId)

  // The attachments in the composer now: they stay there whatever the refine does.
  const attachmentIds = current.attachmentIds
  const serialize = current.serialize

  void (async () => {
    let attachments: readonly unknown[] = []
    try {
      if (attachmentIds.length > 0 && serialize !== null) attachments = await serialize(attachmentIds)
    } catch {
      // Typically a file still uploading: refining without it would ignore what the user attached.
      if (current.controller === controller) fail(sessionId, controller.signal.aborted ? t('err_ABORTED') : t('err_ATTACHMENTS'))
      return
    }
    // Without a mode the host reads it from the plugin settings page.
    await send(sessionId, controller, ENDPOINT.improve, {
      sessionId,
      text,
      ...(mode !== null ? { mode } : {}),
      ...(attachments.length > 0 ? { attachments } : {}),
      ...(publisher !== null ? { interactive: true } : {}),
    }, t)
  })()
}

/**
 * Redo the current refine (the capsule's Retry, the failure bubble's Retry): from the text it
 * started from, in the mode it asked for, keeping the Iterate trail. After an Iterate that text is
 * the previous refined version, so Retry regenerates the step Revert would undo (user decision).
 */
export function retryRefine(sessionId: string, t: TFn, baseline?: DraftBaseline): void {
  const current = storeFor(sessionId)
  // The failure bubble retries the old request, so an edit made after that request is still a conflict.
  runImprove(sessionId, current.backup, baseline ?? current.baseline, t, { mode: current.mode, keepTrail: true })
}

/**
 * Marks a refine Revert stepped back to: its success bubble was shown when it was made, so the
 * status bar treats it as claimed and does not show it again.
 */
const RESTORED_BUBBLE_OWNER = Object.freeze({})

/**
 * Whether the session's last refine was an Iterate (or its Retry) that failed or was cancelled.
 * The composer still holds the refined version it started from, so that version keeps its
 * Revert | Retry | Iterate capsule rather than losing the trail.
 */
export function failedIterate(sessionId: string): boolean {
  const current = storeFor(sessionId)
  const top = current.trail.at(-1)
  return current.phase === 'error' && top !== undefined && current.backup === top.enhanced
}

/** Make the newest trail version the current refine again (its bubble already shown). */
function restoreVersion(sessionId: string): string | null {
  const current = storeFor(sessionId)
  const previous = current.trail.at(-1)
  if (previous === undefined) return null
  current.trail = current.trail.slice(0, -1)
  current.backup = previous.backup
  current.enhanced = previous.enhanced
  current.meta = previous.meta
  current.mode = previous.mode
  current.baseline = null
  current.phase = 'done'
  current.error = null
  current.controller = null
  current.doneBubbleOwner = RESTORED_BUBBLE_OWNER
  notify(sessionId)
  return previous.enhanced
}

/**
 * The failure bubble timed out: a failed Iterate falls back to the version it started from (still
 * in the composer, with its capsule); any other failure resets the session.
 */
export function expireFailure(sessionId: string): void {
  if (failedIterate(sessionId)) restoreVersion(sessionId)
  else clear(sessionId)
}

/**
 * Refine the refined prompt again, in the mode that made it, so iterating stays consistent (user
 * decision). The current version joins the trail Revert steps back through. After a failed Iterate
 * it tries that Iterate again.
 */
export function iterateRefine(sessionId: string, baseline: DraftBaseline, t: TFn): void {
  if (failedIterate(sessionId)) {
    retryRefine(sessionId, t, baseline)
    return
  }
  const current = storeFor(sessionId)
  if (current.phase !== 'done' || current.enhanced === '') return
  const made = current.meta?.mode
  // The mode the host reports it used; an older host's reply without one falls back to the mode asked for.
  const mode = isOneOf(made, MODE_VALUES) ? made : current.mode
  const version = { backup: current.backup, enhanced: current.enhanced, meta: current.meta, mode: current.mode }
  current.trail = [...current.trail, version]
  runImprove(sessionId, version.enhanced, baseline, t, { mode, keepTrail: true })
}

/**
 * The capsule's Revert: step back one version (user decision). After an Iterate that is the
 * refined prompt it built on, with its own Revert, Retry and Iterate; otherwise the original
 * draft, and the star returns. After a failed Iterate the composer already shows the version it
 * started from, so Revert steps back from that one.
 */
export function revertRefine(sessionId: string, actions: InputActionsFace | null): void {
  if (failedIterate(sessionId)) restoreVersion(sessionId)
  const current = storeFor(sessionId)
  if (current.trail.length > 0) {
    const text = restoreVersion(sessionId)
    if (actions !== null && text !== null) actions.setDraft(text)
    return
  }
  const backup = current.backup
  clear(sessionId)
  if (actions !== null) actions.setDraft(backup)
}

/**
 * Cancel the session's running refine, whatever it waits on: the open panel's run through
 * `/cancel`, otherwise the request in flight. Both end with the cancelled failure bubble.
 */
export function cancelRefine(sessionId: string, t: TFn): void {
  const current = storeFor(sessionId)
  if (current.ask !== null) void cancelAsk(sessionId, t)
  else if (current.controller !== null) current.controller.abort()
}

/** Every question's answer: its ticked idea texts (in list order) and own words; blank questions are left out. */
function answersOf(run: AskRun): AnswerBody[] {
  return run.questions.flatMap((question) => {
    const selected = question.ideas.filter((idea) => question.selected.has(idea.id)).map((idea) => idea.text)
    const custom = question.custom.trim()
    if (selected.length === 0 && custom === '') return []
    return [{ id: question.id, selected, ...(custom !== '' ? { custom } : {}) }]
  })
}

/** Tick or untick one idea of an open question. */
export function toggleIdea(sessionId: string, question: AskQuestion, ideaId: string): void {
  if (!question.selected.delete(ideaId)) question.selected.add(ideaId)
  notify(sessionId)
}

/** Record the user's own words for an open question. */
export function setOwnWords(sessionId: string, question: AskQuestion, text: string): void {
  question.custom = text
  notify(sessionId)
}

/** `/answer` with no answers: the host keeps the first rewrite. */
const NO_ANSWERS = (): AnswerBody[] => []

/** Close the panel and continue the refine with the chosen answers. */
function sendAnswers(sessionId: string, pick: (run: AskRun) => AnswerBody[], t: TFn): void {
  const state = storeFor(sessionId)
  const run = state.ask
  if (run === null) return
  const answers = pick(run)
  closeAsk(sessionId)
  // Aborting this request (the busy star) cancels the refine.
  const controller = new AbortController()
  state.controller = controller
  notify(sessionId)
  void send(sessionId, controller, ENDPOINT.answer, { runId: run.runId, answers }, t)
}

/** Submit the panel's answers. */
export function submitAsk(sessionId: string, t: TFn): void {
  sendAnswers(sessionId, answersOf, t)
}

/** Skip every question; the refine keeps its first rewrite. */
export function skipAsk(sessionId: string, t: TFn): void {
  sendAnswers(sessionId, NO_ANSWERS, t)
}

/**
 * Ask the host for more ideas for one open question and append them after the existing ones.
 * A failure, or a reply with nothing new, leaves a note under the question and keeps its ideas.
 *
 * @param sessionId - the session whose panel shows the question.
 * @param question - the question, as held by the open run.
 * @param t - localized copy lookup.
 */
export async function requestIdeas(sessionId: string, question: AskQuestion, t: TFn): Promise<void> {
  const run = storeFor(sessionId).ask
  if (run === null || question.pending || !run.questions.includes(question)) return
  question.pending = true
  question.notice = null
  notify(sessionId)
  let notice: AskNotice | null = null
  try {
    const data = await postJson(ENDPOINT.stardea, { runId: run.runId, questionId: question.id }, run.stardea.signal)
    if (data.ok === true && Array.isArray(data.ideas)) {
      // Ideas are keyed by id (list keys, ticks), so an id seen before is never added twice.
      const known = new Set(question.ideas.map((idea) => idea.id))
      const before = question.ideas.length
      for (const idea of parseIdeas(data.ideas)) {
        if (known.has(idea.id)) continue
        known.add(idea.id)
        question.ideas.push(idea)
      }
      // The host drops ideas that repeat earlier ones, so a click can come back empty.
      if (question.ideas.length === before) notice = { kind: 'info', text: t('stardeaNoMore') }
    } else {
      notice = { kind: 'error', text: failureText(data, t) }
    }
  } catch (error) {
    notice = { kind: 'error', text: transportFailureText(error, t) }
  }
  question.pending = false
  question.notice = notice
  notify(sessionId)
}
