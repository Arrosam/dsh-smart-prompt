window.__ModuleLoader__.load({
	id: "dsh-smart-prompt",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		//#region \0rolldown/runtime.js
		var __create = Object.create;
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __getProtoOf = Object.getPrototypeOf;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __copyProps = (to, from, except, desc) => {
			if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
				key = keys[i];
				if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
					get: ((k) => from[k]).bind(null, key),
					enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
				});
			}
			return to;
		};
		var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
			value: mod,
			enumerable: true
		}) : target, mod));
		//#endregion
		let react = require("react");
		react = __toESM(react, 1);
		//#region src/command.ts
		/** `/name` — letters, digits, underscore, hyphen; the shape the composer claims. */
		const COMMAND_RE = /^(\s*)\/([A-Za-z0-9_][A-Za-z0-9_-]*)([ \t]*)([\s\S]*)$/;
		/** Only slashes: a command still being typed, or stray slashes after one. */
		const BARE_SLASHES_RE = /^\/+$/;
		/**
		* Split a draft into its command prefix and its body.
		*
		* A bare `/`, a command with no body, and a non-command draft all resolve to a body
		* of `''` or the whole text respectively, so callers can treat `body === ''` as
		* "nothing to enhance" without re-deriving the rule.
		*
		* @param draft - the raw composer text.
		* @returns the prefix, the command token, and the body.
		*/
		function splitCommand(draft) {
			const text = typeof draft === "string" ? draft : "";
			const match = COMMAND_RE.exec(text);
			if (match === null) {
				const bare = text.trim();
				if (BARE_SLASHES_RE.test(bare)) return {
					prefix: bare,
					command: bare,
					body: ""
				};
				return {
					prefix: "",
					command: "",
					body: bare
				};
			}
			const lead = match[1] ?? "";
			const name = match[2] ?? "";
			const gap = match[3] ?? "";
			const rest = match[4] ?? "";
			const restLead = /^\s*/.exec(rest)?.[0] ?? "";
			const body = rest.trim();
			if (body === "" || BARE_SLASHES_RE.test(body)) return {
				prefix: lead + "/" + name,
				command: "/" + name,
				body: ""
			};
			const separator = gap + restLead === "" ? " " : gap + restLead;
			return {
				prefix: lead + "/" + name + separator,
				command: "/" + name,
				body
			};
		}
		//#endregion
		//#region src/settings-fields.ts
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
		const MODE_VALUES = [
			"standard",
			"detailed",
			"light"
		];
		/** Settings-page model-source choices, in display order. */
		const MODEL_SOURCE_VALUES = ["conversation", "dedicated"];
		const CONVERSATION_EFFORT_VALUES = [
			"follow",
			"low",
			"medium",
			"high",
			"xhigh",
			"max"
		];
		const DEFAULT_CONVERSATION_EFFORT = "follow";
		/** Mode used when none is saved. */
		const DEFAULT_MODE = "standard";
		/** Model source used when none is saved. */
		const DEFAULT_MODEL_SOURCE = "conversation";
		/** The fixed chord from v1.4.1 becomes the initial binding. */
		const DEFAULT_REFINE_SHORTCUT = "ShiftLeft+ShiftRight";
		/** Empty disables the binding; letter or digit combos require Ctrl, Alt or Meta. */
		const REFINE_SHORTCUT_PATTERN = /^(?:|ShiftLeft\+ShiftRight|(?=(?:Ctrl|Alt|Meta)\+)(?:Ctrl\+)?(?:Alt\+)?(?:Meta\+)?(?:Shift\+)?[A-Z0-9])$/u;
		function refineShortcutOf(value) {
			return typeof value === "string" && REFINE_SHORTCUT_PATTERN.test(value) ? value : DEFAULT_REFINE_SHORTCUT;
		}
		/**
		* Whether a value is one of a closed set of choices.
		*
		* @param value - anything.
		* @param allowed - the choices.
		* @returns true when `value` is one of them.
		*/
		function isOneOf(value, allowed) {
			return allowed.includes(value);
		}
		//#endregion
		//#region src/values.ts
		/**
		* Coercions for values that arrive untyped from the host (loader config, request bodies,
		* service payloads). One implementation each, so every boundary treats malformed input
		* the same way.
		*
		* @module dsh-smart-prompt/values
		*/
		/**
		* View any value as a plain field bag.
		*
		* @param value - anything.
		* @returns the value itself when it is a non-null object, else an empty object.
		*/
		function asRecord(value) {
			return value !== null && typeof value === "object" ? value : {};
		}
		//#endregion
		//#region src/client/shortcut.ts
		/**
		* The focused composer's star shortcut. Its default is the left + right Shift chord, which
		* observes Shift events without consuming them. A recorded combination replaces that chord.
		*
		* The editor carries `data-composer-input` and
		* the star is mounted inside that editor's `data-composer-card`; comparing the two cards keeps
		* a resident or hidden composer from refining another session's draft.
		*
		* @module dsh-smart-prompt/client/shortcut
		*/
		/** `KeyboardEvent.code` of the two physical Shift keys. */
		const LEFT_SHIFT = "ShiftLeft";
		const RIGHT_SHIFT = "ShiftRight";
		/** The host's composer markers (InputBar); see {@link isComposerEvent}. */
		const COMPOSER_INPUT = "[data-composer-input=\"true\"]";
		const COMPOSER_CARD = "[data-composer-card]";
		/** Fallback for hosts that do not mark the editor but still expose a contenteditable. */
		const CONTENT_EDITABLE = "[contenteditable=\"true\"]";
		/** A keydown target as a DOM element, without requiring the same realm's `Element` class. */
		function asElement(value) {
			const element = value;
			return element !== null && typeof element === "object" && typeof element.closest === "function" ? element : null;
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
		function isComposerEvent(target, star) {
			const element = asElement(target);
			if (element === null) return false;
			if (star !== null && typeof star.contains === "function" && star.contains(element)) return true;
			const editor = element.closest(COMPOSER_INPUT) ?? element.closest(CONTENT_EDITABLE);
			if (editor === null) return false;
			if (star === null || typeof star.closest !== "function") return true;
			const card = star.closest(COMPOSER_CARD);
			return card === null || card.contains(editor);
		}
		/** Leave composition and platform text-entry gestures alone, including AltGr. */
		function isShortcutComposition(event) {
			return event.isComposing || event.keyCode === 229 || event.key === "Process" || event.key === "Dead" || event.getModifierState?.("AltGraph") === true;
		}
		/** The same recorded string is used for settings and key matching. */
		function refineShortcutFromKey(event) {
			if (isShortcutComposition(event) || !(event.ctrlKey || event.altKey || event.metaKey)) return void 0;
			const key = /^(?:Key([A-Z])|Digit([0-9]))$/u.exec(event.code);
			if (key === null) return void 0;
			return [
				event.ctrlKey && "Ctrl",
				event.altKey && "Alt",
				event.metaKey && "Meta",
				event.shiftKey && "Shift",
				key[1] ?? key[2]
			].filter(Boolean).join("+");
		}
		/** Install at most one binding for an enabled star. */
		function useRefineShortcut(run, shortcut, enabled, star) {
			const latest = react.default.useRef(run);
			react.default.useEffect(() => {
				latest.current = run;
			}, [run]);
			react.default.useEffect(() => {
				if (!enabled || shortcut === "" || typeof window === "undefined" || typeof window.addEventListener !== "function") return void 0;
				if (shortcut === "ShiftLeft+ShiftRight") return listenForBothShifts(star, () => latest.current());
				const onKeyDown = (event) => {
					const root = star.current;
					if (event.defaultPrevented || root === null || root.isConnected === false || refineShortcutFromKey(event) !== shortcut) return;
					const target = asElement(event.target);
					if (target === null || target.closest("[inert]") !== null) return;
					const card = root.closest(COMPOSER_CARD);
					const editor = target.closest(COMPOSER_INPUT);
					if (!root.contains(target) && (card === null || editor?.closest(COMPOSER_CARD) !== card)) return;
					event.preventDefault();
					if (!event.repeat) latest.current();
				};
				window.addEventListener("keydown", onKeyDown);
				return () => {
					window.removeEventListener("keydown", onKeyDown);
				};
			}, [
				shortcut,
				enabled,
				star
			]);
		}
		/**
		* Run the star's action when the left and right Shift keys are pressed together in the composer.
		*
		* The two keydowns may arrive in either order. The chord fires once per press: holding either
		* Shift does not repeat it, and both must be released before the next chord. A non-Shift key
		* pressed between the two Shifts, or Ctrl/Alt/Meta held with them, cancels the chord. Losing
		* the window or moving focus out of the composer clears the held keys, so a missing keyup can
		* not make a later single Shift look like half of a chord.
		*
		* @param star - ref to the star's root element, used to identify its composer card.
		* @param run - the star's own action.
		*/
		function listenForBothShifts(star, run) {
			let left = false;
			let right = false;
			/** The current chord already ran; released only when both Shifts are up. */
			let fired = false;
			/** A non-Shift key was pressed while a Shift was down, so this is not the two-key chord. */
			let dirty = false;
			const reset = () => {
				left = false;
				right = false;
				fired = false;
				dirty = false;
			};
			const onKeyDown = (event) => {
				if (event.isComposing) return;
				if (!isComposerEvent(event.target, star.current)) {
					reset();
					return;
				}
				if (event.code === LEFT_SHIFT || event.code === RIGHT_SHIFT) {
					if (event.ctrlKey || event.altKey || event.metaKey) {
						dirty = true;
						return;
					}
					if (event.code === LEFT_SHIFT) left = true;
					else right = true;
					if (left && right && !fired && !dirty) {
						fired = true;
						run();
					}
					return;
				}
				if (left || right) dirty = true;
			};
			const onKeyUp = (event) => {
				if (event.code === LEFT_SHIFT) left = false;
				else if (event.code === RIGHT_SHIFT) right = false;
				else return;
				if (!left && !right) {
					fired = false;
					dirty = false;
				}
			};
			const onFocusIn = (event) => {
				if (!isComposerEvent(event.target, star.current)) reset();
			};
			const onFocusOut = (event) => {
				if (isComposerEvent(event.target, star.current) && !isComposerEvent(event.relatedTarget, star.current)) reset();
			};
			window.addEventListener("keydown", onKeyDown, true);
			window.addEventListener("keyup", onKeyUp, true);
			window.addEventListener("focusin", onFocusIn, true);
			window.addEventListener("focusout", onFocusOut, true);
			window.addEventListener("blur", reset);
			return () => {
				window.removeEventListener("keydown", onKeyDown, true);
				window.removeEventListener("keyup", onKeyUp, true);
				window.removeEventListener("focusin", onFocusIn, true);
				window.removeEventListener("focusout", onFocusOut, true);
				window.removeEventListener("blur", reset);
			};
		}
		//#endregion
		//#region src/client/settings.ts
		/**
		* The plugin's settings section on the DSH 0.2+ Plugins page (`plugins.bundle.config`).
		*
		* Fields are the host Config's `.volatile()` keys, edited through the host's shared
		* `configForms` entry form and saved together with the host `SettingsForm` (staged:
		* only Save writes). Holding and sliding the composer star also picks the improvement mode
		* (mode.ts): it writes the same field at once through the same entry form, so the two stay in sync.
		*
		* Host primitives are reached through the runtime `require` the module loader gives the
		* bundle, and described structurally here, so a primitives version skew degrades to "no
		* settings section" instead of breaking the composer button.
		*
		* @module dsh-smart-prompt/client/settings
		*/
		/** Profile entry id of the host half (cordis.patch.yml) — the configForms key. */
		const ENTRY_ID = "dsh-smart-prompt";
		/** Package name — the `plugins.bundle.config` key. */
		const PACKAGE_NAME = "dsh-smart-prompt";
		/** Field names, as declared in the host Config. */
		const FIELD = {
			mode: "defaultMode",
			source: "modelSource",
			provider: "provider",
			model: "model",
			effort: "dedicatedReasoningEffort",
			conversationEffort: "conversationReasoningEffort",
			maxQuestions: "maxQuestions",
			lookupRounds: "sessionLookupRounds",
			stardeaIdeas: "stardeaIdeas",
			stardeaRounds: "stardeaRounds",
			stardeaWeb: "stardeaWebSearch",
			autoSuggest: "autoSuggest",
			refineShortcut: "refineShortcut",
			/** The first-use window was shown or dismissed (see onboarding.ts); no settings-page row. */
			onboardingSeen: "onboardingSeen"
		};
		/** The whole-number fields, bounded by the same constants as the host Config schema. */
		const NUMBER_FIELDS = {
			maxQuestions: {
				field: FIELD.maxQuestions,
				min: 1,
				max: Infinity,
				fallback: 5,
				label: "settingsMaxQuestions",
				hint: "settingsMaxQuestionsHint"
			},
			lookupRounds: {
				field: FIELD.lookupRounds,
				min: 0,
				max: 10,
				fallback: 3,
				label: "settingsLookupRounds",
				hint: "settingsLookupRoundsHint"
			},
			stardeaIdeas: {
				field: FIELD.stardeaIdeas,
				min: 1,
				max: 8,
				fallback: 4,
				label: "settingsStardeaIdeas",
				hint: "settingsStardeaIdeasHint"
			},
			stardeaRounds: {
				field: FIELD.stardeaRounds,
				min: 0,
				max: 10,
				fallback: 1,
				label: "settingsStardeaRounds",
				hint: "settingsStardeaRoundsHint"
			}
		};
		/** The number fields in display order. */
		const NUMBER_KEYS = Object.keys(NUMBER_FIELDS);
		/**
		* Label and description (hint) of each mode; the settings page shows both, the first-use window
		* the descriptions. The settings page's display order comes from MODE_VALUES.
		*/
		const MODE_COPY = {
			standard: {
				label: "modeStandard",
				hint: "modeStandardHint"
			},
			detailed: {
				label: "modeDetailed",
				hint: "modeDetailedHint"
			},
			light: {
				label: "modeLight",
				hint: "modeLightHint"
			}
		};
		/**
		* Draft text of an on/off field. The host form model stages every field as text and ships
		* only text and number specs, so a switch stages one of these and {@link settingsFlagField}
		* turns it into the boolean the host Config schema declares.
		*/
		const FLAG_TEXT = Object.freeze({
			on: "true",
			off: "false"
		});
		/**
		* Conversion spec of an on/off field, in the shape of the host's `settingsTextField`.
		*
		* @param field - field name in the host Config.
		* @returns the spec: an empty draft clears the field (the schema default applies again),
		*   'true'/'false' set it, anything else is invalid and blocks the save.
		*/
		function settingsFlagField(field) {
			return {
				field,
				format: (value) => value === true ? FLAG_TEXT.on : value === false ? FLAG_TEXT.off : "",
				parse: (text) => text === "" ? { kind: "clear" } : text === FLAG_TEXT.on ? {
					kind: "set",
					value: true
				} : text === FLAG_TEXT.off ? {
					kind: "set",
					value: false
				} : void 0
			};
		}
		/** A staged on/off draft as a boolean; empty (nothing saved) reads as the default. */
		function flagOf(text, fallback) {
			return text === FLAG_TEXT.on ? true : text === FLAG_TEXT.off ? false : fallback;
		}
		/** Separator inside the `<select>` value; provider/model ids never contain it. */
		const ROUTE_SEP = "\0";
		/** Session projections may also carry adapter-specific ids. */
		function effortLabel(value, t) {
			if (value === void 0) return t("settingsEffortDefault");
			return isOneOf(value, CONVERSATION_EFFORT_VALUES) ? t("effort_" + value) : value;
		}
		/** Mode, source and conversation effort fields store a closed set; anything else reads as the default. */
		function pick(text, allowed, fallback) {
			return isOneOf(text, allowed) ? text : fallback;
		}
		/**
		* Build the section's state store and actions over one configForms entry.
		*
		* @param primitives - host settings primitives.
		* @param scope - `configForms.get(ENTRY_ID)`.
		* @param loadCatalog - reads the host model catalog.
		* @returns the store, the actions the component injects, and a disposer.
		*/
		function settingsSection(primitives, scope, loadCatalog) {
			const form = new primitives.SettingsFormModel(scope, [
				primitives.settingsTextField(FIELD.mode),
				primitives.settingsTextField(FIELD.source),
				primitives.settingsTextField(FIELD.provider),
				primitives.settingsTextField(FIELD.model),
				primitives.settingsTextField(FIELD.effort),
				primitives.settingsTextField(FIELD.conversationEffort),
				...NUMBER_KEYS.map((key) => primitives.settingsNumberField(NUMBER_FIELDS[key].field)),
				settingsFlagField(FIELD.stardeaWeb),
				settingsFlagField(FIELD.autoSuggest),
				{
					field: FIELD.refineShortcut,
					format: refineShortcutOf,
					parse: (text) => REFINE_SHORTCUT_PATTERN.test(text) ? {
						kind: "set",
						value: text
					} : void 0
				}
			]);
			let catalog = {
				status: "idle",
				groups: []
			};
			const catalogListeners = /* @__PURE__ */ new Set();
			const formStore = form.bind(() => {
				const source = pick(form.field(FIELD.source).text, MODEL_SOURCE_VALUES, DEFAULT_MODEL_SOURCE);
				const provider = form.field(FIELD.provider).text;
				const model = form.field(FIELD.model).text;
				const numbers = Object.fromEntries(NUMBER_KEYS.map((key) => [key, form.field(NUMBER_FIELDS[key].field).text]));
				const shell = form.shell();
				return {
					...shell,
					invalid: shell.invalid || source === "dedicated" && (provider === "" || model === "") || NUMBER_KEYS.some((key) => !validNumber(numbers[key], NUMBER_FIELDS[key])),
					mode: pick(form.field(FIELD.mode).text, MODE_VALUES, DEFAULT_MODE),
					source,
					provider,
					model,
					effort: form.field(FIELD.effort).text,
					conversationEffort: pick(form.field(FIELD.conversationEffort).text, CONVERSATION_EFFORT_VALUES, DEFAULT_CONVERSATION_EFFORT),
					...numbers,
					stardeaWebSearch: flagOf(form.field(FIELD.stardeaWeb).text, false),
					autoSuggest: flagOf(form.field(FIELD.autoSuggest).text, false),
					refineShortcut: refineShortcutOf(form.field(FIELD.refineShortcut).text)
				};
			});
			let cachedForm;
			let cachedOut;
			const stable = {
				getSnapshot: () => {
					const current = formStore.getSnapshot();
					if (cachedOut === void 0 || cachedForm !== current || cachedOut.catalog !== catalog) {
						cachedForm = current;
						cachedOut = {
							...current,
							catalog
						};
					}
					return cachedOut;
				},
				subscribe: (listener) => {
					catalogListeners.add(listener);
					const off = formStore.subscribe(listener);
					return () => {
						catalogListeners.delete(listener);
						off();
					};
				}
			};
			const setCatalog = (next) => {
				catalog = next;
				for (const listener of catalogListeners) listener();
			};
			let disposed = false;
			const refreshCatalog = () => {
				if (disposed || catalog.status === "loading") return;
				setCatalog({
					status: "loading",
					groups: catalog.groups
				});
				loadCatalog().then((groups) => {
					if (!disposed) setCatalog(groups === void 0 ? {
						status: "error",
						groups: []
					} : {
						status: "ready",
						groups
					});
				}, () => {
					if (!disposed) setCatalog({
						status: "error",
						groups: []
					});
				});
			};
			const base = form.actions();
			const actions = {
				save: base.save,
				discard: base.discard,
				setMode: (mode) => {
					base.edit(FIELD.mode, mode);
				},
				setSource: (source) => {
					base.edit(FIELD.source, source);
					if (source === "dedicated") refreshCatalog();
				},
				setRoute: (provider, model, effort) => {
					base.edit(FIELD.provider, provider);
					base.edit(FIELD.model, model);
					base.edit(FIELD.effort, effort);
				},
				setEffort: (effort) => {
					base.edit(FIELD.effort, effort);
				},
				setConversationEffort: (effort) => {
					if (isOneOf(effort, CONVERSATION_EFFORT_VALUES)) base.edit(FIELD.conversationEffort, effort);
				},
				setMaxQuestions: (text) => {
					base.edit(FIELD.maxQuestions, text);
				},
				setLookupRounds: (text) => {
					base.edit(FIELD.lookupRounds, text);
				},
				setStardeaIdeas: (text) => {
					base.edit(FIELD.stardeaIdeas, text);
				},
				setStardeaRounds: (text) => {
					base.edit(FIELD.stardeaRounds, text);
				},
				setStardeaWebSearch: (on) => {
					base.edit(FIELD.stardeaWeb, on ? FLAG_TEXT.on : FLAG_TEXT.off);
				},
				setAutoSuggest: (on) => {
					base.edit(FIELD.autoSuggest, on ? FLAG_TEXT.on : FLAG_TEXT.off);
				},
				setRefineShortcut: (shortcut) => {
					base.edit(FIELD.refineShortcut, refineShortcutOf(shortcut));
				},
				refreshCatalog
			};
			if (stable.getSnapshot().source === "dedicated") refreshCatalog();
			return {
				store: stable,
				actions,
				dispose: () => {
					disposed = true;
					form.dispose();
				}
			};
		}
		/** Empty (the default) or a whole number within the field's bounds. */
		function validNumber(text, spec) {
			if (text === "") return true;
			const value = Number(text);
			return Number.isInteger(value) && value >= spec.min && value <= spec.max;
		}
		/** Record on the focused button. A selection is staged through the same Save/Discard form. */
		function ShortcutRecorder({ value, edit, disabled, t }) {
			const [status, setStatus] = react.default.useState("idle");
			const recordButton = react.default.useRef(null);
			const recording = status !== "idle" && !disabled;
			const isDefault = value === DEFAULT_REFINE_SHORTCUT;
			const recordLabel = t(recording ? "settingsShortcutCancel" : "settingsShortcutRecord");
			const stop = () => setStatus("idle");
			const changeAndFocus = (next) => {
				edit(next);
				stop();
				recordButton.current?.focus();
			};
			const onKeyDown = (event) => {
				if (!recording || isShortcutComposition(event.nativeEvent) || event.key === "Tab") return;
				event.preventDefault();
				event.stopPropagation();
				if (event.repeat) return;
				if (event.key === "Escape") {
					stop();
					return;
				}
				if ([
					"Control",
					"Alt",
					"Meta",
					"Shift"
				].includes(event.key)) return;
				const next = refineShortcutFromKey(event.nativeEvent);
				if (next === void 0) {
					setStatus("invalid");
					return;
				}
				edit(next);
				stop();
			};
			return react.default.createElement("div", { className: "dip-set-shortcut" }, react.default.createElement("div", { className: "dip-set-shortcut-controls" }, react.default.createElement("span", null, isDefault ? t("settingsShortcutBothShift") : value || t("settingsShortcutUnset")), react.default.createElement("button", {
				ref: recordButton,
				type: "button",
				className: "dip-set-shortcut-button",
				disabled,
				"aria-label": t("settingsShortcut") + " · " + recordLabel,
				onClick: () => setStatus(recording ? "idle" : "recording"),
				onKeyDown,
				onBlur: stop
			}, recordLabel), value !== "" ? react.default.createElement("button", {
				type: "button",
				className: "dip-set-shortcut-button",
				disabled,
				onClick: () => changeAndFocus("")
			}, t("settingsShortcutClear")) : null, !isDefault ? react.default.createElement("button", {
				type: "button",
				className: "dip-set-shortcut-button",
				disabled,
				onClick: () => changeAndFocus(DEFAULT_REFINE_SHORTCUT)
			}, t("settingsShortcutRestore")) : null), react.default.createElement("div", {
				className: "dip-set-hint",
				role: "status"
			}, recording ? t(status === "invalid" ? "settingsShortcutInvalid" : "settingsShortcutWaiting") : null));
		}
		/**
		* Render the settings section.
		*
		* @param primitives - host settings primitives.
		* @returns the slot component.
		*/
		function SettingsSection(primitives) {
			const { SettingsForm, SegmentedControl, Switch } = primitives;
			return function SmartPromptSettings(props) {
				const { t } = props;
				const state = props.useSmartPromptSettings((s) => s);
				const baseId = react.default.useId();
				if (props.view === "summary") return null;
				const disabled = !state.writable || state.saving;
				const models = state.catalog.groups.flatMap((group) => group.models.map((model) => ({
					group,
					model
				})));
				const current = models.find((m) => m.group.id === state.provider && m.model.id === state.model);
				const efforts = current?.model.reasoning?.efforts ?? [];
				const routeValue = state.provider !== "" && state.model !== "" ? state.provider + ROUTE_SEP + state.model : "";
				const row = (label, hint, control, tip) => react.default.createElement("div", { className: "dip-set-row" }, react.default.createElement("div", { className: "dip-set-text" }, react.default.createElement("div", { className: "dip-set-label" }, label), react.default.createElement("div", { className: "dip-set-hint" }, hint), tip !== void 0 ? react.default.createElement("div", { className: "dip-set-hint dip-set-tip" }, tip) : null), react.default.createElement("div", { className: "dip-set-control" }, control));
				const numberRow = (key, onEdit) => {
					const spec = NUMBER_FIELDS[key];
					const value = state[key];
					return row(t(spec.label), t(spec.hint), react.default.createElement("input", {
						className: "dip-set-number",
						type: "number",
						min: spec.min,
						max: Number.isFinite(spec.max) ? spec.max : void 0,
						step: 1,
						inputMode: "numeric",
						"aria-label": t(spec.label),
						placeholder: String(spec.fallback),
						value,
						disabled,
						"aria-invalid": !validNumber(value, spec),
						onChange: (event) => {
							onEdit(event.target.value);
						}
					}));
				};
				return react.default.createElement(SettingsForm, {
					labels: {
						unavailable: t("settingsUnavailable"),
						readOnly: t("settingsReadOnly"),
						saveFailed: t("settingsSaveFailed"),
						save: t("settingsSave"),
						saving: t("settingsSaving")
					},
					state,
					onSave: props.save,
					onDiscard: props.discard
				}, row(t("settingsMode"), t(MODE_COPY[state.mode].hint), react.default.createElement(SegmentedControl, {
					id: baseId + "-mode",
					value: state.mode,
					label: t("settingsMode"),
					disabled,
					options: MODE_VALUES.map((value) => ({
						value,
						label: t(MODE_COPY[value].label)
					})),
					onChange: (next) => {
						props.setMode(next);
					}
				}), t("settingsModeDragHint")), row(t("settingsModel"), state.source === "dedicated" ? t("settingsModelDedicatedHint") : t("settingsModelConversationHint"), react.default.createElement(SegmentedControl, {
					id: baseId + "-source",
					value: state.source,
					label: t("settingsModel"),
					disabled,
					options: [{
						value: "conversation",
						label: t("settingsModelConversation")
					}, {
						value: "dedicated",
						label: t("settingsModelDedicated")
					}],
					onChange: (next) => {
						props.setSource(next);
					}
				})), state.source === "dedicated" ? react.default.createElement("div", { className: "dip-set-dedicated" }, state.catalog.status === "error" ? react.default.createElement("p", {
					className: "dip-set-error",
					role: "alert"
				}, t("settingsCatalogError"), " ", react.default.createElement("button", {
					type: "button",
					className: "dip-set-link",
					onClick: props.refreshCatalog
				}, t("settingsRetry"))) : null, react.default.createElement("label", { className: "dip-set-field" }, react.default.createElement("span", { className: "dip-set-label" }, t("settingsPickModel")), react.default.createElement("select", {
					className: "dip-set-select",
					value: routeValue,
					disabled: disabled || state.catalog.status === "loading",
					onChange: (event) => {
						const [provider = "", model = ""] = event.target.value.split(ROUTE_SEP);
						const picked = models.find((m) => m.group.id === provider && m.model.id === model);
						props.setRoute(provider, model, picked?.model.reasoning?.defaultEffort ?? "");
					}
				}, react.default.createElement("option", {
					value: "",
					disabled: true
				}, state.catalog.status === "loading" ? t("settingsLoadingModels") : t("settingsChooseModel")), routeValue !== "" && current === void 0 ? react.default.createElement("option", { value: routeValue }, state.provider + "/" + state.model + " · " + t("settingsUnavailableModel")) : null, ...state.catalog.groups.map((group) => react.default.createElement("optgroup", {
					key: group.id,
					label: group.name
				}, ...group.models.map((model) => react.default.createElement("option", {
					key: model.id,
					value: group.id + ROUTE_SEP + model.id
				}, model.name)))))), efforts.length > 0 ? react.default.createElement("label", { className: "dip-set-field" }, react.default.createElement("span", { className: "dip-set-label" }, t("settingsEffort")), react.default.createElement("select", {
					className: "dip-set-select",
					value: state.effort,
					disabled,
					onChange: (event) => {
						props.setEffort(event.target.value);
					}
				}, react.default.createElement("option", { value: "" }, t("settingsEffortDefault")), ...efforts.map((effort) => react.default.createElement("option", {
					key: effort.id,
					value: effort.id
				}, effort.name)))) : null, state.provider === "" || state.model === "" ? react.default.createElement("p", { className: "dip-set-error" }, t("settingsPickModelRequired")) : null) : row(t("settingsConversationEffort"), t("settingsConversationEffortHint"), react.default.createElement("select", {
					className: "dip-set-select",
					"aria-label": t("settingsConversationEffort"),
					value: state.conversationEffort,
					disabled,
					onChange: (event) => {
						props.setConversationEffort(event.target.value);
					}
				}, CONVERSATION_EFFORT_VALUES.map((value) => react.default.createElement("option", {
					key: value,
					value
				}, effortLabel(value, t))))), numberRow("maxQuestions", props.setMaxQuestions), numberRow("lookupRounds", props.setLookupRounds), numberRow("stardeaIdeas", props.setStardeaIdeas), numberRow("stardeaRounds", props.setStardeaRounds), row(t("settingsStardeaWeb"), t("settingsStardeaWebHint"), react.default.createElement(Switch, {
					checked: state.stardeaWebSearch,
					label: t("settingsStardeaWeb"),
					disabled,
					onChange: (next) => {
						props.setStardeaWebSearch(next);
					}
				})), row(t("settingsAutoSuggest"), t("settingsAutoSuggestHint"), react.default.createElement(Switch, {
					checked: state.autoSuggest,
					label: t("settingsAutoSuggest"),
					disabled,
					onChange: (next) => {
						props.setAutoSuggest(next);
					}
				})), row(t("settingsShortcut"), t("settingsShortcutHint"), react.default.createElement(ShortcutRecorder, {
					value: state.refineShortcut,
					edit: props.setRefineShortcut,
					disabled,
					t
				})));
			};
		}
		//#endregion
		//#region src/client/mode.ts
		/**
		* The composer star's mode switch: the active improvement mode, and the press-and-slide on the
		* star that picks it.
		*
		* The mode has one store: the host Config field `defaultMode` of this plugin's entry, the field
		* the settings page edits. The star reads and writes it through the shared `configForms` entry
		* form the settings section is built over, so a slide and a settings-page Save change the same
		* document, and each side sees the other's change through that form's snapshot. The one extra
		* value kept here is the mode a slide has just written and the host has not confirmed yet: the
		* star shows it at once, and the next slide starts from it. It goes when that write settles.
		*
		* @module dsh-smart-prompt/client/mode
		*/
		/**
		* The modes as the star lays them out, left to right (user decision). Not MODE_VALUES, which is
		* the settings page's display order with the default first.
		*/
		const MODE_ORDER = Object.freeze([
			"detailed",
			"standard",
			"light"
		]);
		/**
		* The press-and-slide on the star, and the mode bar it opens. The bar's geometry is shared with
		* styles.ts, so where the bar is placed and how far a slide moves the selection match what is drawn.
		*/
		const SLIDE = Object.freeze({
			/** How long a still press on the star takes to open the mode bar, in ms (user decision). */
			holdMs: 300,
			/**
			* Sideways travel, in CSS pixels, that opens the bar without waiting for the hold: well above
			* the jitter of an ordinary click, so a click never opens it.
			*/
			startPx: 16,
			/**
			* Width of one mode's segment on the bar, in CSS pixels, and so the slide that moves the
			* selection by one mode: room for the longest mode name, and a comfortable slide per mode.
			*/
			segmentPx: 88,
			/** Height of the bar, in CSS pixels. */
			heightPx: 40,
			/** The bar's frame around its segments (its border included), in CSS pixels. */
			insetPx: 4,
			/** The bar's border width, in CSS pixels; part of {@link SLIDE}.insetPx. */
			borderPx: 1,
			/** Least gap between the bar and the left or right edge of the window, in CSS pixels. */
			edgePx: 8,
			/** Gap between the bar's bottom edge and the star's top edge, in CSS pixels. */
			gapPx: 8
		});
		/** The bar's full width, in CSS pixels: the segments and the padding on both sides. */
		const SLIDE_BAR_WIDTH_PX = MODE_ORDER.length * SLIDE.segmentPx + 2 * SLIDE.insetPx;
		/** `PointerEvent.button` of the main button (left mouse button, touch or pen contact). */
		const MAIN_BUTTON = 0;
		/** `KeyboardEvent.key` that closes the open bar without changing the mode. */
		const CANCEL_KEY = "Escape";
		/**
		* Window events that end an open slide wherever the pointer is. The capsule's own handlers miss a
		* release outside it once its pointer capture is gone (a release outside the window, focus moving
		* to the composer when the user types), and the bar then stayed open with nothing to close it.
		*/
		const WINDOW_EVENT = Object.freeze({
			up: "pointerup",
			cancel: "pointercancel",
			blur: "blur"
		});
		/** `ConfigFormSnapshot.status` of an entry form that holds an accepted value. */
		const FORM_READY = "ready";
		/**
		* Whether a press has travelled far enough sideways to be a slide rather than a click.
		*
		* @param dx - horizontal travel since the press, in CSS pixels (negative = left).
		* @param dy - vertical travel since the press, in CSS pixels.
		* @returns true from {@link SLIDE}.startPx across, when that is more than the travel up or down.
		*/
		function isSlide(dx, dy) {
			const across = Math.abs(dx);
			return across >= SLIDE.startPx && across > Math.abs(dy);
		}
		/**
		* The mode a slide selects. The bar opens with the starting mode's segment under the press, so
		* the selection moves one mode for each segment of travel, from half a segment on, the same
		* distance either way (`Math.round` would round -0.5 and 0.5 differently).
		*
		* @param start - the mode the star showed when the press began.
		* @param dx - horizontal travel since the press, in CSS pixels (negative = left).
		* @returns the selected mode; travel past either end selects that end (no wrap-around).
		*/
		function slideMode(start, dx) {
			const steps = Math.sign(dx) * Math.floor(Math.abs(dx) / SLIDE.segmentPx + .5);
			const index = Math.min(Math.max(MODE_ORDER.indexOf(start) + steps, 0), MODE_ORDER.length - 1);
			return MODE_ORDER[index] ?? start;
		}
		function isModeForm(value) {
			const form = value;
			return typeof form?.getSnapshot === "function" && typeof form.subscribe === "function" && typeof form.set === "function";
		}
		/** Without the host form the star shows the default mode and cannot switch. */
		const NO_FORM = Object.freeze({
			mode: DEFAULT_MODE,
			switchable: false,
			autoSuggest: false,
			refineShortcut: DEFAULT_REFINE_SHORTCUT,
			onboardingSeen: false
		});
		let form = null;
		/** The mode the latest slide wrote, until that write settles; `token` tells that write apart. */
		let pending = null;
		let state = NO_FORM;
		const listeners$2 = /* @__PURE__ */ new Set();
		/** Recompute {@link state} from the form and the pending write; notify only when it changed. */
		function refresh() {
			let next = NO_FORM;
			if (form !== null) {
				const snapshot = form.getSnapshot();
				const value = asRecord(snapshot.value);
				const saved = value[FIELD.mode];
				const auto = value[FIELD.autoSuggest];
				next = {
					mode: pending !== null ? pending.mode : isOneOf(saved, MODE_VALUES) ? saved : DEFAULT_MODE,
					switchable: snapshot.status === FORM_READY && snapshot.writable === true,
					autoSuggest: typeof auto === "boolean" ? auto : false,
					refineShortcut: refineShortcutOf(value[FIELD.refineShortcut]),
					onboardingSeen: value[FIELD.onboardingSeen] === true
				};
			}
			if (next.mode === state.mode && next.switchable === state.switchable && next.autoSuggest === state.autoSuggest && next.refineShortcut === state.refineShortcut && next.onboardingSeen === state.onboardingSeen) return;
			state = next;
			for (const listener of listeners$2) try {
				listener();
			} catch {}
		}
		/**
		* Hand the switch this plugin's host entry form.
		*
		* @param candidate - `configForms.get(ENTRY_ID)`; anything without the form's methods is ignored.
		* @returns undoes it: the star falls back to the default mode and stops switching.
		*/
		function provideModeForm(candidate) {
			if (!isModeForm(candidate)) return () => {};
			const own = candidate;
			form = own;
			pending = null;
			const off = own.subscribe(refresh);
			refresh();
			return () => {
				off();
				if (form !== own) return;
				form = null;
				pending = null;
				refresh();
			};
		}
		/**
		* Save a mode the slide selected; the star shows it at once. Nothing happens while switching is
		* unavailable or when it is the mode shown already.
		*
		* @param next - the mode to save.
		*/
		function selectMode(next) {
			const target = form;
			if (target === null || !state.switchable || next === state.mode) return;
			const token = {};
			pending = {
				mode: next,
				token
			};
			refresh();
			const settle = () => {
				if (pending?.token !== token) return;
				pending = null;
				refresh();
			};
			try {
				target.set(FIELD.mode, next).then(settle, settle);
			} catch {
				settle();
			}
		}
		/**
		* Record in the profile that the first-use window was shown or dismissed, through the same entry
		* form as the mode, so it survives restarts (see onboarding.ts). Nothing is written when the profile
		* already says so or cannot be written.
		*
		* @returns whether the profile now records it or a write that should record it was sent.
		*/
		function recordOnboardingSeen() {
			const target = form;
			if (state.onboardingSeen) return true;
			if (target === null || !state.switchable) return false;
			try {
				target.set(FIELD.onboardingSeen, true).catch(() => {});
				return true;
			} catch {
				return false;
			}
		}
		/** Whether the profile records that the first-use window was shown or dismissed. */
		function onboardingSeenInProfile() {
			return state.onboardingSeen;
		}
		function subscribe$2(listener) {
			listeners$2.add(listener);
			return () => {
				listeners$2.delete(listener);
			};
		}
		function currentState() {
			return state;
		}
		/** The active mode and saved preferences. Re-renders when a state field changes. */
		function useModeState() {
			return react.default.useSyncExternalStore(subscribe$2, currentState, currentState);
		}
		/**
		* Where the bar floats: just above the star, with the starting mode's segment centred under the
		* press, and kept inside the window. It is positioned in the window rather than in the composer,
		* so it covers the page without moving anything.
		*
		* @param start - the mode the star showed when the press began.
		* @param pressX - the press point's distance from the window's left edge, in CSS pixels.
		* @param starTop - the star's top edge, from the window's top edge, in CSS pixels.
		*/
		function placeBar(start, pressX, starTop) {
			const width = typeof window !== "undefined" && typeof window.innerWidth === "number" ? window.innerWidth : 0;
			const height = typeof window !== "undefined" && typeof window.innerHeight === "number" ? window.innerHeight : 0;
			const centred = pressX - SLIDE.insetPx - (MODE_ORDER.indexOf(start) + .5) * SLIDE.segmentPx;
			const left = Math.max(SLIDE.edgePx, Math.min(centred, width - SLIDE_BAR_WIDTH_PX - SLIDE.edgePx));
			return {
				left,
				bottom: height - starTop + SLIDE.gapPx,
				originX: pressX - left
			};
		}
		/**
		* The star's press-and-slide. A press with the main button opens the mode bar once it is held for
		* {@link SLIDE}.holdMs or slides {@link SLIDE}.startPx sideways; sliding then moves the selection
		* one mode per segment, and letting go saves the selected mode. Escape or a cancelled pointer
		* closes the bar and keeps the mode. A short press without a slide stays an ordinary click.
		*
		* While switching is unavailable nothing opens, so the star behaves exactly as it did before it
		* could switch: nothing on screen mentions the slide then, and a slide on it must not silently
		* swallow the click.
		*/
		function useModeSlide() {
			const press = react.default.useRef(null);
			/** Horizontal travel of the press at its latest move: where a hold opens the selection. */
			const travel = react.default.useRef(0);
			const holdTimer = react.default.useRef(null);
			/** Mirrors `bar !== null` for the handlers, which are made once and must not read stale state. */
			const opened = react.default.useRef(false);
			const swallow = react.default.useRef(false);
			const [bar, setBar] = react.default.useState(null);
			const fixed = react.default.useMemo(() => {
				const stopHold = () => {
					if (holdTimer.current === null) return;
					clearTimeout(holdTimer.current);
					holdTimer.current = null;
				};
				const close = () => {
					stopHold();
					opened.current = false;
					setBar(null);
				};
				const capture = (element, pointerId) => {
					try {
						element.setPointerCapture(pointerId);
					} catch {}
				};
				const open = () => {
					stopHold();
					const current = press.current;
					if (current === null || opened.current || !state.switchable) return;
					opened.current = true;
					capture(current.element, current.pointerId);
					setBar({
						start: current.start,
						selected: slideMode(current.start, travel.current),
						...placeBar(current.start, current.x, current.starTop)
					});
				};
				const ownPointer = (event) => {
					const current = press.current;
					return current !== null && event.pointerId === current.pointerId ? current : null;
				};
				/** End the press: the bar closes and the mode stays (Esc, a cancelled or lost pointer). */
				const abandon = () => {
					press.current = null;
					close();
				};
				/**
				* Letting go of the press: on the capsule, or anywhere in the window while the bar is open
				* (see {@link WINDOW_EVENT}). Selects the mode under the release point. Runs once per press:
				* the first of the two deliveries clears it.
				*/
				const release = (event) => {
					const current = ownPointer(event);
					if (current === null) return;
					press.current = null;
					const wasOpen = opened.current;
					close();
					const dx = event.clientX - current.x;
					if (!wasOpen && !(state.switchable && isSlide(dx, event.clientY - current.y))) return;
					swallow.current = true;
					const selected = slideMode(current.start, dx);
					if (selected !== current.start) selectMode(selected);
				};
				return {
					handlers: {
						onPointerDown: (event) => {
							swallow.current = false;
							close();
							if (!event.isPrimary || event.button !== MAIN_BUTTON) {
								press.current = null;
								return;
							}
							const element = event.currentTarget;
							const top = typeof element.getBoundingClientRect === "function" ? element.getBoundingClientRect().top : event.clientY;
							press.current = {
								pointerId: event.pointerId,
								x: event.clientX,
								y: event.clientY,
								start: state.mode,
								starTop: top,
								element
							};
							travel.current = 0;
							if (state.switchable) holdTimer.current = setTimeout(open, SLIDE.holdMs);
						},
						onPointerMove: (event) => {
							const current = ownPointer(event);
							if (current === null) return;
							const dx = event.clientX - current.x;
							travel.current = dx;
							if (!opened.current) {
								if (isSlide(dx, event.clientY - current.y)) open();
								return;
							}
							const selected = slideMode(current.start, dx);
							setBar((view) => view === null || view.selected === selected ? view : {
								...view,
								selected
							});
						},
						onPointerLeave: (event) => {
							const current = ownPointer(event);
							if (current !== null && state.switchable) capture(current.element, current.pointerId);
						},
						onPointerUp: (event) => {
							release(event);
						},
						onPointerCancel: (event) => {
							if (ownPointer(event) === null) return;
							abandon();
						},
						onLostPointerCapture: (event) => {
							if (ownPointer(event) === null || !opened.current) return;
							abandon();
						},
						onContextMenu: (event) => {
							if (press.current !== null) event.preventDefault();
						}
					},
					endsSlide: (event) => {
						if (!swallow.current || event.detail === 0) return false;
						swallow.current = false;
						return true;
					},
					/** Escape: close the bar, keep the mode; the release that follows does nothing. */
					cancel: () => {
						swallow.current = true;
						abandon();
					},
					release,
					/** A pointer cancelled anywhere in the window: the slide ends, the mode stays. */
					cancelPointer: (event) => {
						if (ownPointer(event) !== null) abandon();
					},
					/** The window lost focus mid-slide (switching apps or windows): end it, keep the mode. */
					blur: () => {
						if (press.current !== null) abandon();
					},
					stopHold
				};
			}, []);
			const isOpen = bar !== null;
			react.default.useEffect(() => {
				if (!isOpen || typeof window === "undefined" || typeof window.addEventListener !== "function") return void 0;
				const onKeyDown = (event) => {
					if (event.key !== CANCEL_KEY) return;
					event.preventDefault();
					event.stopPropagation();
					fixed.cancel();
				};
				const onUp = (event) => {
					fixed.release(event);
				};
				const onCancel = (event) => {
					fixed.cancelPointer(event);
				};
				const onBlur = () => {
					fixed.blur();
				};
				window.addEventListener("keydown", onKeyDown, true);
				window.addEventListener(WINDOW_EVENT.up, onUp, true);
				window.addEventListener(WINDOW_EVENT.cancel, onCancel, true);
				window.addEventListener(WINDOW_EVENT.blur, onBlur);
				return () => {
					window.removeEventListener("keydown", onKeyDown, true);
					window.removeEventListener(WINDOW_EVENT.up, onUp, true);
					window.removeEventListener(WINDOW_EVENT.cancel, onCancel, true);
					window.removeEventListener(WINDOW_EVENT.blur, onBlur);
				};
			}, [isOpen, fixed]);
			react.default.useEffect(() => fixed.stopHold, [fixed]);
			return {
				handlers: fixed.handlers,
				endsSlide: fixed.endsSlide,
				bar
			};
		}
		//#endregion
		//#region src/client/host-modules.ts
		/**
		* One host-served module, read when it is needed rather than at bundle load, so a host (or a
		* harness) without it still runs everything that does not need it.
		*
		* @param id - the module's specifier.
		* @returns its exports, or undefined when the loader is absent or does not serve it.
		*/
		function hostModule(id) {
			try {
				return typeof require === "function" ? require(id) : void 0;
			} catch {
				return;
			}
		}
		//#endregion
		//#region src/client/onboarding.ts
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
		/** `localStorage` key recording that the window was shown in this browser origin; only its presence counts. */
		const ONBOARDING_SHOWN_KEY = "dsh-smart-prompt.onboarding-shown";
		/** Value written under {@link ONBOARDING_SHOWN_KEY}. */
		const SHOWN_VALUE = "1";
		let phase = "undecided";
		const listeners$1 = /* @__PURE__ */ new Set();
		function setPhase(next) {
			phase = next;
			for (const listener of listeners$1) try {
				listener();
			} catch {}
		}
		/** Read the browser-local record; storage that is missing or denied reads as not recorded. */
		function seenInBrowser() {
			try {
				return window.localStorage.getItem(ONBOARDING_SHOWN_KEY) !== null;
			} catch {
				return false;
			}
		}
		/** Write the browser-local record; storage that is missing or denied is skipped. */
		function recordInBrowser() {
			try {
				window.localStorage.setItem(ONBOARDING_SHOWN_KEY, SHOWN_VALUE);
			} catch {}
		}
		/** Record that the window was shown or dismissed, in the profile and in this browser. */
		function recordSeen() {
			recordInBrowser();
			return recordOnboardingSeen();
		}
		/** Open the window unless it was shown before. Call once the slide can switch modes; later calls do nothing. */
		function claimOnboarding() {
			if (phase !== "undecided") return;
			const seen = onboardingSeenInProfile() || seenInBrowser();
			setPhase(recordSeen() && !seen ? "open" : "closed");
		}
		/** Close the window for good: for this page load, and recorded so no later load opens it. */
		function dismissOnboarding() {
			if (phase !== "open") return;
			recordSeen();
			setPhase("closed");
		}
		function subscribe$1(listener) {
			listeners$1.add(listener);
			return () => {
				listeners$1.delete(listener);
			};
		}
		function isOpen() {
			return phase === "open";
		}
		/** Whether the window is open; re-renders when that changes. */
		function useOnboardingOpen() {
			return react.default.useSyncExternalStore(subscribe$1, isOpen, isOpen);
		}
		//#endregion
		//#region src/client/api.ts
		/** Base path the host mounts the plugin's routes under. */
		const API_BASE = "/dsh-smart-prompt/api/";
		/** Route names under {@link API_BASE}. */
		const ENDPOINT = Object.freeze({
			/** Refine a draft; may answer with follow-up questions instead of a result. */
			improve: "improve",
			/** Ask for more candidate answers (ideas) to one follow-up question. */
			stardea: "stardea",
			/** Answer (or skip) the follow-up questions; answers like `improve`. */
			answer: "answer",
			/** Drop a refine that waits for answers. */
			cancel: "cancel",
			/** Next-step suggestions for an empty composer: the ones made, or new ones on request. */
			suggest: "suggest"
		});
		/**
		* POST one JSON body to a plugin route.
		*
		* @param endpoint - the route.
		* @param body - the request body, serialized as JSON.
		* @param signal - aborts the request.
		* @returns the parsed response body.
		* @throws on network failure, abort (see {@link isAbort}) or a body that is not JSON.
		*/
		async function postJson(endpoint, body, signal) {
			return await (await fetch(API_BASE + endpoint, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body),
				signal
			})).json();
		}
		/** Whether a rejected request was aborted through its signal. */
		function isAbort(error) {
			return error instanceof DOMException && error.name === "AbortError";
		}
		//#endregion
		//#region src/client/store.ts
		const states = /* @__PURE__ */ new Map();
		const listeners = /* @__PURE__ */ new Map();
		function fresh() {
			return {
				phase: "idle",
				baseline: null,
				backup: "",
				mode: null,
				trail: [],
				enhanced: "",
				meta: null,
				error: null,
				controller: null,
				actions: null,
				attachmentIds: [],
				serialize: null,
				doneBubbleOwner: null,
				ask: null,
				suggest: {
					suggestions: [],
					key: "",
					current: false,
					open: false,
					dismissedKey: "",
					controller: null,
					generating: false,
					error: null
				}
			};
		}
		/** State for one session, created on first use. */
		function storeFor(sessionId) {
			let state = states.get(sessionId);
			if (state === void 0) {
				state = fresh();
				states.set(sessionId, state);
			}
			return state;
		}
		/** Subscribe to changes for one session. */
		function subscribe(sessionId, listener) {
			let set = listeners.get(sessionId);
			if (set === void 0) {
				set = /* @__PURE__ */ new Set();
				listeners.set(sessionId, set);
			}
			set.add(listener);
			return () => {
				set?.delete(listener);
			};
		}
		/** Publish a change for one session. */
		function notify(sessionId) {
			const set = listeners.get(sessionId);
			if (set === void 0) return;
			for (const listener of set) try {
				listener();
			} catch {}
		}
		/**
		* Withdraw one session's follow-up panel, if open. Does not notify: every caller settles the
		* phase right after and notifies once for both changes.
		*
		* @param sessionId - the session whose panel goes.
		*/
		function closeAsk(sessionId) {
			const state = storeFor(sessionId);
			if (state.ask === null) return;
			state.ask.unpublish();
			state.ask.stardea.abort();
			state.ask = null;
		}
		/**
		* Reset one session to idle, dropping any stale Revert/Retry information.
		*
		* @param sessionId - the session to reset.
		* @param phase - the phase to land on.
		* @param error - message for the error phase.
		*/
		function clear(sessionId, phase = "idle", error = null) {
			const state = storeFor(sessionId);
			state.phase = phase;
			state.error = error;
			state.backup = "";
			state.baseline = null;
			state.mode = null;
			state.trail = [];
			state.enhanced = "";
			state.meta = null;
			state.controller = null;
			state.doneBubbleOwner = null;
			notify(sessionId);
		}
		//#endregion
		//#region src/client/refine.ts
		/**
		* The refine flow, as store transitions. A draft goes to the host; the reply either rewrites
		* the composer, fails, or opens the follow-up panel, whose answers continue the same refine.
		* The composer button, the status bubble and the panel all drive refines through these
		* functions, so each step has one implementation.
		*
		* @module dsh-smart-prompt/client/refine
		*/
		/** `kind` of the pending interaction the follow-up panel is published as. */
		const FOLLOW_UP_KIND = "dsh-smart-prompt-follow-up";
		/**
		* Set once the uiSession mount ran. Refines ask for follow-up questions only while it is set:
		* without it the panel could not be shown, and the host would wait for answers forever.
		*/
		let publisher = null;
		/**
		* Make follow-up questions possible.
		*
		* @param publish - the host's pending-interaction publisher.
		* @returns undoes it (refines started after that ask no questions).
		*/
		function providePublisher(publish) {
			publisher = publish;
			return () => {
				if (publisher === publish) publisher = null;
			};
		}
		/**
		* The interaction if it is this plugin's follow-up panel, else null (the composer-chain
		* selector: another domain's interaction leaves the seat to its own entry).
		*
		* @param value - a session's current pending interaction (any domain's).
		*/
		function asFollowUp(value) {
			if (typeof value !== "object" || value === null) return null;
			const { kind, key, sessionId } = value;
			return kind === "dsh-smart-prompt-follow-up" && typeof key === "string" && typeof sessionId === "string" ? value : null;
		}
		/**
		* Localized copy for a failure reply: the copy for its code, else the host's own message,
		* else the generic failure.
		*/
		function failureText(data, t) {
			const key = "err_" + (typeof data.code === "string" ? data.code : "UNKNOWN");
			const localized = t(key);
			if (localized !== key) return localized;
			return typeof data.message === "string" && data.message !== "" ? data.message : t("err_UNKNOWN");
		}
		/** Localized copy for a request that never got a reply. */
		function transportFailureText(error, t) {
			return isAbort(error) ? t("err_ABORTED") : t("err_UPSTREAM");
		}
		/** End the refine as failed. The draft is untouched; `backup` keeps the request's draft for Retry. */
		function fail(sessionId, message) {
			closeAsk(sessionId);
			const latest = storeFor(sessionId);
			latest.phase = "error";
			latest.error = message;
			latest.controller = null;
			notify(sessionId);
		}
		/** The follow-up questions of a reply, or null when it carries none (or a malformed set). */
		function parseAsk(value) {
			if (typeof value !== "object" || value === null) return null;
			const { runId, questions } = value;
			if (typeof runId !== "string" || runId === "" || !Array.isArray(questions)) return null;
			const valid = questions.flatMap((item) => {
				const question = item;
				return typeof question === "object" && question !== null && typeof question.id === "string" && typeof question.question === "string" ? [{
					id: question.id,
					question: question.question
				}] : [];
			});
			return valid.length > 0 ? {
				runId,
				questions: valid
			} : null;
		}
		/** The well-formed ideas of a `/stardea` reply. */
		function parseIdeas(value) {
			return value.flatMap((item) => {
				const idea = item;
				return typeof idea === "object" && idea !== null && typeof idea.id === "string" && typeof idea.text === "string" && idea.text !== "" ? [{
					id: idea.id,
					text: idea.text,
					source: typeof idea.source === "string" ? idea.source : ""
				}] : [];
			});
		}
		/** Tell the host to drop a waiting refine. The panel is gone either way, so the reply is not needed. */
		function postCancel(runId) {
			return postJson(ENDPOINT.cancel, { runId }).then(() => void 0, () => void 0);
		}
		/** Cancel the refine whose panel is open: the refine ends as cancelled, the draft untouched. */
		function cancelAsk(sessionId, t) {
			const run = storeFor(sessionId).ask;
			if (run === null) return Promise.resolve();
			fail(sessionId, t("err_ABORTED"));
			return postCancel(run.runId);
		}
		/** Show the follow-up panel for a refine the host keeps waiting until it is answered. */
		function openAsk(sessionId, reply, t) {
			const publish = publisher;
			if (publish === null) {
				postCancel(reply.runId);
				fail(sessionId, t("err_ABORTED"));
				return;
			}
			const run = {
				runId: reply.runId,
				questions: reply.questions.map(({ id, question }) => ({
					id,
					question,
					ideas: [],
					selected: /* @__PURE__ */ new Set(),
					custom: "",
					pending: false,
					notice: null
				})),
				stardea: new AbortController(),
				unpublish: () => {}
			};
			const state = storeFor(sessionId);
			state.ask = run;
			state.controller = null;
			try {
				run.unpublish = publish({
					kind: FOLLOW_UP_KIND,
					key: run.runId,
					sessionId
				}, () => storeFor(sessionId).ask === run ? cancelAsk(sessionId, t) : Promise.resolve());
			} catch (error) {
				console.error("[dsh-smart-prompt] follow-up panel could not be shown", error);
				cancelAsk(sessionId, t);
				return;
			}
			notify(sessionId);
		}
		/** Apply one refine reply: `/improve` and `/answer` answer in the same shapes. */
		function settle(sessionId, data, t) {
			if (data.ok === true && typeof data.text === "string" && data.text !== "") {
				const latest = storeFor(sessionId);
				latest.enhanced = data.text;
				latest.meta = data.meta !== void 0 ? data.meta : null;
				latest.phase = "pending";
				latest.controller = null;
				notify(sessionId);
				return;
			}
			const ask = data.ok === true ? parseAsk(data.ask) : null;
			if (ask !== null) openAsk(sessionId, ask, t);
			else fail(sessionId, failureText(data, t));
		}
		/** Settle only the current request, including when a transport replies after cancellation. */
		async function send$1(sessionId, controller, endpoint, body, t) {
			try {
				const data = await postJson(endpoint, body, controller.signal);
				if (storeFor(sessionId).controller !== controller || controller.signal.aborted) {
					if (storeFor(sessionId).controller === controller) fail(sessionId, t("err_ABORTED"));
					return;
				}
				settle(sessionId, data, t);
			} catch (error) {
				if (storeFor(sessionId).controller === controller) fail(sessionId, transportFailureText(error, t));
			}
		}
		/** Save a comparison point without keeping a detached composer's actions alive. */
		function draftBaseline(text, revision, attachmentIds, actions) {
			return {
				text,
				revision,
				attachmentIds: [...attachmentIds],
				owner: revision !== void 0 && actions !== null ? new WeakRef(actions) : void 0
			};
		}
		/** A recreated shell has a new revision counter, so compare its restored text. */
		function draftMatches(baseline, text, revision, attachmentIds, actions) {
			return baseline !== null && baseline.text === text && baseline.attachmentIds.length === attachmentIds.length && baseline.attachmentIds.every((id, index) => id === attachmentIds[index]) && (baseline.owner?.deref() !== actions || baseline.revision === revision);
		}
		/** Apply through the committed composer only. A click explicitly permits replacing an edited draft. */
		function applyRefine(sessionId, text, revision, actions, explicit = false) {
			const state = storeFor(sessionId);
			if (state.phase !== "pending" || state.actions !== actions) return;
			const liveRevision = actions.captureInsertion?.().draftRev;
			if (revision !== void 0 && liveRevision !== void 0 && revision !== liveRevision) return;
			if (!draftMatches(state.baseline, text, revision, state.attachmentIds, actions) && !explicit) return;
			state.phase = "done";
			state.baseline = null;
			actions.setDraft(state.enhanced);
			notify(sessionId);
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
		function runImprove(sessionId, text, baseline, t, options = {}) {
			if (splitCommand(text).body === "") return;
			const mode = options.mode ?? null;
			const current = storeFor(sessionId);
			const controller = new AbortController();
			current.controller = controller;
			current.phase = "busy";
			current.error = null;
			current.backup = text;
			current.baseline = baseline;
			current.mode = mode;
			if (options.keepTrail !== true) current.trail = [];
			current.meta = null;
			current.enhanced = "";
			current.doneBubbleOwner = null;
			notify(sessionId);
			const attachmentIds = current.attachmentIds;
			const serialize = current.serialize;
			(async () => {
				let attachments = [];
				try {
					if (attachmentIds.length > 0 && serialize !== null) attachments = await serialize(attachmentIds);
				} catch {
					if (current.controller === controller) fail(sessionId, controller.signal.aborted ? t("err_ABORTED") : t("err_ATTACHMENTS"));
					return;
				}
				await send$1(sessionId, controller, ENDPOINT.improve, {
					sessionId,
					text,
					...mode !== null ? { mode } : {},
					...attachments.length > 0 ? { attachments } : {},
					...publisher !== null ? { interactive: true } : {}
				}, t);
			})();
		}
		/**
		* Redo the current refine (the capsule's Retry, the failure bubble's Retry): from the text it
		* started from, in the mode it asked for, keeping the Iterate trail. After an Iterate that text is
		* the previous refined version, so Retry regenerates the step Revert would undo (user decision).
		*/
		function retryRefine(sessionId, t, baseline) {
			const current = storeFor(sessionId);
			runImprove(sessionId, current.backup, baseline ?? current.baseline, t, {
				mode: current.mode,
				keepTrail: true
			});
		}
		/**
		* Marks a refine Revert stepped back to: its success bubble was shown when it was made, so the
		* status bar treats it as claimed and does not show it again.
		*/
		const RESTORED_BUBBLE_OWNER = Object.freeze({});
		/**
		* Whether the session's last refine was an Iterate (or its Retry) that failed or was cancelled.
		* The composer still holds the refined version it started from, so that version keeps its
		* Revert | Retry | Iterate capsule rather than losing the trail.
		*/
		function failedIterate(sessionId) {
			const current = storeFor(sessionId);
			const top = current.trail.at(-1);
			return current.phase === "error" && top !== void 0 && current.backup === top.enhanced;
		}
		/** Make the newest trail version the current refine again (its bubble already shown). */
		function restoreVersion(sessionId) {
			const current = storeFor(sessionId);
			const previous = current.trail.at(-1);
			if (previous === void 0) return null;
			current.trail = current.trail.slice(0, -1);
			current.backup = previous.backup;
			current.enhanced = previous.enhanced;
			current.meta = previous.meta;
			current.mode = previous.mode;
			current.baseline = null;
			current.phase = "done";
			current.error = null;
			current.controller = null;
			current.doneBubbleOwner = RESTORED_BUBBLE_OWNER;
			notify(sessionId);
			return previous.enhanced;
		}
		/**
		* The failure bubble timed out: a failed Iterate falls back to the version it started from (still
		* in the composer, with its capsule); any other failure resets the session.
		*/
		function expireFailure(sessionId) {
			if (failedIterate(sessionId)) restoreVersion(sessionId);
			else clear(sessionId);
		}
		/**
		* Refine the refined prompt again, in the mode that made it, so iterating stays consistent (user
		* decision). The current version joins the trail Revert steps back through. After a failed Iterate
		* it tries that Iterate again.
		*/
		function iterateRefine(sessionId, baseline, t) {
			if (failedIterate(sessionId)) {
				retryRefine(sessionId, t, baseline);
				return;
			}
			const current = storeFor(sessionId);
			if (current.phase !== "done" || current.enhanced === "") return;
			const made = current.meta?.mode;
			const mode = isOneOf(made, MODE_VALUES) ? made : current.mode;
			const version = {
				backup: current.backup,
				enhanced: current.enhanced,
				meta: current.meta,
				mode: current.mode
			};
			current.trail = [...current.trail, version];
			runImprove(sessionId, version.enhanced, baseline, t, {
				mode,
				keepTrail: true
			});
		}
		/**
		* The capsule's Revert: step back one version (user decision). After an Iterate that is the
		* refined prompt it built on, with its own Revert, Retry and Iterate; otherwise the original
		* draft, and the star returns. After a failed Iterate the composer already shows the version it
		* started from, so Revert steps back from that one.
		*/
		function revertRefine(sessionId, actions) {
			if (failedIterate(sessionId)) restoreVersion(sessionId);
			const current = storeFor(sessionId);
			if (current.trail.length > 0) {
				const text = restoreVersion(sessionId);
				if (actions !== null && text !== null) actions.setDraft(text);
				return;
			}
			const backup = current.backup;
			clear(sessionId);
			if (actions !== null) actions.setDraft(backup);
		}
		/**
		* Cancel the session's running refine, whatever it waits on: the open panel's run through
		* `/cancel`, otherwise the request in flight. Both end with the cancelled failure bubble.
		*/
		function cancelRefine(sessionId, t) {
			const current = storeFor(sessionId);
			if (current.ask !== null) cancelAsk(sessionId, t);
			else if (current.controller !== null) current.controller.abort();
		}
		/** Every question's answer: its ticked idea texts (in list order) and own words; blank questions are left out. */
		function answersOf(run) {
			return run.questions.flatMap((question) => {
				const selected = question.ideas.filter((idea) => question.selected.has(idea.id)).map((idea) => idea.text);
				const custom = question.custom.trim();
				if (selected.length === 0 && custom === "") return [];
				return [{
					id: question.id,
					selected,
					...custom !== "" ? { custom } : {}
				}];
			});
		}
		/** Tick or untick one idea of an open question. */
		function toggleIdea(sessionId, question, ideaId) {
			if (!question.selected.delete(ideaId)) question.selected.add(ideaId);
			notify(sessionId);
		}
		/** Record the user's own words for an open question. */
		function setOwnWords(sessionId, question, text) {
			question.custom = text;
			notify(sessionId);
		}
		/** `/answer` with no answers: the host keeps the first rewrite. */
		const NO_ANSWERS = () => [];
		/** Close the panel and continue the refine with the chosen answers. */
		function sendAnswers(sessionId, pick, t) {
			const state = storeFor(sessionId);
			const run = state.ask;
			if (run === null) return;
			const answers = pick(run);
			closeAsk(sessionId);
			const controller = new AbortController();
			state.controller = controller;
			notify(sessionId);
			send$1(sessionId, controller, ENDPOINT.answer, {
				runId: run.runId,
				answers
			}, t);
		}
		/** Submit the panel's answers. */
		function submitAsk(sessionId, t) {
			sendAnswers(sessionId, answersOf, t);
		}
		/** Skip every question; the refine keeps its first rewrite. */
		function skipAsk(sessionId, t) {
			sendAnswers(sessionId, NO_ANSWERS, t);
		}
		/**
		* Ask the host for more ideas for one open question and append them after the existing ones.
		* A failure, or a reply with nothing new, leaves a note under the question and keeps its ideas.
		*
		* @param sessionId - the session whose panel shows the question.
		* @param question - the question, as held by the open run.
		* @param t - localized copy lookup.
		*/
		async function requestIdeas(sessionId, question, t) {
			const run = storeFor(sessionId).ask;
			if (run === null || question.pending || !run.questions.includes(question)) return;
			question.pending = true;
			question.notice = null;
			notify(sessionId);
			let notice = null;
			try {
				const data = await postJson(ENDPOINT.stardea, {
					runId: run.runId,
					questionId: question.id
				}, run.stardea.signal);
				if (data.ok === true && Array.isArray(data.ideas)) {
					const known = new Set(question.ideas.map((idea) => idea.id));
					const before = question.ideas.length;
					for (const idea of parseIdeas(data.ideas)) {
						if (known.has(idea.id)) continue;
						known.add(idea.id);
						question.ideas.push(idea);
					}
					if (question.ideas.length === before) notice = {
						kind: "info",
						text: t("stardeaNoMore")
					};
				} else notice = {
					kind: "error",
					text: failureText(data, t)
				};
			} catch (error) {
				notice = {
					kind: "error",
					text: transportFailureText(error, t)
				};
			}
			question.pending = false;
			question.notice = notice;
			notify(sessionId);
		}
		//#endregion
		//#region src/client/suggest.ts
		/** What a `/suggest` request asks for; must match the host's `SUGGEST_REQUESTS`. */
		const SUGGEST_REQUEST = Object.freeze({
			/** The ones made for this point of the conversation, generating them only when there are none. */
			get: "get",
			/** New suggestions, beyond the ones made. */
			more: "more"
		});
		/** The well-formed suggestions of a reply, or null when it carries none. */
		function parseReply(data) {
			if (data.ok !== true || !Array.isArray(data.suggestions)) return null;
			const suggestions = data.suggestions.filter((item) => typeof item === "string" && item !== "");
			return {
				key: typeof data.key === "string" ? data.key : "",
				suggestions
			};
		}
		/**
		* Send one `/suggest` request and apply its reply. A reply naming a new point of the
		* conversation replaces the suggestions; a failure keeps them and leaves a note.
		*
		* @param sessionId - the session.
		* @param request - what to ask for.
		* @param t - localized copy lookup.
		*/
		async function send(sessionId, request, t) {
			const state = storeFor(sessionId).suggest;
			state.controller?.abort();
			const controller = new AbortController();
			state.controller = controller;
			state.generating = request === SUGGEST_REQUEST.more || !state.current || state.suggestions.length === 0;
			state.error = null;
			notify(sessionId);
			let error = null;
			try {
				const data = await postJson(ENDPOINT.suggest, {
					sessionId,
					request
				}, controller.signal);
				const reply = parseReply(data);
				if (reply === null) error = failureText(data, t);
				else apply$1(state, reply.key, reply.suggestions);
			} catch (failure) {
				if (controller.signal.aborted) return;
				error = transportFailureText(failure, t);
			}
			if (state.controller !== controller) return;
			state.controller = null;
			state.generating = false;
			state.error = error;
			notify(sessionId);
		}
		function apply$1(state, key, suggestions) {
			if (key !== state.key) {
				state.key = key;
				state.dismissedKey = "";
			}
			state.suggestions = suggestions;
			state.current = true;
		}
		/**
		* The star was clicked with an empty composer: it toggles the popover. Opening shows the
		* suggestions already made, asking for some only when there are none; a click while it is open
		* closes it (user decision), the suggestions kept.
		*
		* @param sessionId - the session.
		* @param t - localized copy lookup.
		*/
		function clickSuggest(sessionId, t) {
			const state = storeFor(sessionId).suggest;
			if (state.open) {
				dismissSuggest(sessionId);
				return;
			}
			state.open = true;
			state.error = null;
			notify(sessionId);
			send(sessionId, SUGGEST_REQUEST.get, t);
		}
		/**
		* The popover's Stardea button: ask for two more suggestions, added below the others. Ignored
		* while a request is already on its way.
		*
		* @param sessionId - the session.
		* @param t - localized copy lookup.
		*/
		function requestMoreSuggestions(sessionId, t) {
			const state = storeFor(sessionId).suggest;
			if (!state.open || state.controller !== null) return;
			send(sessionId, SUGGEST_REQUEST.more, t);
		}
		/** Close the popover; the suggestions stay for the next click. */
		function dismissSuggest(sessionId) {
			const state = storeFor(sessionId).suggest;
			if (!state.open) return;
			state.open = false;
			state.dismissedKey = state.key;
			state.controller?.abort();
			state.controller = null;
			state.generating = false;
			state.error = null;
			notify(sessionId);
		}
		/**
		* A new turn started: the suggestions belong to the reply before it. Close the popover and hold
		* the made suggestions back until the host confirms them for the point the user asks about.
		*
		* @param sessionId - the session.
		*/
		function retireSuggestions(sessionId) {
			dismissSuggest(sessionId);
			storeFor(sessionId).suggest.current = false;
		}
		/**
		* The composer mounted again after being away (another session was showing): the conversation may
		* have moved on unseen, so closed suggestions are held back until the host confirms them. An open
		* popover is left as it was.
		*
		* @param sessionId - the session.
		*/
		function doubtSuggestions(sessionId) {
			const state = storeFor(sessionId).suggest;
			if (!state.open) state.current = false;
		}
		/**
		* Put one suggestion into the composer and close the popover (user decision); the suggestions
		* are kept, so clearing the composer and clicking the star shows them again.
		*
		* @param sessionId - the session.
		* @param text - the suggestion.
		* @param actions - the composer face.
		*/
		function pickSuggestion(sessionId, text, actions) {
			if (actions === null) return;
			actions.setDraft(text);
			dismissSuggest(sessionId);
		}
		/**
		* Keep the popover in step with the composer: it belongs to an empty composer, so typing (or
		* sending) closes it.
		* Call it whenever the draft or the popover's open state changes: a popover opened by a reply that
		* arrived after the user started typing must close too.
		*
		* @param sessionId - the session.
		* @param draft - the composer's current text.
		*/
		function closeOnEdit(sessionId, draft) {
			if (!storeFor(sessionId).suggest.open || draft.trim() === "") return;
			dismissSuggest(sessionId);
		}
		/**
		* Show suggestions made after an agent reply (call only while the auto-suggest default is on): ask the host for
		* them (it generates them once per reply, see the host's NextStepBook) and open the popover for
		* an empty composer, unless the user closed it for this point. Failures stay silent: nobody asked.
		*
		* @param sessionId - the session.
		* @param draft - reads the composer's text now: the reply can arrive after the user started
		*   typing, and the popover must not open over their draft then (it left them stuck).
		* @param t - localized copy lookup.
		*/
		async function autoSuggest(sessionId, draft, t) {
			if (draft().trim() !== "") return;
			if (storeFor(sessionId).suggest.controller !== null) return;
			await send(sessionId, SUGGEST_REQUEST.get, t);
			const latest = storeFor(sessionId).suggest;
			if (!latest.open) latest.error = null;
			if (latest.suggestions.length > 0 && latest.dismissedKey !== latest.key && !latest.open && draft().trim() === "") {
				latest.open = true;
				notify(sessionId);
			}
		}
		//#endregion
		//#region src/client/styles.ts
		/**
		* Plugin-owned CSS, scoped by a data attribute and torn down with the fiber.
		*
		* ## Material: a plain capsule in the host's own design tokens
		*
		* A click improves; holding or sliding the star opens the mode bar (mode.ts), and at rest only the
		* glyph shows the mode, so the button carries no visible switch, hover expansion, glow or animated
		* light. It reuses the host's `--dsw-alias-*`
		* tokens (border, label, hover background — the same ones the composer toolbar uses)
		* so it follows the page in both themes. The Revert | Retry capsule shares the plate.
		*
		* `.dip-root` — the capsule (border + radius)
		*   `.dip-btn`     — the improve action; the active mode's glyph in `currentColor`
		*   `.dip-revert` / `.dip-divider` / `.dip-retry` / `.dip-iterate` — the refined state's three segments
		*
		* `.dip-slide` — the mode bar a press on the star opens, floating in the page body above the star
		*   `.dip-slide-thumb` — the plate under the selected segment; `.dip-slide-seg` — one mode
		*
		* `.dip-onboard` — the first-use window, floating above the composer by the star like the
		* status bubble (same surface, border and shadow tokens)
		*
		* `.dip-ask` — the follow-up panel in the composer seat, framed like the host's own
		* question card (same seat padding, card radius, surface and elevation tokens)
		*   `.dip-ask-original` — the draft being refined, read-only and scrollable
		*   `.dip-ask-q` — one question: `.dip-stardea` (pop/burst on click), `.dip-idea` checkboxes,
		*   `.dip-ask-error` (last Stardea note), `.dip-ask-own` (own words)
		*
		* @module dsh-smart-prompt/client/styles
		*/
		const STYLE_ATTR = "dsh-smart-prompt";
		/** Hover/press fill for every half of the capsule: the host's interactive hover token. */
		const HOVER_BG = "var(--dsw-alias-interactive-bg-hover)";
		/** Keyboard focus ring: the host's primary business colour. */
		const FOCUS_RING = "inset 0 0 0 2px var(--dsw-alias-state-business-primary)";
		/**
		* Floating bubble shadow: the host's level-3 (floating layer) shadow. The fallback is the
		* value the bubble used before it adopted the token, for hosts that do not define it.
		*/
		const BUBBLE_SHADOW = "var(--dsw-shadow-lv3,0 4px 14px rgba(0,0,0,.18))";
		/** Submit: the host's primary button fill and its foreground label colour. */
		const PRIMARY_FILL = "var(--dsw-alias-button-primary-fill,var(--dsw-alias-state-business-primary))";
		const PRIMARY_LABEL = "var(--dsw-alias-label-primary-foreground,#fff)";
		/** The bar's padding: its frame less its border (the bar is border-box). */
		const SLIDE_PAD_PX = SLIDE.insetPx - SLIDE.borderPx;
		/**
		* One written line of the Detailed glyph while a rewrite runs: unhurried, like handwriting, and
		* slower than the other modes' loops.
		*/
		const PEN_WRITE = "1.4s ease-in-out infinite";
		/**
		* The Stardea rays on the star while the composer is empty, and the X they close into while the
		* suggestions panel is open (user decision). Each ray is one arm drawn from the glyph's centre
		* (8, 8) to a corner tip, on the 16x16 glyph grid, and only a dash of it shows: a short dash near
		* the tip for a ray, a longer one from the centre for an arm of the X. A dash transition (supported
		* by every engine, unlike a path-shape transition) slides each ray inwards into its arm.
		*/
		const SUGGEST_RAYS = Object.freeze({
			/** Where each arm ends: the corner tips of the Stardea glyph's rays. */
			tips: Object.freeze([
				[13.6, 2.4],
				[2.4, 2.4],
				[13.6, 13.6],
				[2.4, 13.6]
			]),
			centre: 8,
			/** A ray: where its dash starts along the arm, and its length (the Stardea glyph's rays). */
			rayStart: 5.94,
			rayLength: 1.98,
			/** An arm of the X: its length from the centre (an X about as wide as the panel's close icon). */
			crossLength: 3.6,
			/** A gap longer than any arm, so one dash shows per arm. */
			gap: 99,
			/** Ray stroke width (glyph units), drawn on a box larger than the icon: about the mode glyph's weight. */
			strokeWidth: 1
		});
		/** The icon fading out and the rays closing into an X (and back). */
		const SUGGEST_RAYS_MORPH = "260ms cubic-bezier(.2,.8,.2,1)";
		/**
		* The dock geometry the host's own queue panel uses (dsh-client-ui-conversation): its inset from the
		* card's sides, and how far it tucks under the card's top edge, so both docks line up the same way.
		*/
		const SUGGEST_DOCK_INSET = "var(--dsh-composer-dock-inset,8px)";
		/** The dock panel's top corners: the host's large radius, as on its queue panel. */
		const SUGGEST_RADIUS = "var(--dsw-radius-lg,12px)";
		/** Length of one Stardea pop/burst; short enough to never delay reading the new ideas. */
		const STARDEA_POP = "420ms cubic-bezier(.2,.8,.2,1) both";
		const css = [
			".dip-root{position:relative;display:inline-flex;align-items:stretch;height:30px;box-sizing:border-box;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:999px;overflow:hidden;user-select:none;",
			"vertical-align:middle;flex:none;background:transparent;color:var(--dsw-alias-label-secondary);transition:border-color .15s}",
			".dip-root[data-armed=\"true\"]{border-color:var(--dsw-alias-state-business-primary)}",
			".dip-btn,.dip-revert,.dip-retry,.dip-iterate,.dip-apply{display:inline-flex;align-items:center;justify-content:center;gap:5px;",
			"height:100%;box-sizing:border-box;border:0;outline:none;background:transparent;color:inherit;cursor:pointer;",
			"font:inherit;font-size:12px;line-height:1;white-space:nowrap;transition:background-color .15s,color .15s}",
			".dip-btn{padding:0 12px}",
			".dip-revert,.dip-retry,.dip-iterate,.dip-apply{padding:0 10px}",
			".dip-btn:hover:not(:disabled),.dip-revert:hover,.dip-retry:hover,.dip-iterate:hover,.dip-apply:hover:not(:disabled){background:" + HOVER_BG + ";color:var(--dsw-alias-label-primary)}",
			".dip-btn:focus-visible,.dip-revert:focus-visible,.dip-retry:focus-visible,.dip-iterate:focus-visible,.dip-apply:focus-visible{box-shadow:" + FOCUS_RING + "}",
			".dip-btn:disabled,.dip-apply:disabled{cursor:default;color:var(--dsw-alias-label-tertiary)}",
			".dip-icon{width:14px;height:14px;flex:none;display:block}",
			".dip-capsule-icon{display:block;flex:none}",
			".dip-btn{position:relative}",
			".dip-rays{position:absolute;left:50%;top:50%;width:22px;height:22px;",
			"transform:translate(-50%,-50%);overflow:visible;pointer-events:none;opacity:0;transition:opacity " + SUGGEST_RAYS_MORPH + "}",
			".dip-ray{stroke-dasharray:" + String(SUGGEST_RAYS.rayLength) + " " + String(SUGGEST_RAYS.gap) + ";stroke-dashoffset:" + String(-SUGGEST_RAYS.rayStart) + ";",
			"transition:stroke-dasharray " + SUGGEST_RAYS_MORPH + ",stroke-dashoffset " + SUGGEST_RAYS_MORPH + "}",
			".dip-root[data-suggest] .dip-rays{opacity:1}",
			".dip-icon{transition:opacity " + SUGGEST_RAYS_MORPH + ",transform " + SUGGEST_RAYS_MORPH + "}",
			".dip-root[data-suggest=\"open\"] .dip-icon{opacity:0;transform:scale(.6)}",
			".dip-root[data-suggest=\"open\"] .dip-ray{stroke-dasharray:" + String(SUGGEST_RAYS.crossLength) + " " + String(SUGGEST_RAYS.gap) + ";stroke-dashoffset:0}",
			".dip-root[data-mode]{touch-action:pan-y;-webkit-touch-callout:none}",
			".dip-slide{position:fixed;z-index:2000;display:flex;box-sizing:border-box;width:" + String(SLIDE_BAR_WIDTH_PX) + "px;",
			"height:" + String(SLIDE.heightPx) + "px;padding:" + String(SLIDE_PAD_PX) + "px;border:" + String(SLIDE.borderPx) + "px solid var(--dsw-alias-border-l2);border-radius:999px;",
			"background:var(--dsw-alias-bg-elevated,var(--dsw-alias-bg-base));box-shadow:" + BUBBLE_SHADOW + ";color:var(--dsw-alias-label-secondary);",
			"font-size:12px;line-height:1;pointer-events:none;user-select:none;animation:dip-slide-in 160ms cubic-bezier(.2,.8,.2,1) both}",
			".dip-slide-thumb{position:absolute;top:" + String(SLIDE_PAD_PX) + "px;bottom:" + String(SLIDE_PAD_PX) + "px;left:" + String(SLIDE_PAD_PX) + "px;",
			"width:" + String(SLIDE.segmentPx) + "px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover);transition:transform 140ms cubic-bezier(.2,.8,.2,1)}",
			".dip-slide-seg{position:relative;flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;",
			"width:" + String(SLIDE.segmentPx) + "px;white-space:nowrap;transition:color .12s}",
			".dip-slide-seg[data-selected=\"true\"]{color:var(--dsw-alias-label-primary);font-weight:500}",
			".dip-slide-icon{width:14px;height:14px;flex:none;display:block}",
			".dip-root[data-busy=\"true\"] .dip-btn{cursor:progress;color:var(--dsw-alias-state-business-primary)}",
			".dip-root[data-busy=\"true\"] .dip-icon[data-mode=\"standard\"]{animation:dip-icon-spin .8s linear infinite}",
			".dip-root[data-busy=\"true\"] .dip-glyph-ink{stroke-dasharray:1;animation:dip-ink-draw " + PEN_WRITE + "}",
			".dip-root[data-busy=\"true\"] .dip-glyph-pen{animation:dip-pen-write " + PEN_WRITE + "}",
			".dip-root[data-busy=\"true\"] .dip-icon[data-mode=\"light\"]{animation:dip-bolt-strike .9s ease-out infinite}",
			".dip-divider{width:1px;align-self:stretch;margin:7px 0;background:var(--dsw-alias-border-l2);pointer-events:none}",
			".dip-bar{position:absolute;left:0;right:0;bottom:var(--dsh-composer-stack-gap,6px);width:fit-content;margin:0 auto;display:flex;align-items:center;gap:8px;",
			"max-width:100%;box-sizing:border-box;padding:5px 10px;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-elevated,var(--dsw-alias-bg-base));",
			"font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);box-shadow:" + BUBBLE_SHADOW + "}",
			".dip-bar[data-state=\"entering\"]{animation:dip-bar-in 200ms cubic-bezier(.2,.8,.2,1) both}",
			".dip-bar[data-state=\"leaving\"]{animation:dip-bar-out 160ms ease-in both;pointer-events:none}",
			".dip-bar[data-kind=\"error\"]{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 50%,transparent);color:var(--dsw-alias-label-primary)}",
			".dip-bar-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".dip-sep{opacity:.4}",
			".dip-bar-retry{display:inline-flex;align-items:center;gap:4px;flex:none;height:22px;padding:0 8px;box-sizing:border-box;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);",
			"font:inherit;font-size:12px;line-height:1;white-space:nowrap;cursor:pointer;outline:none;transition:background-color .15s,color .15s}",
			".dip-bar-retry:hover{background:" + HOVER_BG + ";color:var(--dsw-alias-label-primary)}",
			".dip-bar-retry:focus-visible{box-shadow:" + FOCUS_RING + "}",
			".dip-set-row{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:12px 0}",
			".dip-set-row+.dip-set-row{border-top:.5px solid var(--dsw-alias-border-l2)}",
			".dip-set-text{flex:1;min-width:0}",
			".dip-set-label{font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary)}",
			".dip-set-hint{margin:2px 0 0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}",
			".dip-set-control{flex:none}",
			".dip-set-dedicated{display:grid;gap:10px;padding:0 0 12px}",
			".dip-set-field{display:grid;gap:4px}",
			".dip-set-select,.dip-set-number{height:32px;padding:0 8px;font:inherit;font-size:13px;color:var(--dsw-alias-label-primary);",
			"background:var(--dsw-alias-bg-base);border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md)}",
			".dip-set-number{width:72px}",
			".dip-set-number[aria-invalid=\"true\"]{border-color:var(--dsw-alias-state-error-primary)}",
			".dip-set-error{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-state-error-primary)}",
			".dip-set-link{padding:0;border:0;background:0 0;font:inherit;color:var(--dsw-alias-state-business-primary);cursor:pointer}",
			".dip-set-tip{margin-top:4px}",
			".dip-set-shortcut{text-align:end;font-size:12px;max-width:220px}",
			".dip-set-shortcut-controls{display:flex;gap:6px;align-items:center;justify-content:flex-end;flex-wrap:wrap}",
			".dip-set-shortcut-button{min-height:28px;padding:4px 8px;font:inherit;color:var(--dsw-alias-label-primary);cursor:pointer;",
			"background:var(--dsw-alias-bg-base);border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md)}",
			".dip-set-shortcut-button:hover:not(:disabled){background:" + HOVER_BG + "}",
			".dip-set-shortcut-button:focus-visible{outline:none;box-shadow:" + FOCUS_RING + "}",
			".dip-set-shortcut-button:disabled{cursor:default;color:var(--dsw-alias-label-tertiary)}",
			".dip-onboard{position:absolute;right:8px;bottom:var(--dsh-composer-stack-gap,6px);z-index:1;width:300px;",
			"max-width:calc(100% - 2 * 8px);box-sizing:border-box;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;",
			"background:var(--dsw-alias-bg-elevated,var(--dsw-alias-bg-base));box-shadow:" + BUBBLE_SHADOW + ";",
			"color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;animation:dip-bar-in 200ms cubic-bezier(.2,.8,.2,1) both}",
			".dip-onboard *{box-sizing:border-box}",
			".dip-onboard-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}",
			".dip-onboard-title{margin:0;font-size:13px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary)}",
			".dip-onboard-close{flex:none;display:grid;place-items:center;width:20px;height:20px;padding:0;border:0;border-radius:999px;outline:none;",
			"background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}",
			".dip-onboard-close:hover{background:" + HOVER_BG + ";color:var(--dsw-alias-label-primary)}",
			".dip-onboard-close-icon{display:block}",
			".dip-onboard-text{margin:6px 0 0}",
			".dip-onboard-note{color:var(--dsw-alias-label-tertiary)}",
			".dip-onboard-modes{margin:6px 0 0;padding:0;list-style:none;display:grid;gap:2px}",
			".dip-onboard-mode{display:flex;align-items:flex-start;gap:8px;padding:4px 6px;border-radius:var(--dsw-radius-md,6px)}",
			".dip-onboard-mode[data-active=\"true\"]{background:" + HOVER_BG + ";color:var(--dsw-alias-label-primary)}",
			".dip-onboard-icon{flex:none;display:block;width:16px;height:16px;margin-top:1px;color:var(--dsw-alias-label-primary)}",
			".dip-onboard-desc{flex:1;min-width:0}",
			".dip-onboard-tag{display:inline-block;margin-left:6px;padding:0 6px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;",
			"font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}",
			".dip-onboard-foot{display:flex;justify-content:flex-end;margin-top:10px}",
			".dip-onboard-ok{height:26px;padding:0 12px;border:0;border-radius:999px;outline:none;background:" + PRIMARY_FILL + ";color:" + PRIMARY_LABEL + ";",
			"font:inherit;font-size:12px;font-weight:500;line-height:1;cursor:pointer}",
			".dip-onboard-ok:hover{background:var(--dsw-alias-button-primary-hover," + PRIMARY_FILL + ")}",
			".dip-onboard-close:focus-visible,.dip-onboard-ok:focus-visible{box-shadow:" + FOCUS_RING + "}",
			".dip-suggest{position:relative;flex:none;box-sizing:border-box;align-self:center;",
			"width:calc(100% - 2 * var(--dsh-composer-side-clearance,16px) - 2 * " + SUGGEST_DOCK_INSET + ");",
			"max-width:calc(var(--dsh-composer-card-max-width,100%) - 2 * " + SUGGEST_DOCK_INSET + ");",
			"margin:0 auto calc(0px - var(--dsh-composer-stack-gap,6px) - 3px);",
			"max-height:min(40vh,360px);display:flex;flex-direction:column;padding:10px 10px calc(10px + 3px);",
			"border:.5px solid var(--dsw-alias-border-l1,var(--dsw-alias-border-l2));border-bottom:none;border-radius:" + SUGGEST_RADIUS + " " + SUGGEST_RADIUS + " 0 0;",
			"background:var(--dsw-specific-menu,var(--dsw-alias-bg-elevated,var(--dsw-alias-bg-base)));",
			"color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;animation:dip-bar-in 200ms cubic-bezier(.2,.8,.2,1) both}",
			".dip-suggest *{box-sizing:border-box}",
			".dip-suggest-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 2px 8px 4px}",
			".dip-suggest-title{margin:0;font-size:12px;font-weight:500;line-height:18px;color:var(--dsw-alias-label-tertiary)}",
			".dip-suggest-list{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;margin:0;padding:0;list-style:none;",
			"display:grid;grid-template-columns:repeat(" + String(2) + ",minmax(0,1fr));gap:8px}",
			"@container (max-width:420px){.dip-suggest-list{grid-template-columns:minmax(0,1fr)}}",
			".dip-suggest{container-type:inline-size}",
			".dip-suggest-item{display:flex;align-items:flex-start;width:100%;height:100%;min-height:64px;padding:10px 12px;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg,12px);outline:none;background:var(--dsw-alias-bg-base);",
			"color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;overflow-wrap:anywhere;cursor:pointer;",
			"transition:background-color .12s,border-color .12s}",
			".dip-suggest-item:hover{background:" + HOVER_BG + ";border-color:var(--dsw-alias-border-l4,var(--dsw-alias-border-l2))}",
			".dip-suggest-item:focus-visible{box-shadow:" + FOCUS_RING + "}",
			".dip-suggest-foot{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0 0 4px}",
			".dip-suggest-note{margin:0;min-width:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}",
			".dip-suggest-note[data-kind=\"error\"]{color:var(--dsw-alias-state-error-primary)}",
			".dip-suggest-item[data-loading=\"true\"]{cursor:progress;background:" + HOVER_BG + ";border-style:dashed;animation:dip-suggest-pulse 1.2s ease-in-out infinite}",
			"@keyframes dip-suggest-pulse{0%,100%{opacity:.55}50%{opacity:1}}",
			".dip-ask{display:flex;justify-content:center;padding:6px calc(var(--dsh-composer-side-clearance,16px) + 16px) 10px}",
			".dip-ask-card{width:100%;max-width:var(--dsh-chat-content-width,100%);max-height:min(60vh,520px);display:flex;flex-direction:column;",
			"box-sizing:border-box;overflow:hidden;outline:none;border-radius:var(--dsw-radius-xl,16px);background:var(--dsw-specific-input-major,var(--dsw-alias-bg-elevated,var(--dsw-alias-bg-base)));box-shadow:var(--dsw-elevation-panel,var(--dsw-shadow-lv3,0 4px 14px rgba(0,0,0,.18)));",
			"color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px}",
			".dip-ask-card *{box-sizing:border-box}",
			".dip-ask-head{flex:none;display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:16px 16px 8px 20px}",
			".dip-ask-title{margin:0;font-size:15px;font-weight:500;line-height:22px}",
			".dip-ask-close{flex:none;display:grid;place-items:center;width:24px;height:24px;padding:0;border:0;border-radius:999px;outline:none;",
			"background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}",
			".dip-ask-close:hover{background:" + HOVER_BG + ";color:var(--dsw-alias-label-primary)}",
			".dip-ask-close-icon{display:block}",
			".dip-ask-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:12px;padding:0 20px 4px}",
			".dip-ask-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}",
			".dip-ask-original{flex:none;max-height:110px;overflow-y:auto;margin-top:-8px;padding:8px 12px;white-space:pre-wrap;overflow-wrap:anywhere;",
			"font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-base);",
			"border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);outline:none}",
			".dip-ask-q{flex:none;display:flex;flex-direction:column;gap:6px;padding-top:12px;border-top:.5px solid var(--dsw-alias-border-l2)}",
			".dip-ask-q-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}",
			".dip-ask-q-text{margin:0;flex:1;min-width:0;font-weight:500;overflow-wrap:anywhere}",
			".dip-ideas{display:flex;flex-direction:column;gap:1px}",
			".dip-idea{display:flex;align-items:flex-start;gap:8px;padding:6px 8px;border-radius:var(--dsw-radius-md);cursor:pointer;transition:background-color .12s}",
			".dip-idea:hover{background:" + HOVER_BG + "}",
			".dip-idea-check{flex:none;width:14px;height:14px;margin:4px 0 0;accent-color:var(--dsw-alias-state-business-primary);cursor:pointer}",
			".dip-idea-text{flex:1;min-width:0;overflow-wrap:anywhere}",
			".dip-idea-source{flex:none;padding:0 6px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;",
			"font-size:11px;line-height:18px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}",
			".dip-ask-error{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}",
			".dip-ask-error[data-kind=\"error\"]{color:var(--dsw-alias-state-error-primary)}",
			".dip-ask-own{display:block;width:100%;min-height:44px;resize:vertical;padding:8px 12px;font:inherit;font-size:14px;line-height:22px;",
			"color:var(--dsw-alias-label-primary);caret-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-bg-base);",
			"border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);outline:none}",
			".dip-ask-own::placeholder{color:var(--dsw-alias-label-tertiary)}",
			".dip-ask-own:focus{border-color:var(--dsw-alias-state-business-primary)}",
			".dip-ask-foot{flex:none;display:flex;justify-content:flex-end;gap:8px;padding:10px 16px 14px}",
			".dip-ask-btn{height:30px;padding:0 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;outline:none;",
			"background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:1;cursor:pointer;transition:background-color .15s,color .15s}",
			".dip-ask-skip:hover{background:" + HOVER_BG + ";color:var(--dsw-alias-label-primary)}",
			".dip-ask-submit{border-color:transparent;background:" + PRIMARY_FILL + ";color:" + PRIMARY_LABEL + ";font-weight:500}",
			".dip-ask-submit:hover{background:var(--dsw-alias-button-primary-hover," + PRIMARY_FILL + ")}",
			".dip-ask-close:focus-visible,.dip-ask-btn:focus-visible,.dip-stardea:focus-visible{box-shadow:" + FOCUS_RING + "}",
			".dip-ask-original:focus-visible,.dip-idea-check:focus-visible,.dip-ask-card:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}",
			".dip-ask-card:focus-visible{outline-offset:-2px}",
			".dip-stardea{flex:none;display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 10px 0 8px;box-sizing:border-box;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:999px;outline:none;background:transparent;",
			"color:var(--dsw-alias-state-business-primary);font:inherit;font-size:12px;line-height:1;white-space:nowrap;cursor:pointer;transition:background-color .15s}",
			".dip-stardea:hover:not(:disabled){background:" + HOVER_BG + "}",
			".dip-stardea:disabled{cursor:progress}",
			".dip-stardea-glyph{width:16px;height:16px;flex:none;display:block;overflow:visible}",
			".dip-stardea-star,.dip-stardea-rays{transform-origin:8px 8px}",
			".dip-stardea-glyph[data-pop=\"true\"] .dip-stardea-star{animation:dip-stardea-pop " + STARDEA_POP + "}",
			".dip-stardea-glyph[data-pop=\"true\"] .dip-stardea-rays{animation:dip-stardea-burst " + STARDEA_POP + "}",
			".dip-stardea[data-busy=\"true\"] .dip-stardea-glyph{animation:dip-icon-spin .8s linear infinite}",
			"@keyframes dip-icon-spin{to{transform:rotate(360deg)}}",
			"@keyframes dip-pen-write{0%{transform:translate(-4.5px,.6px)}18%{transform:translate(-3.5px,0)}36%{transform:translate(-2.3px,.6px)}",
			"54%{transform:translate(-1.2px,.1px)}72%,86%{transform:translate(0,0)}100%{transform:translate(-4.5px,.6px)}}",
			"@keyframes dip-ink-draw{0%{stroke-dashoffset:1;opacity:1}72%{stroke-dashoffset:0;opacity:1}86%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}",
			"@keyframes dip-bolt-strike{0%{opacity:.35;transform:scale(.9)}6%{opacity:1;transform:scale(1.18)}",
			"12%{opacity:.3;transform:scale(1)}18%{opacity:1;transform:scale(1.1)}40%{opacity:1;transform:scale(1)}100%{opacity:.35;transform:scale(.9)}}",
			"@keyframes dip-slide-in{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}",
			"@keyframes dip-bar-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}",
			"@keyframes dip-bar-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(6px)}}",
			"@keyframes dip-stardea-pop{0%{transform:scale(.6)}45%{transform:scale(1.3)}100%{transform:scale(1)}}",
			"@keyframes dip-stardea-burst{0%{opacity:0;transform:scale(.4)}45%{opacity:1;transform:scale(1.35)}100%{opacity:1;transform:scale(1)}}",
			"@media (prefers-reduced-motion: reduce){",
			".dip-icon,.dip-slide,.dip-slide-thumb,.dip-slide-seg,.dip-btn,.dip-revert,.dip-retry,.dip-iterate,.dip-apply,.dip-bar,.dip-bar-retry,.dip-idea,.dip-ask-btn,.dip-stardea,.dip-onboard,",
			".dip-root,.dip-rays,.dip-ray,.dip-suggest,.dip-suggest-item,.dip-suggest-item[data-loading=\"true\"],",
			".dip-stardea-glyph,.dip-stardea-star,.dip-stardea-rays,.dip-glyph-pen,.dip-glyph-ink{animation:none!important;transition-duration:.01ms!important}",
			"}"
		].join("\n");
		//#endregion
		//#region src/client/components.ts
		/**
		* The visible pieces: the composer button (star, or Revert | Retry after a refine), the
		* status bar, and the follow-up panel that takes the composer seat while questions are open.
		*
		* @module dsh-smart-prompt/client/components
		*/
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
		const keepComposerFocus = (event) => {
			event.preventDefault();
		};
		/**
		* Stroke paths (12x12 grid) for the small line glyphs: a back-arrow for Revert, a circular
		* arrow for Retry, a double chevron up for Iterate (one more pass), a cross for closing the
		* follow-up panel.
		*/
		const STROKE_ICON_PATH = {
			revert: "M4.6 2.2L1.8 5L4.6 7.8M1.8 5H7.4A3 3 0 0 1 7.4 11H5.2",
			retry: "M10.2 6A4.2 4.2 0 1 1 8.6 2.7M8.9 0.9L9.2 3.2L6.9 3.6",
			iterate: "M2.8 6.2L6 3L9.2 6.2M2.8 9.6L6 6.4L9.2 9.6",
			close: "M3 3L9 9M9 3L3 9",
			apply: "M2.5 6L5 8.5L9.5 4"
		};
		/** Small stroke glyph that inherits the label colour (capsule halves, panel close). */
		function StrokeIcon(className, kind) {
			return react.default.createElement("svg", {
				className,
				viewBox: "0 0 12 12",
				width: "12",
				height: "12",
				"aria-hidden": "true",
				focusable: "false"
			}, react.default.createElement("path", {
				d: STROKE_ICON_PATH[kind],
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1.4",
				strokeLinecap: "round",
				strokeLinejoin: "round"
			}));
		}
		/**
		* One labelled capsule button (Revert, Retry, Iterate, or the failure bubble's Retry). Every one
		* keeps the composer's focus on press.
		*/
		function capsuleButton(className, icon, title, label, onClick, disabled) {
			return react.default.createElement("button", {
				type: "button",
				className,
				title,
				disabled,
				onMouseDown: keepComposerFocus,
				onClick
			}, StrokeIcon("dip-capsule-icon", icon), label);
		}
		/** Four-point sparkle outline on a 16x16 grid, centred on (8, 8); the Stardea glyph reuses it. */
		const SPARKLE_PATH = "M8 1.2l1.35 3.9a2 2 0 001.25 1.25l3.9 1.35-3.9 1.35a2 2 0 00-1.25 1.25L8 14.8l-1.35-3.9a2 2 0 00-1.25-1.25L1.5 8.3l3.9-1.35A2 2 0 006.65 5.7L8 1.2z";
		/** Short burst rays (16x16 grid) on the diagonals between the Stardea star's four points. */
		const STARDEA_RAYS_PATH = "M12.2 3.8L13.6 2.4M3.8 3.8L2.4 2.4M12.2 12.2L13.6 13.6M3.8 12.2L2.4 13.6";
		/** Shrinks the composer sparkle about its centre so the rays fit around it. */
		const STARDEA_STAR_TRANSFORM = "translate(8 8) scale(.68) translate(-8 -8)";
		/**
		* The Stardea glyph: a four-point star with burst rays. `pops` counts clicks: a new count
		* remounts the svg, which replays the pop/burst animation in styles.ts once per click.
		* Shared by the follow-up panel's Stardea buttons and the composer star's next-step face.
		* The star sits in its own group because the animation's CSS transform would otherwise
		* replace the path's shrinking transform.
		*/
		function StardeaGlyph(pops) {
			return react.default.createElement("svg", {
				key: pops,
				className: "dip-stardea-glyph",
				viewBox: "0 0 16 16",
				"data-pop": pops > 0 ? "true" : "false",
				"aria-hidden": "true",
				focusable: "false"
			}, react.default.createElement("g", { className: "dip-stardea-star" }, react.default.createElement("path", {
				d: SPARKLE_PATH,
				transform: STARDEA_STAR_TRANSFORM,
				fill: "currentColor"
			})), react.default.createElement("path", {
				className: "dip-stardea-rays",
				d: STARDEA_RAYS_PATH,
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1.4",
				strokeLinecap: "round"
			}));
		}
		/** Stroke width of the outlined glyph parts (16x16 grid), as heavy as the filled parts read at 14px. */
		const GLYPH_STROKE_WIDTH = "1.2";
		/**
		* The star's glyph per mode, on the same 16x16 grid as the sparkle (user decision):
		* - standard: the original sparkle, unchanged.
		* - detailed: the sparkle stretched into a pen, its lower point on the end of the last
		*   (handwritten) line of a page.
		* - light: a lightning bolt.
		*/
		const MODE_GLYPH = {
			standard: [{
				d: SPARKLE_PATH,
				paint: "fill"
			}],
			detailed: [
				{
					d: "M8.5 9.6V2.5H1.5v12h7v-1.6M3.5 5.5h3M3.5 8h3M3.5 10.5h2.2",
					paint: "stroke"
				},
				{
					d: "M3.5 12.6c.8-.7 1.5.6 2.3 0s1.2-.4 1.9-.4",
					paint: "stroke",
					className: "dip-glyph-ink",
					pathLength: "1"
				},
				{
					d: SPARKLE_PATH,
					paint: "fill",
					transform: "translate(11.41 7.94) rotate(40) scale(.42 .78) translate(-8 -8)",
					groupClassName: "dip-glyph-pen"
				}
			],
			light: [{
				d: "M9.6 1.2L3.2 9.2h4.1l-1 5.6 6.5-8.1H8.6l1-5.5z",
				paint: "fill"
			}]
		};
		/**
		* The glyph of one mode in the text colour, so it follows the host theme: the composer star and
		* the first-use window's mode list draw the same icons.
		*
		* @param className - the svg's class.
		* @param mode - whose glyph.
		*/
		function ModeIcon(className, mode) {
			return react.default.createElement("svg", {
				className,
				viewBox: "0 0 16 16",
				"data-mode": mode,
				"aria-hidden": "true",
				focusable: "false"
			}, ...MODE_GLYPH[mode].map((part, index) => {
				const shape = {
					d: part.d,
					transform: part.transform,
					className: part.className,
					pathLength: part.pathLength
				};
				const path = react.default.createElement("path", part.paint === "fill" ? {
					key: index,
					...shape,
					fill: "currentColor"
				} : {
					key: index,
					...shape,
					fill: "none",
					stroke: "currentColor",
					strokeWidth: GLYPH_STROKE_WIDTH,
					strokeLinecap: "round",
					strokeLinejoin: "round"
				});
				return part.groupClassName !== void 0 ? react.default.createElement("g", {
					key: index,
					className: part.groupClassName
				}, path) : path;
			}));
		}
		/** Read the live draft, preferring the injected hook and falling back to a snapshot prop. */
		function readDraft(props) {
			if (typeof props.useInput === "function") {
				const value = props.useInput((state) => {
					const s = state;
					return s !== null && s !== void 0 && typeof s.draft === "string" ? s.draft : "";
				});
				if (typeof value === "string") return value;
			}
			const fallback = props.input !== void 0 ? props.input.draft : void 0;
			return typeof fallback === "string" ? fallback : "";
		}
		/** Stable empty list: a selector must not return a fresh array on every read. */
		const NO_ATTACHMENTS = Object.freeze([]);
		/** Read the composer's ordered attachment ids (empty on hosts whose input state has none). */
		function readAttachmentIds(props) {
			if (typeof props.useInput !== "function") return NO_ATTACHMENTS;
			const value = props.useInput((state) => {
				const ids = state?.attachmentIds;
				return Array.isArray(ids) ? ids : NO_ATTACHMENTS;
			});
			return Array.isArray(value) ? value : NO_ATTACHMENTS;
		}
		/**
		* The Stardea rays the star wears on an empty composer, one arm per corner (styles.ts shows a short
		* dash of each as a ray, or a long one as an arm of the X while the suggestions are open).
		*/
		function SuggestRays() {
			const { centre, tips, strokeWidth } = SUGGEST_RAYS;
			return react.default.createElement("svg", {
				className: "dip-rays",
				viewBox: "0 0 16 16",
				"aria-hidden": "true",
				focusable: "false"
			}, ...tips.map(([x, y], index) => react.default.createElement("path", {
				key: index,
				className: "dip-ray",
				d: "M" + String(centre) + " " + String(centre) + "L" + String(x) + " " + String(y),
				fill: "none",
				stroke: "currentColor",
				strokeWidth: String(strokeWidth),
				strokeLinecap: "round"
			})));
		}
		/** Without the lifecycle hook nothing is known, and the host decides (it refuses an empty session). */
		const ACTIVITY_UNKNOWN = Object.freeze({
			running: false,
			blank: false
		});
		/** Placement of a pending submission that becomes the next turn (not one queued behind or steering a running turn). */
		const SUBMISSION_IN_TRANSCRIPT = "transcript";
		/**
		* A sent message the host accepted but whose turn has not been observed yet. The composer clears on
		* acceptance while `running` arrives later on a separate status stream; without this the star would
		* show the empty-composer (suggest) state for that gap after every send (user bug report).
		*/
		function hasSubmissionInFlight(state) {
			const pending = state?.pendingSubmissions;
			return Array.isArray(pending) && pending.some((item) => item?.placement === SUBMISSION_IN_TRANSCRIPT);
		}
		/** Read the agent's activity from the injected session hook (primitive selectors, so no new object per read). */
		function readActivity(props) {
			if (typeof props.useSession !== "function") return ACTIVITY_UNKNOWN;
			const running = props.useSession((state) => state?.running === true);
			const sending = props.useSession(hasSubmissionInFlight);
			const blank = props.useSession((state) => state?.blank === true);
			return {
				running: running === true || sending === true,
				blank: blank === true
			};
		}
		/** Force a re-render whenever this session's store entry changes. */
		function useSessionState(sessionId) {
			const [version, setVersion] = react.default.useState(0);
			react.default.useLayoutEffect(() => {
				if (sessionId === void 0) return void 0;
				return subscribe(sessionId, () => {
					setVersion((v) => v + 1);
				});
			}, [sessionId]);
			return version;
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
		function ImproveButton(props) {
			const t = props.t;
			const sessionId = props.sessionId;
			useSessionState(sessionId);
			const modeState = useModeState();
			const slide = useModeSlide();
			const draft = readDraft(props);
			const attachmentIds = readAttachmentIds(props);
			const rawRevision = props.useInput?.((input) => input?.draftRev);
			const revision = typeof rawRevision === "number" ? rawRevision : void 0;
			const inputPhase = props.useInput?.((input) => input?.phase) ?? props.input?.phase;
			const frozen = inputPhase === "adjudicating" || inputPhase === "submitting" || inputPhase === "sending";
			const split = splitCommand(draft);
			const commandOnly = split.command !== "" && split.body === "";
			const blocked = split.body === "";
			const state = sessionId !== void 0 ? storeFor(sessionId) : null;
			const busy = state !== null && state.phase === "busy";
			const activity = readActivity(props);
			const suggestMode = !busy && draft.trim() === "";
			const actions = props.inputActions ?? null;
			const pending = state?.phase === "pending";
			const conflict = pending && !draftMatches(state.baseline, draft, revision, attachmentIds, actions);
			react.default.useLayoutEffect(() => {
				if (state === null) return void 0;
				state.actions = actions;
				state.attachmentIds = attachmentIds;
				state.serialize = props.serializeAttachments ?? null;
				return () => {
					if (state.actions !== actions) return;
					state.actions = null;
					state.attachmentIds = NO_ATTACHMENTS;
					state.serialize = null;
				};
			}, [
				state,
				actions,
				attachmentIds,
				props.serializeAttachments
			]);
			react.default.useLayoutEffect(() => {
				if (pending && !conflict && !frozen && sessionId !== void 0 && actions !== null) applyRefine(sessionId, draft, revision, actions);
			}, [
				pending,
				conflict,
				frozen,
				sessionId,
				actions,
				draft,
				revision,
				attachmentIds
			]);
			const noReplyYet = activity.blank || activity.running;
			const isDisabled = pending || !busy && (suggestMode ? actions === null || noReplyYet : blocked || actions === null);
			const onClick = react.default.useCallback((event) => {
				if (event !== void 0 && slide.endsSlide(event)) return;
				if (isDisabled) return;
				dismissOnboarding();
				if (sessionId === void 0 || actions === null) return;
				if (storeFor(sessionId).phase === "busy") {
					cancelRefine(sessionId, t);
					return;
				}
				if (draft.trim() === "") {
					clickSuggest(sessionId, t);
					return;
				}
				runImprove(sessionId, draft, draftBaseline(draft, revision, attachmentIds, actions), t);
			}, [
				sessionId,
				actions,
				draft,
				revision,
				attachmentIds,
				t,
				slide.endsSlide,
				isDisabled
			]);
			const suggestOpen = state !== null && state.suggest.open;
			react.default.useEffect(() => {
				if (sessionId !== void 0) closeOnEdit(sessionId, draft);
			}, [
				sessionId,
				draft,
				suggestOpen
			]);
			react.default.useEffect(() => {
				if (sessionId !== void 0) doubtSuggestions(sessionId);
			}, [sessionId]);
			const draftNow = react.default.useRef(draft);
			draftNow.current = draft;
			const auto = modeState.autoSuggest && !activity.blank;
			react.default.useEffect(() => {
				if (sessionId === void 0 || !auto || activity.running) return;
				autoSuggest(sessionId, () => draftNow.current, t);
			}, [
				sessionId,
				auto,
				activity.running,
				t
			]);
			react.default.useEffect(() => {
				if (sessionId !== void 0 && activity.running) retireSuggestions(sessionId);
			}, [sessionId, activity.running]);
			const action = busy ? t("buttonTitleBusy") : suggestMode ? noReplyYet ? t("suggestWaitTitle") : suggestOpen ? t("suggestCloseTitle") : t("suggestTitle") : commandOnly ? t("commandOnlyTitle") : split.command !== "" ? t("buttonTitleCommand") : t("buttonTitle");
			const title = modeState.switchable ? action + "\n" + t("starDragHint") : action;
			const refined = state !== null && !busy && (state.phase === "done" && state.enhanced !== "" && draft === state.enhanced || sessionId !== void 0 && failedIterate(sessionId) && draft === state.backup);
			const starSwitchable = modeState.switchable && !refined && !pending;
			react.default.useEffect(() => {
				if (starSwitchable) claimOnboarding();
			}, [starSwitchable]);
			const rootRef = react.default.useRef(null);
			useRefineShortcut(onClick, modeState.refineShortcut, !refined && !isDisabled, rootRef);
			const onRevert = react.default.useCallback(() => {
				if (sessionId === void 0) return;
				revertRefine(sessionId, actions);
			}, [sessionId, actions]);
			const onRetry = react.default.useCallback(() => {
				if (sessionId === void 0 || actions === null) return;
				retryRefine(sessionId, t, draftBaseline(draft, revision, attachmentIds, actions));
			}, [
				sessionId,
				actions,
				draft,
				revision,
				attachmentIds,
				t
			]);
			const onIterate = react.default.useCallback(() => {
				if (sessionId === void 0 || actions === null) return;
				iterateRefine(sessionId, draftBaseline(draft, revision, attachmentIds, actions), t);
			}, [
				sessionId,
				actions,
				draft,
				revision,
				attachmentIds,
				t
			]);
			if (conflict && sessionId !== void 0) return react.default.createElement("div", {
				className: "dip-root",
				role: "group",
				"aria-label": t("pendingResult")
			}, capsuleButton("dip-apply", "apply", t("applyResultHint"), t("applyResult"), () => {
				if (actions !== null && !frozen) applyRefine(sessionId, draft, revision, actions, true);
			}, actions === null || frozen), react.default.createElement("span", {
				className: "dip-divider",
				"aria-hidden": "true"
			}), capsuleButton("dip-revert", "close", t("discardResultHint"), t("discardResult"), () => {
				if (storeFor(sessionId).phase === "pending") clear(sessionId);
			}));
			if (refined) return react.default.createElement("div", {
				className: "dip-root",
				"data-refined": "true",
				role: "group"
			}, capsuleButton("dip-revert", "revert", t("revertTitle"), t("revert"), onRevert), react.default.createElement("span", {
				className: "dip-divider",
				"aria-hidden": "true"
			}), capsuleButton("dip-retry", "retry", t("retryTitle"), t("retry"), onRetry), react.default.createElement("span", {
				className: "dip-divider",
				"aria-hidden": "true"
			}), capsuleButton("dip-iterate", "iterate", t("iterateTitle"), t("iterate"), onIterate));
			return react.default.createElement("div", {
				ref: rootRef,
				className: "dip-root",
				"data-busy": busy ? "true" : "false",
				"data-mode": modeState.mode,
				"data-suggest": suggestMode && !isDisabled ? suggestOpen ? "open" : "ready" : void 0,
				"data-armed": !suggestMode && !isDisabled ? "true" : void 0,
				...slide.handlers
			}, react.default.createElement("button", {
				type: "button",
				className: "dip-btn",
				onMouseDown: keepComposerFocus,
				disabled: isDisabled,
				"aria-label": suggestMode ? t("suggestAria") : t("buttonAria"),
				"aria-expanded": suggestMode ? suggestOpen : void 0,
				"data-mode": modeState.mode,
				title,
				onClick
			}, ModeIcon("dip-icon", modeState.mode), SuggestRays()), slide.bar !== null ? SlideBar({
				view: slide.bar,
				t
			}) : null);
		}
		/**
		* The mode bar's segment names: shorter than the settings page's mode names (user decision), so
		* each fits its segment.
		*/
		const SLIDE_LABEL = Object.freeze({
			detailed: "slideDetailed",
			standard: "slideStandard",
			light: "slideLight"
		});
		/** Host module that draws the mode bar into the page body. */
		const REACT_DOM_MODULE = "react-dom";
		/** ReactDOM's createPortal; null on a host that does not serve it, where the bar is not drawn. */
		function loadCreatePortal() {
			const mod = hostModule(REACT_DOM_MODULE);
			return typeof mod?.createPortal === "function" ? mod.createPortal : null;
		}
		/**
		* The mode bar a press on the star opens: a capsule with one segment per mode, icon and name,
		* and a thumb on the selected one. It is drawn into the page body at a fixed position above the
		* star (mode.ts places it), so it covers the page without taking or moving any layout, and the
		* composer's overflow cannot clip it. The host's theme tokens are set on the body, so it still
		* follows the theme. It takes no pointer input: the star keeps the pointer while it is open.
		* Without a page body or ReactDOM nothing is drawn; the slide still picks the mode on release.
		*/
		function SlideBar(props) {
			const { view, t } = props;
			const createPortal = loadCreatePortal();
			if (createPortal === null || typeof document === "undefined" || document.body === null || document.body === void 0) return null;
			const index = MODE_ORDER.indexOf(view.selected);
			return createPortal(react.default.createElement("div", {
				className: "dip-slide",
				role: "listbox",
				"aria-label": t("settingsMode"),
				style: {
					left: view.left,
					bottom: view.bottom,
					transformOrigin: String(view.originX) + "px 100%"
				}
			}, react.default.createElement("span", {
				className: "dip-slide-thumb",
				"aria-hidden": "true",
				style: { transform: "translateX(" + String(index * SLIDE.segmentPx) + "px)" }
			}), ...MODE_ORDER.map((mode) => react.default.createElement("span", {
				key: mode,
				className: "dip-slide-seg",
				role: "option",
				"data-mode": mode,
				"data-selected": mode === view.selected ? "true" : "false",
				"aria-selected": mode === view.selected
			}, ModeIcon("dip-slide-icon", mode), react.default.createElement("span", { className: "dip-slide-label" }, t(SLIDE_LABEL[mode]))))), document.body);
		}
		/**
		* Clicks inside the overlay must not reach the composer card around its anchor, whose own click
		* handler (workspace trigger) would also fire.
		*/
		const keepInOverlay = (event) => {
			event.stopPropagation();
		};
		/**
		* The first-use window: a small card floating above the composer, by the star, that explains the
		* press-and-slide and what each mode does. Open once per browser (see onboarding.ts); it takes no
		* focus and no composer space, so typing carries on while it shows. The active mode's row is
		* highlighted, so a slide tried while reading it shows its effect here too.
		*/
		function OnboardingWindow(props) {
			const { t } = props;
			const open = useOnboardingOpen();
			const { mode } = useModeState();
			const titleId = react.default.useId();
			if (!open) return null;
			return react.default.createElement("div", {
				className: "dip-onboard",
				role: "dialog",
				"aria-labelledby": titleId,
				onClick: keepInOverlay
			}, react.default.createElement("div", { className: "dip-onboard-head" }, react.default.createElement("p", {
				id: titleId,
				className: "dip-onboard-title"
			}, t("onboardingTitle")), react.default.createElement("button", {
				type: "button",
				className: "dip-onboard-close",
				"aria-label": t("onboardingClose"),
				title: t("onboardingClose"),
				onMouseDown: keepComposerFocus,
				onClick: dismissOnboarding
			}, StrokeIcon("dip-onboard-close-icon", "close"))), react.default.createElement("p", { className: "dip-onboard-text" }, t("onboardingDrag")), react.default.createElement("ul", { className: "dip-onboard-modes" }, ...MODE_ORDER.map((value) => react.default.createElement("li", {
				key: value,
				className: "dip-onboard-mode",
				"data-mode": value,
				"data-active": value === mode ? "true" : "false"
			}, ModeIcon("dip-onboard-icon", value), react.default.createElement("span", { className: "dip-onboard-desc" }, t(MODE_COPY[value].hint), value === "standard" ? react.default.createElement("span", { className: "dip-onboard-tag" }, t("onboardingDefault")) : null)))), react.default.createElement("p", { className: "dip-onboard-text dip-onboard-note" }, t("onboardingSettings")), react.default.createElement("div", { className: "dip-onboard-foot" }, react.default.createElement("button", {
				type: "button",
				className: "dip-onboard-ok",
				onMouseDown: keepComposerFocus,
				onClick: dismissOnboarding
			}, t("onboardingDismiss"))));
		}
		/**
		* The Stardea button at the foot of the suggestions panel: the only control that asks for more
		* (user decision). Its glyph pops on every click and turns while the new row is on its way.
		*/
		function MoreSuggestionsButton(props) {
			const { busy, t } = props;
			const [pops, setPops] = react.default.useState(0);
			return react.default.createElement("button", {
				type: "button",
				className: "dip-stardea dip-suggest-more",
				"aria-label": t("suggestMoreTitle"),
				title: t("suggestMoreTitle"),
				"data-busy": busy ? "true" : "false",
				disabled: busy,
				onMouseDown: keepComposerFocus,
				onClick: () => {
					setPops((count) => count + 1);
					props.onClick();
				}
			}, StardeaGlyph(pops), react.default.createElement("span", { className: "dip-stardea-label" }, t("suggestMore")));
		}
		/**
		* The next-step suggestions panel, in the composer above its card (the dock slot), spanning its
		* width, so it pushes the transcript up rather than covering it. Suggestions are cards, two per
		* row; the Stardea button at its foot adds a row below. A card writes its sentence into the
		* composer and closes the panel. Closing keeps the suggestions.
		*/
		function SuggestPopover(props) {
			const { sessionId, t } = props;
			useSessionState(sessionId);
			const titleId = react.default.useId();
			if (sessionId === void 0) return null;
			const state = storeFor(sessionId);
			const suggest = state.suggest;
			if (!suggest.open) return null;
			const loading = suggest.generating;
			const note = suggest.error !== null ? react.default.createElement("p", {
				className: "dip-suggest-note",
				"data-kind": "error",
				role: "alert"
			}, suggest.error) : react.default.createElement("p", {
				className: "dip-suggest-note",
				role: "status"
			}, loading ? t("suggestLoading") : t("suggestMoreHint"));
			const footer = react.default.createElement("div", { className: "dip-suggest-foot" }, note, react.default.createElement(MoreSuggestionsButton, {
				busy: suggest.controller !== null,
				t,
				onClick: () => {
					requestMoreSuggestions(sessionId, t);
				}
			}));
			return react.default.createElement("div", {
				className: "dip-suggest",
				role: "dialog",
				"aria-labelledby": titleId,
				"aria-busy": loading,
				onClick: keepInOverlay
			}, react.default.createElement("div", { className: "dip-suggest-head" }, react.default.createElement("p", {
				id: titleId,
				className: "dip-suggest-title"
			}, t("suggestTitleHead")), react.default.createElement("button", {
				type: "button",
				className: "dip-onboard-close",
				"aria-label": t("suggestClose"),
				title: t("suggestClose"),
				onMouseDown: keepComposerFocus,
				onClick: () => {
					dismissSuggest(sessionId);
				}
			}, StrokeIcon("dip-onboard-close-icon", "close"))), react.default.createElement("ul", { className: "dip-suggest-list" }, ...(suggest.current ? suggest.suggestions : []).map((text) => react.default.createElement("li", { key: text }, react.default.createElement("button", {
				type: "button",
				className: "dip-suggest-item",
				onMouseDown: keepComposerFocus,
				onClick: () => {
					pickSuggestion(sessionId, text, state.actions);
				}
			}, text))), ...loading ? Array.from({ length: 2 }, (_unused, index) => react.default.createElement("li", {
				key: "loading-" + String(index),
				"aria-hidden": "true"
			}, react.default.createElement("div", {
				className: "dip-suggest-item",
				"data-loading": "true"
			}))) : []), footer);
		}
		/** Token use as `input(cached) - output`, e.g. `1200(3400) - 560`, in plain integers. */
		function tokenReport(usage) {
			return String(usage.input) + "(" + String(usage.cached) + ") - " + String(usage.output);
		}
		const EFFORT_FALLBACK_COPY = {
			"unsupported-override": "effortUnsupported",
			"unsupported-session": "effortSessionUnsupported",
			"capabilities-unavailable": "effortCapabilitiesUnavailable"
		};
		function reasoningText(report, t) {
			if (report === void 0) return "";
			const requested = effortLabel(report.requested, t);
			const effective = effortLabel(report.effective, t);
			const value = report.requested === report.effective ? effective : requested + " → " + effective;
			const reason = report.fallback !== void 0 ? " (" + t(EFFORT_FALLBACK_COPY[report.fallback]) + ")" : "";
			return " · " + t("settingsEffort") + " " + value + reason;
		}
		/** Human-readable certificate: "保真 12/12 · 1.4x · 2.1s · tokens 1200(3400) - 560". */
		function certificate(meta, t) {
			const parts = [];
			if (meta.anchors.total > 0) parts.push(t("fidelity") + " " + String(meta.anchors.kept) + "/" + String(meta.anchors.total));
			parts.push(meta.ratioLabel);
			parts.push((Math.round(meta.elapsedMs / 100) / 10).toFixed(1) + "s");
			if (meta.contextUsed !== "none") parts.push(t("contextTag"));
			if (meta.questions !== void 0 && meta.questions.answered > 0) parts.push(t("answeredTag") + " " + String(meta.questions.answered) + "/" + String(meta.questions.asked));
			if (meta.usage !== void 0) parts.push(t("tokens") + " " + tokenReport(meta.usage));
			return parts.join(" · ");
		}
		/** Exit duration of the status bubble; must match `dip-bar-out` in styles.ts. */
		const BUBBLE_EXIT_MS = 160;
		/** How long a success bubble stays before it hides. */
		const BUBBLE_DONE_MS = 8e3;
		/** How long a failure bubble stays before the session returns to idle. */
		const BUBBLE_ERROR_MS = 12e3;
		function sameBubble(a, b) {
			return a === b || a !== null && b !== null && a.kind === b.kind && a.text === b.text;
		}
		function bubbleFor(state, phase, hidden, t) {
			if (state === null || hidden) return null;
			if (phase === "pending") return {
				kind: "pending",
				text: t("pendingStatus") + reasoningText(state.meta?.reasoning, t)
			};
			if (phase !== "done" && phase !== "error") return null;
			if (phase === "error") return {
				kind: "error",
				text: state.error !== null ? state.error : t("err_UNKNOWN")
			};
			const meta = state.meta;
			const note = meta !== null && meta.note !== "" ? t("preserved") + " " + meta.note : "";
			return {
				kind: "done",
				text: t("done") + (meta !== null ? reasoningText(meta.reasoning, t) + " · " + certificate(meta, t) : "") + (note !== "" ? " · " + note : "")
			};
		}
		/**
		* Status bar, rendered above the composer card. Reads the store directly,
		* so it needs no slot props beyond the session id.
		*/
		function StatusBar(props) {
			const { sessionId, t } = props;
			useSessionState(sessionId);
			const state = sessionId !== void 0 ? storeFor(sessionId) : null;
			const phase = state !== null ? state.phase : "idle";
			const token = state !== null ? [
				state.enhanced.length,
				state.error ?? "",
				state.meta !== null ? state.meta.elapsedMs : 0
			].join(":") : "";
			const [hiddenToken, setHiddenToken] = react.default.useState(null);
			react.default.useEffect(() => {
				if (sessionId === void 0) return void 0;
				if (phase !== "done" && phase !== "error") return void 0;
				const ms = phase === "done" ? BUBBLE_DONE_MS : BUBBLE_ERROR_MS;
				const timer = window.setTimeout(() => {
					if (phase === "done") setHiddenToken(token);
					else expireFailure(sessionId);
				}, ms);
				return () => {
					window.clearTimeout(timer);
				};
			}, [
				sessionId,
				phase,
				token
			]);
			const claim = react.default.useRef({
				sessionId,
				token: {}
			});
			if (claim.current.sessionId !== sessionId) claim.current = {
				sessionId,
				token: {}
			};
			const self = claim.current.token;
			const claimable = state !== null && phase === "done" && state.doneBubbleOwner === null;
			react.default.useEffect(() => {
				if (claimable && state !== null) state.doneBubbleOwner = self;
			}, [
				claimable,
				state,
				self
			]);
			const doneHidden = hiddenToken === token || state !== null && state.doneBubbleOwner !== null && state.doneBubbleOwner !== self;
			const bubble = bubbleFor(state, phase, phase === "done" && doneHidden, t);
			const [shown, setShown] = react.default.useState(null);
			const [leaving, setLeaving] = react.default.useState(null);
			if (!sameBubble(bubble, shown)) {
				setLeaving(bubble === null ? shown : null);
				setShown(bubble);
			}
			react.default.useEffect(() => {
				if (leaving === null) return void 0;
				const timer = window.setTimeout(() => {
					setLeaving(null);
				}, BUBBLE_EXIT_MS);
				return () => {
					window.clearTimeout(timer);
				};
			}, [leaving]);
			const onRetry = react.default.useCallback((event) => {
				event.stopPropagation();
				if (sessionId === void 0) return;
				const current = storeFor(sessionId);
				if (current.phase !== "error" || current.actions === null) return;
				retryRefine(sessionId, t);
			}, [sessionId, t]);
			const visible = bubble ?? leaving;
			if (visible === null) return null;
			const canRetry = visible.kind === "error" && state !== null && splitCommand(state.backup).body !== "";
			return react.default.createElement("div", {
				className: "dip-bar",
				"data-kind": visible.kind,
				"data-state": bubble === null ? "leaving" : "entering"
			}, react.default.createElement("span", {
				className: "dip-bar-text",
				title: visible.kind !== "error" ? visible.text : void 0,
				role: visible.kind === "pending" ? "status" : void 0
			}, visible.text), canRetry ? capsuleButton("dip-bar-retry", "retry", t("retryFailedTitle"), t("retry"), onRetry) : null);
		}
		//#endregion
		//#region src/client/follow-up.ts
		/**
		* The follow-up panel: while a refine waits for answers it takes the composer seat (a
		* `conversation.composer` chain entry), shows the draft being refined, and lets the user
		* answer each question with Stardea ideas, own words, or both.
		*
		* Everything it shows lives in the session store (see `AskRun`); the panel only renders it
		* and forwards the user's actions to the refine flow.
		*
		* @module dsh-smart-prompt/client/follow-up
		*/
		/** Locale key of each idea source's tag; an idea from an unknown source shows no tag. */
		const SOURCE_TAG_KEY = Object.freeze({
			web: "sourceWeb",
			conversation: "sourceConversation",
			proposal: "sourceProposal"
		});
		/** The Stardea button of one question; busy (and disabled) while its request runs. */
		function StardeaButton(props) {
			const { busy, t } = props;
			const [pops, setPops] = react.default.useState(0);
			const onClick = () => {
				setPops((count) => count + 1);
				props.onClick();
			};
			return react.default.createElement("button", {
				type: "button",
				className: "dip-stardea",
				"aria-label": t("stardeaAria"),
				title: t("stardeaAria"),
				"data-busy": busy ? "true" : "false",
				disabled: busy,
				onClick
			}, StardeaGlyph(pops), react.default.createElement("span", { className: "dip-stardea-label" }, t("stardea")));
		}
		/** One idea as a checkbox; ticking it adds the idea's text to the question's answer. */
		function IdeaOption(sessionId, question, idea, t) {
			const tagKey = Object.hasOwn(SOURCE_TAG_KEY, idea.source) ? SOURCE_TAG_KEY[idea.source] : void 0;
			return react.default.createElement("label", {
				key: idea.id,
				className: "dip-idea"
			}, react.default.createElement("input", {
				type: "checkbox",
				className: "dip-idea-check",
				checked: question.selected.has(idea.id),
				onChange: () => {
					toggleIdea(sessionId, question, idea.id);
				}
			}), react.default.createElement("span", { className: "dip-idea-text" }, idea.text), tagKey !== void 0 ? react.default.createElement("span", {
				className: "dip-idea-source",
				"data-source": idea.source
			}, t(tagKey)) : null);
		}
		/** One question: its text, the Stardea button, its ideas, the last Stardea note, and own words. */
		function QuestionBlock(props) {
			const { sessionId, question, t } = props;
			const textId = react.default.useId();
			const notice = question.notice;
			return react.default.createElement("div", {
				className: "dip-ask-q",
				role: "group",
				"aria-labelledby": textId
			}, react.default.createElement("div", { className: "dip-ask-q-head" }, react.default.createElement("p", {
				className: "dip-ask-q-text",
				id: textId
			}, question.question), react.default.createElement(StardeaButton, {
				busy: question.pending,
				t,
				onClick: () => {
					requestIdeas(sessionId, question, t);
				}
			})), question.ideas.length > 0 ? react.default.createElement("div", { className: "dip-ideas" }, question.ideas.map((idea) => IdeaOption(sessionId, question, idea, t))) : null, notice !== null ? react.default.createElement("p", {
				className: "dip-ask-error",
				"data-kind": notice.kind,
				role: notice.kind === "error" ? "alert" : "status"
			}, notice.text) : null, react.default.createElement("textarea", {
				className: "dip-ask-own",
				rows: 2,
				placeholder: t("askOwnWords"),
				"aria-label": t("askOwnWords"),
				"aria-describedby": textId,
				value: question.custom,
				onChange: (event) => {
					setOwnWords(sessionId, question, event.target.value);
				}
			}));
		}
		/**
		* The composer-chain entry. Renders only for this plugin's interaction and only while the
		* session's open run is the one the interaction names; anything else renders nothing.
		*
		* @param props - the chain's props: `matched` is the interaction the entry's selector returned.
		*/
		function FollowUpPanel(props) {
			const { t } = props;
			const interaction = asFollowUp(props.matched);
			useSessionState(interaction?.sessionId);
			const titleId = react.default.useId();
			const originalId = react.default.useId();
			const card = react.default.useRef(null);
			react.default.useEffect(() => {
				const node = card.current;
				if (node === null || typeof document === "undefined") return;
				const active = document.activeElement;
				if (active === null || active === document.body || active.getClientRects().length === 0) node.focus();
			}, [interaction?.key]);
			if (interaction === null) return null;
			const { sessionId } = interaction;
			const state = storeFor(sessionId);
			const run = state.ask;
			if (run === null || run.runId !== interaction.key) return null;
			return react.default.createElement("div", { className: "dip-ask" }, react.default.createElement("section", {
				ref: card,
				className: "dip-ask-card",
				"aria-labelledby": titleId,
				tabIndex: -1
			}, react.default.createElement("header", { className: "dip-ask-head" }, react.default.createElement("h2", {
				className: "dip-ask-title",
				id: titleId
			}, t("askTitle")), react.default.createElement("button", {
				type: "button",
				className: "dip-ask-close",
				"aria-label": t("askCancel"),
				title: t("askCancel"),
				onClick: () => {
					cancelRefine(sessionId, t);
				}
			}, StrokeIcon("dip-ask-close-icon", "close"))), react.default.createElement("div", { className: "dip-ask-body" }, react.default.createElement("div", {
				className: "dip-ask-label",
				id: originalId
			}, t("askOriginal")), react.default.createElement("div", {
				className: "dip-ask-original",
				role: "region",
				"aria-labelledby": originalId,
				tabIndex: 0
			}, state.backup), run.questions.map((question) => react.default.createElement(QuestionBlock, {
				key: question.id,
				sessionId,
				question,
				t
			}))), react.default.createElement("footer", { className: "dip-ask-foot" }, react.default.createElement("button", {
				type: "button",
				className: "dip-ask-btn dip-ask-skip",
				onClick: () => {
					skipAsk(sessionId, t);
				}
			}, t("askSkip")), react.default.createElement("button", {
				type: "button",
				className: "dip-ask-btn dip-ask-submit",
				onClick: () => {
					submitAsk(sessionId, t);
				}
			}, t("askSubmit")))));
		}
		//#endregion
		//#region src/client/locales.ts
		/**
		* Client-side copy (zh / en) registered through the harness locale service.
		* Host errors carry stable codes; the codes are translated here so the message
		* matches the interface language rather than the host's.
		*
		* @module dsh-smart-prompt/client/locales
		*/
		/** Locale namespace. */
		const NS = "dsh-smart-prompt";
		const zh = {
			buttonAria: "把草稿改写为更清晰、更贴 Agent 执行的提示词",
			buttonTitle: "一键增强提示词（直接替换，可撤回）",
			buttonTitleBusy: "正在增强…点击取消",
			buttonTitleCommand: "一键增强提示词（保留斜杠命令前缀，只改写正文）",
			commandOnlyTitle: "斜杠命令后还没有正文，无可改写内容",
			modeLight: "轻",
			modeStandard: "标准",
			modeDetailed: "详细模式",
			slideDetailed: "详细",
			slideStandard: "标准",
			slideLight: "轻量",
			modeLightHint: "轻档：只去废话、消歧义，几乎不改结构",
			modeStandardHint: "标准档：结构化重述，让 Agent 能直接执行",
			modeDetailedHint: "详细模式：写清下一步、执行注意事项和每个细节的标准，让 Agent 无需再猜",
			starDragHint: "按住或左右滑动星标，选择改写方式：详细模式 ← 标准 → 轻",
			onboardingTitle: "按住星标，滑动切换改写方式",
			onboardingDrag: "按住输入框旁的星标（或直接左右滑动），上方会弹出模式条；滑到想要的方式后松手即可，按 Esc 取消。从左到右：",
			onboardingDefault: "默认",
			onboardingSettings: "星标图标显示当前方式；也可在「插件」页的 dsh-smart-prompt 设置中切换，两处同步。可在插件配置中录制增强快捷键。",
			onboardingDismiss: "知道了",
			onboardingClose: "关闭使用提示",
			settingsModeDragHint: "提示：在输入框中按住星标并左右滑动也能选择改写方式（向左：详细模式，向右：轻），与这里的设置同步。",
			revert: "撤回",
			revertTitle: "退回上一个版本（迭代前的增强结果，或原文）",
			retry: "重试",
			retryTitle: "基于上一个版本重新生成这次增强",
			iterate: "迭代",
			iterateTitle: "按同一方式再增强一次当前结果",
			retryFailedTitle: "重新发送这次请求（沿用已回答的追问）",
			settingsMode: "改写方式",
			settingsModel: "改写所用模型",
			settingsModelConversation: "会话中的模型",
			settingsModelDedicated: "指定模型",
			settingsModelConversationHint: "使用当前会话选择的模型；会话未选时用默认模型",
			settingsModelDedicatedHint: "始终使用下面选择的模型，与会话无关",
			settingsPickModel: "模型",
			settingsChooseModel: "选择一个模型",
			settingsLoadingModels: "正在加载模型…",
			settingsUnavailableModel: "当前不可用",
			settingsPickModelRequired: "请选择一个模型后再保存",
			settingsEffort: "思考强度",
			settingsEffortDefault: "模型默认",
			settingsConversationEffort: "会话模型思考强度",
			settingsConversationEffortHint: "只影响使用会话模型的提示词增强。模型不支持固定档位时，本次会跟随会话档位或使用模型默认。",
			effort_follow: "跟随会话",
			effort_low: "低",
			effort_medium: "中",
			effort_high: "高",
			effort_xhigh: "极高",
			effort_max: "最高",
			effortUnsupported: "模型不支持所选档位",
			effortSessionUnsupported: "模型不支持会话档位",
			effortCapabilitiesUnavailable: "无法确认模型支持的档位",
			settingsCatalogError: "模型列表加载失败。",
			settingsRetry: "重试",
			settingsUnavailable: "当前环境不提供本插件的设置",
			settingsReadOnly: "设置为只读，无法在此修改",
			settingsSaveFailed: "保存未成功",
			settingsSave: "保存",
			settingsSaving: "正在保存…",
			settingsMaxQuestions: "追问数量上限",
			settingsMaxQuestionsHint: "信息不足时，最多向你追问几个问题",
			settingsLookupRounds: "会话检索轮数",
			settingsLookupRoundsHint: "改写时信息不足，最多检索和读取会话记录几轮（0–10）；0 表示关闭",
			settingsStardeaIdeas: "星念每次想法数",
			settingsStardeaIdeasHint: "每点一次星念，最多给出几个新想法（1–8）",
			settingsStardeaRounds: "星念检索轮数",
			settingsStardeaRoundsHint: "每点一次星念，最多检索几轮（0–10）；0 表示不检索，只直接给建议",
			settingsStardeaWeb: "星念联网搜索",
			settingsStardeaWebHint: "允许星念用 DSH 的网络搜索找想法；需要检索轮数大于 0，且 DSH 已配置网络搜索",
			settingsAutoSuggest: "自动给出下一步建议",
			settingsAutoSuggestHint: "Agent 每回复一次就生成 2 条下一步建议；回到会话且输入框为空时自动显示。每次回复多一次模型调用",
			settingsShortcut: "增强提示词快捷键",
			settingsShortcutHint: "仅在输入框或星标聚焦时生效。保存后，新录制的组合键会替换当前绑定，清除则会停用。请选择未被 DSH 或系统占用的组合键。",
			settingsShortcutRecord: "录制",
			settingsShortcutCancel: "取消录制",
			settingsShortcutClear: "清除",
			settingsShortcutUnset: "未设置",
			settingsShortcutWaiting: "按下组合键，按 Esc 取消。",
			settingsShortcutInvalid: "请使用 Ctrl、Alt 或 Command 加字母或数字，可同时按 Shift。",
			settingsShortcutBothShift: "左 Shift + 右 Shift（默认）",
			settingsShortcutRestore: "恢复默认",
			suggestAria: "下一步建议：根据对话给出 2 条可以接着发的提示词",
			suggestTitle: "下一步建议（输入框为空时）",
			suggestMoreTitle: "再给 2 条下一步建议",
			suggestMore: "再来 2 条",
			suggestCloseTitle: "收起下一步建议（建议会保留）",
			suggestWaitTitle: "等 Agent 回复后才能给出下一步建议",
			suggestTitleHead: "下一步可以这样问",
			suggestClose: "关闭下一步建议（建议会保留）",
			suggestLoading: "正在想下一步…",
			suggestMoreHint: "点一条放进输入框。",
			answeredTag: "已补充",
			done: "已增强",
			pendingStatus: "增强结果待应用",
			pendingResult: "草稿或附件已变化，增强结果待应用",
			applyResult: "应用增强结果",
			applyResultHint: "用增强结果替换当前草稿",
			discardResult: "丢弃",
			discardResultHint: "丢弃增强结果并保留当前草稿",
			canceled: "已取消，原文未改动",
			fidelity: "保真",
			contextTag: "已参考会话",
			preserved: "已回灌",
			tokens: "Token",
			askTitle: "补充几个信息，让提示词更准确",
			askOriginal: "你的原文",
			askOwnWords: "用自己的话回答（可选）",
			askSkip: "跳过",
			askSubmit: "提交",
			askCancel: "取消这次增强",
			stardea: "星念",
			stardeaAria: "星念：为这个问题想几个候选答案",
			stardeaNoMore: "没有新的想法了，可再点一次",
			sourceWeb: "网络",
			sourceConversation: "会话",
			sourceProposal: "建议",
			err_EMPTY: "输入框为空",
			err_COMMAND: "斜杠命令后没有可改写的正文",
			err_TOO_LONG: "草稿过长",
			err_ATTACHMENTS: "附件还没准备好（文件可能仍在上传），请稍后再试",
			err_BAD_BODY: "请求格式错误",
			err_NO_ROUTE: "未找到可用模型：请先在设置里选默认模型",
			err_TIMEOUT: "增强超时，原文未改动",
			err_ABORTED: "已取消，原文未改动",
			err_EMPTY_OUTPUT: "模型没有返回内容，原文未改动",
			err_TOOL_CALL: "模型返回了工具调用而非提示词，原文未改动",
			err_LENGTH_EXCEEDED: "增强结果超出长度上限，已保留原文（可切「轻」档或调高上限）",
			err_UPSTREAM: "模型调用失败，原文未改动",
			err_NO_RUN: "这次改写已结束，请重新点击增强",
			err_NO_CONTEXT: "对话里还没有完整的回复，暂时无法建议下一步",
			err_UNKNOWN: "增强失败，原文未改动"
		};
		const en = {
			buttonAria: "Rewrite the draft into a sharper, agent-ready prompt",
			buttonTitle: "Improve prompt (replaces in place, undoable)",
			buttonTitleBusy: "Improving… click to cancel",
			buttonTitleCommand: "Improve prompt (keeps the slash-command prefix, rewrites only the body)",
			commandOnlyTitle: "Nothing to rewrite yet — this is only a slash command",
			modeLight: "Light",
			modeStandard: "Standard",
			modeDetailed: "Detailed",
			slideDetailed: "Detailed",
			slideStandard: "Standard",
			slideLight: "Light",
			modeLightHint: "Light: remove filler and ambiguity, keep the structure",
			modeStandardHint: "Standard: restructure so an agent can execute it directly",
			modeDetailedHint: "Detailed: spell out the next steps, cautions and the standard for every detail so the agent never has to guess",
			starDragHint: "Hold or slide the star to pick the improvement method: Detailed ← Standard → Light",
			onboardingTitle: "Hold the star to switch modes",
			onboardingDrag: "Hold the star (or slide it sideways) to open the mode bar, slide to the method you want and let go. Esc cancels. Left to right:",
			onboardingDefault: "default",
			onboardingSettings: "The star's icon shows the active method. You can also change it in dsh-smart-prompt settings on the Plugins page. Record an improvement shortcut in the plugin settings.",
			onboardingDismiss: "Got it",
			onboardingClose: "Close this tip",
			settingsModeDragHint: "Tip: you can also hold the star in the composer and slide left or right to pick the method (left: Detailed, right: Light). It stays in sync with this setting.",
			revert: "Revert",
			revertTitle: "Go back one version: the improved prompt before the last Iterate, or your original draft",
			retry: "Retry",
			retryTitle: "Regenerate this improvement from the version before it",
			iterate: "Iterate",
			iterateTitle: "Improve this prompt again, with the method that made it",
			retryFailedTitle: "Send this request again (keeps your answers to the follow-up questions)",
			settingsMode: "Improvement method",
			settingsModel: "Model used to improve prompts",
			settingsModelConversation: "Conversation model",
			settingsModelDedicated: "Dedicated model",
			settingsModelConversationHint: "Uses the model selected in the conversation, or the default model if none is selected",
			settingsModelDedicatedHint: "Always uses the model chosen below, whatever the conversation uses",
			settingsPickModel: "Model",
			settingsChooseModel: "Choose a model",
			settingsLoadingModels: "Loading models…",
			settingsUnavailableModel: "unavailable",
			settingsPickModelRequired: "Choose a model before saving",
			settingsEffort: "Reasoning effort",
			settingsEffortDefault: "Model default",
			settingsConversationEffort: "Conversation model reasoning effort",
			settingsConversationEffortHint: "Applies to prompt improvements using the conversation model. If a fixed effort is unsupported, the improvement uses the session effort or the model default.",
			effort_follow: "Follow session",
			effort_low: "Low",
			effort_medium: "Medium",
			effort_high: "High",
			effort_xhigh: "Extra high",
			effort_max: "Max",
			effortUnsupported: "model does not support the selected effort",
			effortSessionUnsupported: "model does not support the session effort",
			effortCapabilitiesUnavailable: "model capabilities unavailable",
			settingsCatalogError: "Couldn't load the model list.",
			settingsRetry: "Retry",
			settingsUnavailable: "Settings for this plugin are not available here",
			settingsReadOnly: "Settings are read-only here",
			settingsSaveFailed: "Couldn't save",
			settingsSave: "Save",
			settingsSaving: "Saving…",
			settingsMaxQuestions: "Follow-up questions",
			settingsMaxQuestionsHint: "Most questions to ask you when the draft is missing information",
			settingsLookupRounds: "Session lookup rounds",
			settingsLookupRoundsHint: "Most rounds of searching and reading this session while rewriting a draft that is missing information (0–10); 0 turns it off",
			settingsStardeaIdeas: "Stardea ideas per click",
			settingsStardeaIdeasHint: "Most new ideas each Stardea click suggests (1–8)",
			settingsStardeaRounds: "Stardea search rounds",
			settingsStardeaRoundsHint: "Most search rounds per Stardea click (0–10); 0 suggests ideas without searching",
			settingsStardeaWeb: "Stardea web search",
			settingsStardeaWebHint: "Lets Stardea search the web with DSH's web search; needs search rounds above 0 and a web search provider in DSH",
			settingsAutoSuggest: "Suggest next steps automatically",
			settingsAutoSuggestHint: "Makes 2 next-step suggestions after every agent reply and shows them when you come back to a session with an empty composer. One extra model call per reply",
			settingsShortcut: "Improve prompt shortcut",
			settingsShortcutHint: "Works when the composer or star has focus. Save to replace the current binding with a recorded combination or to disable it after clearing. Choose a combination that DSH and the system do not already use.",
			settingsShortcutRecord: "Record",
			settingsShortcutCancel: "Cancel recording",
			settingsShortcutClear: "Clear",
			settingsShortcutUnset: "Not set",
			settingsShortcutWaiting: "Press a key combination. Esc cancels.",
			settingsShortcutInvalid: "Use Ctrl, Alt, or Command plus a letter or digit. Shift is optional.",
			settingsShortcutBothShift: "Left Shift + Right Shift (default)",
			settingsShortcutRestore: "Restore default",
			suggestAria: "Next steps: suggest 2 prompts to send next, based on the conversation",
			suggestTitle: "Suggest next steps (empty composer)",
			suggestMoreTitle: "Suggest 2 more next steps",
			suggestMore: "2 more",
			suggestCloseTitle: "Hide next steps (they are kept)",
			suggestWaitTitle: "Next steps are available once the agent has replied",
			suggestTitleHead: "What to ask next",
			suggestClose: "Close next steps (they are kept)",
			suggestLoading: "Thinking of next steps…",
			suggestMoreHint: "Pick one to put it in the composer.",
			answeredTag: "answered",
			done: "Improved",
			pendingStatus: "Improved prompt ready to apply",
			pendingResult: "Your draft or its attachments changed. The improved prompt is ready to apply.",
			applyResult: "Apply improved prompt",
			applyResultHint: "Replace the current draft with the improved prompt",
			discardResult: "Discard",
			discardResultHint: "Discard the improved prompt and keep the current draft",
			canceled: "Cancelled — draft untouched",
			fidelity: "fidelity",
			contextTag: "context used",
			preserved: "re-appended",
			tokens: "tokens",
			askTitle: "A few details would make this prompt sharper",
			askOriginal: "Your draft",
			askOwnWords: "Answer in your own words (optional)",
			askSkip: "Skip",
			askSubmit: "Submit",
			askCancel: "Cancel this improvement",
			stardea: "Stardea",
			stardeaAria: "Stardea: suggest candidate answers to this question",
			stardeaNoMore: "No new ideas this time — try again",
			sourceWeb: "web",
			sourceConversation: "conversation",
			sourceProposal: "proposal",
			err_EMPTY: "The composer is empty",
			err_COMMAND: "A slash command with no body has nothing to rewrite",
			err_TOO_LONG: "Draft is too long",
			err_ATTACHMENTS: "The attachments are not ready yet (a file may still be uploading); try again shortly",
			err_BAD_BODY: "Malformed request",
			err_NO_ROUTE: "No model available — pick a default model in settings first",
			err_TIMEOUT: "Enhancement timed out — draft untouched",
			err_ABORTED: "Cancelled — draft untouched",
			err_EMPTY_OUTPUT: "The model returned nothing — draft untouched",
			err_TOOL_CALL: "The model returned a tool call instead of a prompt — draft untouched",
			err_LENGTH_EXCEEDED: "Result exceeded the length ceiling — draft kept (try Light mode or raise the ceiling)",
			err_UPSTREAM: "Model call failed — draft untouched",
			err_NO_RUN: "This refinement has ended — click improve again",
			err_NO_CONTEXT: "There is no finished reply to suggest next steps from yet",
			err_UNKNOWN: "Enhancement failed — draft untouched"
		};
		//#endregion
		//#region src/client/index.ts
		/**
		* dsh-smart-prompt — client half.
		*
		* Slot entries:
		* - `conversation.input.right` — the sparkle button in the composer tool row.
		* - `conversation.input.dock` — the next-step suggestions panel (empty composer), in the composer
		*   itself above its card, like the host's message queue: it takes layout space, so the transcript
		*   is pushed up rather than covered.
		* - `conversation.input.overlay` — the floating "improved · certificate" bubble, and the
		*   first-use window that explains the star's mode slide. The host pins this slot's anchor at
		*   zero height to the top edge of the composer card, so neither takes layout space (the
		*   `conversation.input.dock` row the bubble used to sit in did).
		* - `conversation.composer` (chain) — the follow-up panel, which takes the composer seat while
		*   a refine waits for answers. Only on hosts with the `uiSession` pending-interaction registry.
		* - `plugins.bundle.config` — the settings section, on hosts that serve settings forms.
		*
		* Slot contract verified against @deepseek-ai/dsh-client-ui-conversation 0.1.5-rc.1:
		* a session-scoped entry receives `useInput` + `inputActions` (the standard session
		* props) plus whatever `inject` adds — here the `sessionId`.
		*
		* @module dsh-smart-prompt/client
		*/
		/** Required client services. */
		const inject = ["slots", "locale"];
		/**
		* Host primitives module the settings section renders with. Loaded through the module
		* loader's `require` at apply time (see tsdown externals), never bundled.
		*/
		const PRIMITIVES_MODULE = "@deepseek-ai/dsh-client-ui-primitives";
		/**
		* The Remote `session` namespace is its own service, `remote.session`, provided once the
		* Host mounts it. Reading `remote.session` through the `remote` service throws unless the
		* plugin injects it, and injecting it would gate the composer button on it.
		*/
		const REMOTE_SESSION_SERVICE = "remote.session";
		/** Host service that serves plugin settings forms (`@deepseek-ai/dsh-client-ui-settings`). */
		const CONFIG_FORMS_SERVICE = "configForms";
		/**
		* Host service holding the composer seat's pending interactions. Never injected: the composer
		* button must not wait for it, so the panel is mounted whenever it appears.
		*/
		const UI_SESSION_SERVICE = "uiSession";
		/** Host slots this plugin fills. */
		const SLOT = Object.freeze({
			button: "conversation.input.right",
			bar: "conversation.input.overlay",
			dock: "conversation.input.dock",
			composer: "conversation.composer",
			settings: "plugins.bundle.config"
		});
		/** Entry id of the follow-up panel in the composer chain. */
		const FOLLOW_UP_ENTRY_ID = "dsh-smart-prompt-follow-up";
		/** Entry id of the next-step suggestions popover in the overlay slot. */
		const SUGGEST_ENTRY_ID = "dsh-smart-prompt-suggest";
		/** Entry id of the first-use window in the overlay slot. */
		const ONBOARDING_ENTRY_ID = "dsh-smart-prompt-onboarding";
		/**
		* Precedence of the follow-up panel among a session's pending interactions (larger wins).
		* Equal to the host's ordinary question card (1; its plan review is 2), so neither outranks
		* the other and a plan review still comes first.
		*/
		const FOLLOW_UP_PRECEDENCE = 1;
		/** Order of both composer entries within their slots: just before the host's submit action. */
		const COMPOSER_ORDER = 40;
		/**
		* Register one session-scoped composer entry for the plugin's lifetime. A failed
		* registration is logged and leaves the rest of the plugin running.
		*
		* @param ctx - the plugin context that owns the registration.
		* @param slot - the slot name.
		* @param id - the entry id.
		* @param inject - extra props for the entry, per session.
		* @param render - the entry component.
		* @param label - the effect label.
		* @param logName - how the failure log names the entry.
		*/
		function registerComposerEntry(ctx, slot, id, inject, render, label, logName) {
			registerSlotEntry(ctx, {
				name: slot,
				id,
				order: COMPOSER_ORDER,
				locale: NS,
				inject
			}, render, label, logName);
		}
		/**
		* Register one slot entry while `ctx` lives. A failed registration is logged and leaves the
		* rest of the plugin running.
		*
		* @param ctx - the context that owns the registration.
		* @param options - the entry's registration options; `name` is the slot.
		* @param render - the entry component.
		* @param label - the effect label.
		* @param logName - how the failure log names the entry.
		*/
		function registerSlotEntry(ctx, options, render, label, logName) {
			ctx.effect(() => {
				try {
					return ctx.slots.inject(options.name, function* () {
						yield ctx.slots.register(options, render);
					});
				} catch (error) {
					console.error("[dsh-smart-prompt] " + logName + " slot registration failed", error);
					return () => {};
				}
			}, "dsh-smart-prompt: " + label);
		}
		/**
		* Make the follow-up panel available while `ctx` lives: register the pending-interaction
		* domain the panel is published through, and the composer-chain entry that renders it.
		* Without the registry (older hosts) nothing happens, and refines ask no questions.
		*
		* @param ctx - context that owns the registrations (disposed with the `uiSession` service).
		* @param uiSession - the host's Session UI service, if provided.
		* @param t - localized copy lookup.
		*/
		function mountFollowUp(ctx, uiSession, t) {
			if (typeof uiSession?.registerPendingInteraction !== "function") return;
			let publish;
			try {
				publish = uiSession.registerPendingInteraction(() => FOLLOW_UP_PRECEDENCE);
			} catch (error) {
				console.error("[dsh-smart-prompt] follow-up registration failed; refines ask no questions", error);
				return;
			}
			ctx.effect(() => providePublisher(publish), "dsh-smart-prompt: follow-up questions");
			registerSlotEntry(ctx, {
				name: SLOT.composer,
				id: FOLLOW_UP_ENTRY_ID,
				locale: NS,
				select: ({ pendingInteraction }) => asFollowUp(pendingInteraction)
			}, (slotProps) => react.default.createElement(FollowUpPanel, Object.assign({}, slotProps, { t })), "follow-up panel", "follow-up panel");
		}
		function loadPrimitives() {
			const mod = hostModule(PRIMITIVES_MODULE);
			return mod !== void 0 && typeof mod.SettingsFormModel === "function" && typeof mod.SettingsForm === "function" && typeof mod.SegmentedControl === "function" && typeof mod.Switch === "function" && typeof mod.settingsTextField === "function" && typeof mod.settingsNumberField === "function" ? mod : void 0;
		}
		/**
		* Attach the client half.
		*
		* @param ctx - client context carrying `slots` and `locale`.
		*/
		function apply(ctx) {
			let t = (key) => en[key] !== void 0 ? en[key] : key;
			ctx.effect(() => {
				if (typeof document === "undefined") return void 0;
				document.querySelectorAll("style[data-plugin=\"" + STYLE_ATTR + "\"]").forEach((node) => {
					node.remove();
				});
				const style = document.createElement("style");
				style.dataset.plugin = STYLE_ATTR;
				style.textContent = css;
				document.head.appendChild(style);
				return () => {
					style.remove();
				};
			}, "dsh-smart-prompt: styles");
			if (ctx.locale !== void 0) {
				ctx.effect(() => ctx.locale.register(NS, {
					zh,
					en
				}), "dsh-smart-prompt: locale");
				try {
					t = ctx.locale.bind(NS);
				} catch (error) {
					console.error("[dsh-smart-prompt] locale bind failed; using the built-in English copy", error);
				}
			} else console.error("[dsh-smart-prompt] no locale service; using the built-in English copy");
			if (ctx.slots === void 0) {
				console.error("[dsh-smart-prompt] no slots service; composer entries not registered");
				return;
			}
			const serializeAttachments = async (ids) => {
				const conversation = ctx.get?.("conversation");
				if (typeof conversation?.serializeDraftAttachments !== "function") return [];
				return (await conversation.serializeDraftAttachments(ids)).attachments ?? [];
			};
			registerComposerEntry(ctx, SLOT.button, "dsh-smart-prompt-button", (sessionId) => ({
				sessionId,
				serializeAttachments
			}), (slotProps) => react.default.createElement(ImproveButton, Object.assign({}, slotProps, { t })), "composer button", "button");
			registerComposerEntry(ctx, SLOT.bar, "dsh-smart-prompt-bar", (sessionId) => ({ sessionId }), (slotProps) => {
				const sessionId = typeof slotProps?.sessionId === "string" ? slotProps.sessionId : void 0;
				return react.default.createElement(StatusBar, {
					key: sessionId,
					sessionId,
					t
				});
			}, "status bar", "status bar");
			registerComposerEntry(ctx, SLOT.dock, SUGGEST_ENTRY_ID, (sessionId) => ({ sessionId }), (slotProps) => react.default.createElement(SuggestPopover, {
				sessionId: slotProps !== void 0 && typeof slotProps.sessionId === "string" ? slotProps.sessionId : void 0,
				t
			}), "next-step suggestions", "next-step suggestions");
			const followUp = (owner) => {
				mountFollowUp(owner, owner.get?.(UI_SESSION_SERVICE), t);
			};
			if (typeof ctx.inject === "function") ctx.inject([UI_SESSION_SERVICE], followUp);
			else followUp(ctx);
			const primitives = loadPrimitives();
			const Section = primitives !== void 0 ? SettingsSection(primitives) : void 0;
			const loadCatalog = async () => {
				const response = await (ctx.get?.(REMOTE_SESSION_SERVICE))?.modelCatalog?.();
				return response?.ok === true ? response.value?.groups ?? [] : void 0;
			};
			const mount = (owner) => {
				const configForms = owner.get?.(CONFIG_FORMS_SERVICE);
				mountModeSwitch(owner, configForms, t);
				if (primitives !== void 0 && Section !== void 0) mountSettings(owner, configForms, primitives, Section, loadCatalog, t);
			};
			if (typeof ctx.inject === "function") ctx.inject([CONFIG_FORMS_SERVICE], mount);
			else mount(ctx);
		}
		/**
		* Let the composer star switch the improvement mode while the host serves settings forms: hand
		* the switch this plugin's entry form (the one the settings section edits, so both share one
		* stored mode), and register the first-use window that explains the slide.
		*
		* @param ctx - context that owns both (disposed with the `configForms` service).
		* @param configForms - the host settings-forms service; nothing happens without it.
		* @param t - localized copy lookup.
		*/
		function mountModeSwitch(ctx, configForms, t) {
			if (configForms === void 0) return;
			ctx.effect(() => {
				try {
					return provideModeForm(configForms.get(ENTRY_ID));
				} catch (error) {
					console.error("[dsh-smart-prompt] mode switch unavailable; the star keeps the default mode", error);
					return () => {};
				}
			}, "dsh-smart-prompt: mode switch");
			registerComposerEntry(ctx, SLOT.bar, ONBOARDING_ENTRY_ID, () => ({}), () => react.default.createElement(OnboardingWindow, { t }), "first-use window", "first-use window");
		}
		/**
		* Register the settings section on the Plugins page while the host serves its entry.
		*
		* @param ctx - context that owns the registration (disposed with it).
		* @param configForms - the host settings-forms service; nothing is registered without it.
		*/
		function mountSettings(ctx, configForms, primitives, Section, loadCatalog, t) {
			if (configForms === void 0) return;
			const remote = ctx.get?.("remote");
			ctx.effect(() => {
				try {
					const section = settingsSection(primitives, configForms.get(ENTRY_ID), loadCatalog);
					const stopServing = configForms.whileServed([ENTRY_ID], () => ctx.slots.inject(SLOT.settings, () => ctx.slots.register({
						name: SLOT.settings,
						key: PACKAGE_NAME,
						locale: NS,
						inject: () => ({
							hooks: { smartPromptSettings: section.store },
							...section.actions
						})
					}, (props) => react.default.createElement(Section, Object.assign({}, props, { t })))));
					const offAdapters = remote?.$on?.("llm/adapters-updated", section.actions.refreshCatalog);
					return () => {
						stopServing();
						offAdapters?.();
						section.dispose();
					};
				} catch (error) {
					console.error("[dsh-smart-prompt] settings section registration failed", error);
					return () => {};
				}
			}, "dsh-smart-prompt: settings section");
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map