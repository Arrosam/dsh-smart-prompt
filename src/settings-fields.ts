/**
 * The settings-page fields' closed value sets, defaults and bounds.
 *
 * Pure data with no host imports, so both halves read the same values: the host Config
 * schema and resolver (config.ts) and the browser settings section (client/settings.ts),
 * which validates before Save and must agree with what the schema accepts.
 *
 * @module dsh-smart-prompt/settings-fields
 */

/**
 * Settings-page mode choices, in display order. `detailed` is `standard` with a different
 * prompt template only, so every mode-keyed decision outside the template treats it as
 * `standard` (same length ceiling, same optional acceptance clause).
 */
export const MODE_VALUES = ['standard', 'detailed', 'light'] as const
/** Settings-page model-source choices, in display order. */
export const MODEL_SOURCE_VALUES = ['conversation', 'dedicated'] as const

export const CONVERSATION_EFFORT_VALUES = ['follow', 'low', 'medium', 'high', 'xhigh', 'max'] as const
export type ConversationEffort = typeof CONVERSATION_EFFORT_VALUES[number]
export const DEFAULT_CONVERSATION_EFFORT: ConversationEffort = 'follow'

/** Enhancement mode. */
export type Mode = typeof MODE_VALUES[number]
/** Which model refines the prompt. */
export type ModelSource = typeof MODEL_SOURCE_VALUES[number]

/** Mode used when none is saved. */
export const DEFAULT_MODE: Mode = 'standard'
/** Model source used when none is saved. */
export const DEFAULT_MODEL_SOURCE: ModelSource = 'conversation'

/** Fewest follow-up questions the cap may be set to. */
export const MIN_MAX_QUESTIONS = 1
/** Default cap on follow-up questions per refinement (user-chosen). */
export const DEFAULT_MAX_QUESTIONS = 5

/** Fewest lookup rounds; 0 turns session lookups off. */
export const MIN_LOOKUP_ROUNDS = 0
/** Default session lookup rounds per refinement (user-chosen); 0 disables lookups. */
export const DEFAULT_LOOKUP_ROUNDS = 3
/**
 * Upper bound on lookup rounds. Neither the host settings form nor the schema bounds a
 * number field, and every round is one more model call the user waits on with the
 * composer, so the setting is capped at a value with headroom over the default.
 */
export const MAX_LOOKUP_ROUNDS = 10

/** Fewest ideas one Stardea click may suggest. */
export const MIN_STARDEA_IDEAS = 1
/** Default ideas per Stardea click: the count Stardea shipped with (user-chosen). */
export const DEFAULT_STARDEA_IDEAS = 4
/** Most ideas per Stardea click (user-chosen): every idea lengthens the reply the user waits on. */
export const MAX_STARDEA_IDEAS = 8

/** Fewest lookup rounds per Stardea click; 0 means ideas without any search. */
export const MIN_STARDEA_ROUNDS = 0
/** Default lookup rounds per Stardea click (user-chosen): one round keeps a click quick. */
export const DEFAULT_STARDEA_ROUNDS = 1
/** Most lookup rounds per Stardea click (user-chosen); each round is one more model call per click. */
export const MAX_STARDEA_ROUNDS = 10

/** Whether Stardea may search the web when nothing is saved (user-chosen: off). */
export const DEFAULT_STARDEA_WEB_SEARCH = false

/**
 * Whether next-step suggestions run on their own after every agent reply when nothing is saved.
 * Off: the user makes it the default on the settings page (user decision), since it costs one
 * model call per agent reply.
 */
export const DEFAULT_AUTO_SUGGEST = false

/** The fixed chord from v1.4.1 becomes the initial binding. */
export const DEFAULT_REFINE_SHORTCUT = 'ShiftLeft+ShiftRight'

/** Empty disables the binding; letter or digit combos require Ctrl, Alt or Meta. */
export const REFINE_SHORTCUT_PATTERN = /^(?:|ShiftLeft\+ShiftRight|(?=(?:Ctrl|Alt|Meta)\+)(?:Ctrl\+)?(?:Alt\+)?(?:Meta\+)?(?:Shift\+)?[A-Z0-9])$/u

export function refineShortcutOf(value: unknown): string {
  return typeof value === 'string' && REFINE_SHORTCUT_PATTERN.test(value) ? value : DEFAULT_REFINE_SHORTCUT
}

/**
 * Whether a value is one of a closed set of choices.
 *
 * @param value - anything.
 * @param allowed - the choices.
 * @returns true when `value` is one of them.
 */
export function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return (allowed as readonly unknown[]).includes(value)
}
