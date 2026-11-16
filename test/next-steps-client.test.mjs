// Next-step suggestions (client half): the star's two faces and the popover flow, against the
// BUILT bundle (lib/client.js), as the harness loads it.
//
// Requirements under test (user decisions):
//  - Empty composer: the mode glyph wears the four Stardea rays; with the panel open the glyph fades
//    and the rays close into an X. A draft shows the star exactly as before. Disabled until the
//    agent has replied, and while it replies.
//  - Star click (panel closed): open; fetch only when nothing was made ("get" — the host returns the
//    made ones without a model call). Star click with the panel open: close it (suggestions kept).
//  - Only the panel's Stardea button asks for more ("more"), appended as a new row.
//  - Picking a suggestion writes it into the composer and closes the panel (kept for next time).
//  - Typing while a request runs never leaves the panel stuck (user bug report).
//  - Cards, two per row, spanning the composer; placeholder cards while a row is on the way.
//  - Picking puts the sentence in the composer, marks its card and keeps the popover open; typing closes it.
//  - Closing keeps the suggestions: the next click shows them again.
//  - Auto-suggest default on: suggestions are fetched and shown on their own for an empty composer,
//    unless the user closed them for that point.

import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import React from 'react'
import TestRenderer from 'react-test-renderer'

const require = createRequire(import.meta.url)
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { act } = TestRenderer

async function loadClient() {
  let captured = null
  globalThis.window = {
    __ModuleLoader__: { load: (m) => { captured = m } },
    localStorage: { getItem: () => '1', setItem() {} },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
  }
  await import('../lib/client.js?next-steps=' + String(Date.now()) + Math.random())
  return captured.factory((id) => {
    if (id === 'react') return React
    if (id === 'react-dom') return require('react-dom')
    if (id === 'react/jsx-runtime') return require('react/jsx-runtime')
    throw new Error('unexpected external: ' + id)
  })
}

/** A ConfigForm of the plugin entry holding `value`. */
function fakeForm(value) {
  const listeners = new Set()
  const snap = { status: 'ready', value, writable: true }
  return { getSnapshot: () => snap, subscribe: (l) => { listeners.add(l); return () => listeners.delete(l) }, set: async () => true }
}

/** Boot the bundle; `form` serves configForms (the auto-suggest default lives there). */
async function boot(form) {
  const module = await loadClient()
  const registered = []
  const configForms = form !== undefined ? { get: () => form, whileServed: () => () => {} } : undefined
  const ctx = {
    slots: {
      inject(_seat, fn) { const it = fn(); if (it !== undefined && typeof it.next === 'function') it.next(); return () => {} },
      register(options, component) { registered.push({ options, component }); return () => {} },
    },
    locale: { register() { return () => {} }, bind() { return (k) => k } },
    effect(fn) { return fn() },
    get: (name) => (name === 'configForms' ? configForms : undefined),
    inject(names, apply) { if (names.includes('configForms') && configForms !== undefined) apply(ctx) },
  }
  await act(async () => { module.apply(ctx) })
  const byId = (id) => registered.find((r) => r.options.id === id).component
  return { button: byId('dsh-smart-prompt-button'), popover: byId('dsh-smart-prompt-suggest') }
}

/** A composer whose draft and agent activity the test changes. */
function composer(sessionId, session = { running: false, blank: false }) {
  const state = { draft: '', session, writes: [] }
  const props = () => ({
    sessionId,
    useInput: (selector) => selector({ draft: state.draft, phase: 'plain' }),
    useSession: (selector) => selector(state.session),
    inputActions: { setDraft: (text) => { state.writes.push(text); state.draft = text } },
    t: (k) => k,
  })
  return { state, props }
}

/** Scripted /suggest host; every request body is recorded. */
function stubFetch(replies) {
  const calls = []
  const original = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) })
    // A reply may be a promise, so a test can hold the request open.
    const next = await (replies.shift() ?? { ok: false, code: 'UPSTREAM' })
    return { json: async () => next }
  }
  return { calls, restore: () => { globalThis.fetch = original } }
}

/** Host whose replies the test releases one by one; an aborted request rejects like a browser fetch. */
function heldFetch() {
  const calls = []
  const original = globalThis.fetch
  globalThis.fetch = (url, init) => new Promise((resolve, reject) => {
    calls.push({ body: JSON.parse(init.body), reply: (data) => resolve({ json: async () => data }) })
    init.signal?.addEventListener('abort', () => { reject(new DOMException('aborted', 'AbortError')) })
  })
  return { calls, restore: () => { globalThis.fetch = original } }
}

const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
const A = ['Add tests for the limiter', 'Log blocked requests']
const B = ['Load-test the endpoint', 'Make the limit configurable']

async function mountBoth(env, c) {
  let button, popover
  await act(async () => {
    button = TestRenderer.create(React.createElement(env.button, c.props()))
    popover = TestRenderer.create(React.createElement(env.popover, { sessionId: c.props().sessionId, t: (k) => k }))
  })
  const rerender = () => act(async () => {
    button.update(React.createElement(env.button, c.props()))
    popover.update(React.createElement(env.popover, { sessionId: c.props().sessionId, t: (k) => k }))
  })
  const root = () => button.root.findAllByProps({ className: 'dip-root' })[0]
  const star = () => button.root.findAllByProps({ className: 'dip-btn' })[0]
  const click = () => act(async () => { star().props.onClick({ detail: 0 }) })
  const items = () => popover.root.findAll((n) => n.type === 'button' && n.props.className === 'dip-suggest-item')
  const more = () => popover.root.findAll((n) => n.type === 'button' && n.props.className === 'dip-stardea dip-suggest-more')[0]
  const clickMore = () => act(async () => { more().props.onClick() })
  const placeholders = () => popover.root.findAll((n) => n.props['data-loading'] === 'true')
  const open = () => popover.root.findAllByProps({ className: 'dip-suggest' }).length === 1
  return { button, popover, rerender, root, star, click, items, placeholders, open, more, clickMore }
}

test('NC-1 the star: rays on an empty composer, an X while the panel is open, unchanged with a draft', async () => {
  const env = await boot()
  const host = stubFetch([{ ok: true, key: 'k1', suggestions: A }])
  try {
    const c = composer('nc1')
    const ui = await mountBoth(env, c)
    const glyphs = () => ui.star().children.map((n) => n.props.className)
    assert.deepEqual(glyphs(), ['dip-icon', 'dip-rays'], 'the mode glyph with the ray layer')
    assert.equal(ui.button.root.findAll((n) => n.props.className === 'dip-ray').length, 4, 'four rays, one per corner')
    assert.equal(ui.root().props['data-suggest'], 'ready', 'rays shown')
    assert.equal(ui.star().props['aria-label'], 'suggestAria')
    await ui.click()
    await flush()
    assert.equal(ui.root().props['data-suggest'], 'open', 'the rays close into an X')
    assert.equal(ui.star().props.title, 'suggestCloseTitle')
    assert.equal(ui.star().props['aria-expanded'], true)
    assert.equal(ui.root().props['data-armed'], undefined, 'no blue rim on an empty composer')
    c.state.draft = 'Add rate limiting'
    await ui.rerender()
    assert.equal(ui.root().props['data-suggest'], undefined, 'a draft hides the rays')
    assert.equal(ui.root().props['data-armed'], 'true', 'and turns the rim blue: the star is active for refining')
    c.state.draft = '/help'
    await ui.rerender()
    assert.equal(ui.star().props.disabled, true)
    assert.equal(ui.root().props['data-armed'], undefined, 'no blue rim while the star is disabled')
    assert.equal(ui.star().props['aria-label'], 'buttonAria')
  } finally { host.restore() }
})

test('NC-2 disabled before the first reply and while the agent replies', async () => {
  const env = await boot()
  const blank = await mountBoth(env, composer('nc2a', { running: false, blank: true }))
  assert.equal(blank.star().props.disabled, true)
  assert.equal(blank.star().props.title, 'suggestWaitTitle')
  assert.equal(blank.root().props['data-suggest'], undefined, 'no rays on a disabled star (user decision)')
  const running = await mountBoth(env, composer('nc2b', { running: true, blank: false }))
  assert.equal(running.star().props.disabled, true)
  assert.equal(running.root().props['data-suggest'], undefined, 'no rays while the agent replies')
  // Just sent: the composer is empty and the message accepted, but `running` has not arrived yet.
  const sending = await mountBoth(env, composer('nc2c', { running: false, blank: false, pendingSubmissions: [{ placement: 'transcript' }] }))
  assert.equal(sending.star().props.disabled, true, 'inactive straight after a send, before the turn starts')
  assert.equal(sending.root().props['data-suggest'], undefined, 'no rays flash between send and reply')
  // A message queued behind a finished reply does not hold the star back.
  const queued = await mountBoth(env, composer('nc2d', { running: false, blank: false, pendingSubmissions: [{ placement: 'queued' }] }))
  assert.equal(queued.star().props.disabled, false)
})

test('NC-3 star opens and fetches; the panel Stardea button appends a row; a pick fills the composer and closes it', async () => {
  const env = await boot()
  const host = heldFetch()
  try {
    const c = composer('nc3')
    const ui = await mountBoth(env, c)
    await ui.click()
    assert.equal(ui.placeholders().length, 2, 'two placeholder cards while the first row is on the way')
    assert.equal(ui.more().props.disabled, true, 'no second request while one runs')
    host.calls[0].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    assert.deepEqual(host.calls.map((x) => x.body), [{ sessionId: 'nc3', request: 'get' }])
    assert.deepEqual(ui.items().map((i) => i.children[0]), A)

    await ui.clickMore()
    assert.equal(host.calls[1].body.request, 'more')
    host.calls[1].reply({ ok: true, key: 'k1', suggestions: [...A, ...B] })
    await flush()
    assert.deepEqual(ui.items().map((i) => i.children[0]), [...A, ...B], 'the new row lands below the first')

    await act(async () => { ui.items()[2].props.onClick() })
    await ui.rerender()
    assert.deepEqual(c.state.writes, [B[0]])
    assert.equal(ui.open(), false, 'picking closes the panel (user decision)')
    // The suggestions are kept: clear the composer and the star shows all four again.
    c.state.draft = ''
    await ui.rerender()
    await ui.click()
    assert.deepEqual(ui.items().map((i) => i.children[0]), [...A, ...B])
  } finally { host.restore() }
})

test('NC-4 the star closes an open panel without asking for more; the next click shows the kept ones', async () => {
  const env = await boot()
  const host = heldFetch()
  try {
    const c = composer('nc4')
    const ui = await mountBoth(env, c)
    await ui.click()
    host.calls[0].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    await ui.click()
    assert.equal(ui.open(), false, 'a star click with the panel open closes it (user decision)')
    assert.equal(host.calls.length, 1, 'and asks for nothing')
    await ui.click()
    assert.ok(ui.open())
    assert.deepEqual(ui.items().map((i) => i.children[0]), A, 'shown at once, before the host replies')
    assert.equal(ui.placeholders().length, 0, 'no placeholder row for a reopen')
    assert.equal(host.calls[1].body.request, 'get', 'a reopen never asks for more')
    host.calls[1].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()

    // The close button on the panel does the same as the star.
    await act(async () => { ui.popover.root.findAllByProps({ className: 'dip-onboard-close' })[0].props.onClick() })
    assert.equal(ui.open(), false)
    await ui.click()
    host.calls[2].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    c.state.draft = 'something else entirely'
    await ui.rerender()
    assert.equal(ui.open(), false, 'typing closes it')
  } finally { host.restore() }
})

test('NC-5 [bug] typing while "more" runs, then clearing: more suggestions still arrive', async () => {
  const env = await boot()
  const host = heldFetch()
  try {
    const c = composer('nc5')
    const ui = await mountBoth(env, c)
    await ui.click()
    host.calls[0].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    await ui.clickMore()
    c.state.draft = 'x'
    await ui.rerender()
    assert.equal(ui.open(), false, 'typing closes the panel and drops the request')
    host.calls[1].reply({ ok: true, key: 'k1', suggestions: [...A, ...B] })
    await flush()
    c.state.draft = ''
    await ui.rerender()
    await ui.click()
    host.calls[2].reply({ ok: true, key: 'k1', suggestions: [...A, ...B] })
    await flush()
    assert.equal(ui.more().props.disabled, false, 'the Stardea button is usable again')
    await ui.clickMore()
    assert.equal(host.calls[3].body.request, 'more')
    host.calls[3].reply({ ok: true, key: 'k1', suggestions: [...A, ...B, 'C1', 'C2'] })
    await flush()
    assert.equal(ui.items().length, 6, 'the next row arrives')
  } finally { host.restore() }
})

test('NC-6 [bug] auto-suggest: a reply landing after the user started typing does not open the panel over the draft', async () => {
  const env = await boot(fakeForm({ autoSuggest: true }))
  const host = heldFetch()
  try {
    const c = composer('nc6')
    const ui = await mountBoth(env, c)
    await flush()
    assert.equal(host.calls[0].body.request, 'get')
    c.state.draft = 'x'
    await ui.rerender()
    host.calls[0].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    await ui.rerender()
    assert.equal(ui.open(), false, 'stays closed: the user is typing (this left the panel stuck)')
    // Back to an empty composer, the star opens the kept suggestions and the Stardea button works.
    c.state.draft = ''
    await ui.rerender()
    await ui.click()
    host.calls[1].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    assert.deepEqual(ui.items().map((i) => i.children[0]), A)
    await ui.clickMore()
    assert.equal(host.calls[2].body.request, 'more')
  } finally { host.restore() }
})

test('NC-7 auto-suggest on: shown on their own for an empty composer, not after the user closed them', async () => {
  const env = await boot(fakeForm({ autoSuggest: true }))
  const host = stubFetch([{ ok: true, key: 'k1', suggestions: A }, { ok: true, key: 'k1', suggestions: A }])
  try {
    const c = composer('nc7')
    const ui = await mountBoth(env, c)
    await flush()
    assert.equal(host.calls.length, 1)
    assert.ok(ui.open(), 'opened without a click')
    await act(async () => { ui.popover.root.findAllByProps({ className: 'dip-onboard-close' })[0].props.onClick() })
    c.state.session = { running: true, blank: false }
    await ui.rerender()
    c.state.session = { running: false, blank: false }
    await ui.rerender()
    await flush()
    assert.equal(ui.open(), false, 'the same reply does not reopen it')
  } finally { host.restore() }
})

test('NC-8 auto-suggest off (default): nothing is fetched until the click', async () => {
  const env = await boot(fakeForm({}))
  const host = stubFetch([])
  try {
    await mountBoth(env, composer('nc8'))
    await flush()
    assert.equal(host.calls.length, 0)
  } finally { host.restore() }
})

test('NC-9 a failure shows its note and keeps earlier suggestions', async () => {
  const env = await boot()
  const host = stubFetch([{ ok: true, key: 'k1', suggestions: A }, { ok: false, code: 'TIMEOUT', message: 'host copy' }])
  try {
    const ui = await mountBoth(env, composer('nc9'))
    await ui.click()
    await flush()
    await ui.clickMore()
    await flush()
    assert.deepEqual(ui.items().map((i) => i.children[0]), A)
    // The echo translator has no copy for err_TIMEOUT, so refine.ts falls back to the host's message.
    assert.equal(ui.popover.root.findAllByProps({ role: 'alert' })[0].children[0], 'host copy')
  } finally { host.restore() }
})

test('NC-10 the panel is part of the composer flow: it takes layout space instead of floating over the messages', async () => {
  const fs = await import('node:fs')
  const css = fs.readFileSync(new URL('../src/client/styles.ts', import.meta.url), 'utf8')
  const rule = css.slice(css.indexOf("'.dip-suggest{"), css.indexOf("'.dip-suggest *{"))
  assert.match(rule, /position:relative/, 'in flow, so the composer grows and the transcript is pushed up')
  assert.doesNotMatch(rule, /position:absolute|position:fixed/, 'never floats over the messages')
  assert.doesNotMatch(rule, /box-shadow/, 'no floating shadow: it reads as part of the composer')
})

test('NC-11 [bug] a user request is never replaced by an automatic one that answers later', async () => {
  const env = await boot(fakeForm({ autoSuggest: true }))
  const host = heldFetch()
  try {
    const c = composer('nc11')
    const ui = await mountBoth(env, c)
    await flush()
    assert.equal(host.calls[0].body.request, 'get', 'the automatic request')
    // The user opens the panel and asks for more while the automatic request is still out.
    await ui.click()
    host.calls[1].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    await ui.clickMore()
    host.calls[2].reply({ ok: true, key: 'k1', suggestions: [...A, ...B] })
    await flush()
    assert.deepEqual(ui.items().map((i) => i.children[0]), [...A, ...B])
    // The automatic request answers last, with the shorter list.
    host.calls[0].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    assert.deepEqual(ui.items().map((i) => i.children[0]), [...A, ...B], 'the user\'s suggestions stay')
  } finally { host.restore() }
})

test('NC-12 [bug] after a new reply, the click shows only the new suggestions: the previous round never flashes', async () => {
  const env = await boot(fakeForm({}))
  const host = heldFetch()
  try {
    const c = composer('nc12')
    const ui = await mountBoth(env, c)
    await ui.click()
    host.calls[0].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    await ui.click()
    // The user sends; the agent replies.
    c.state.session = { running: true, blank: false }
    await ui.rerender()
    c.state.session = { running: false, blank: false }
    await ui.rerender()
    await ui.click()
    assert.deepEqual(ui.items(), [], 'the previous round is not shown while the new one is on its way')
    assert.equal(ui.placeholders().length, 2, 'placeholders instead')
    host.calls[1].reply({ ok: true, key: 'k2', suggestions: B })
    await flush()
    assert.deepEqual(ui.items().map((i) => i.children[0]), B)
  } finally { host.restore() }
})

test('NC-13 back from another session: kept suggestions wait for the host before they show', async () => {
  const env = await boot(fakeForm({}))
  const host = heldFetch()
  try {
    const c = composer('nc13')
    const first = await mountBoth(env, c)
    await first.click()
    host.calls[0].reply({ ok: true, key: 'k1', suggestions: A })
    await flush()
    await first.click()
    await act(async () => { first.button.unmount(); first.popover.unmount() })
    // The conversation may have moved on while another session showed.
    const ui = await mountBoth(env, c)
    await ui.click()
    assert.deepEqual(ui.items(), [], 'not shown before the host confirms them')
    host.calls[1].reply({ ok: true, key: 'k2', suggestions: B })
    await flush()
    assert.deepEqual(ui.items().map((i) => i.children[0]), B)
  } finally { host.restore() }
})
