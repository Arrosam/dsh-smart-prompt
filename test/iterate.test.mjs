// Iterate (user decisions): a third capsule segment refines the refined prompt again, in the mode
// that made it; Revert steps back one version per click; Retry redoes the step Revert would undo.
// Runs against the BUILT bundle (lib/client.js), as the harness loads it.

import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import React from 'react'
import TestRenderer from 'react-test-renderer'

const require = createRequire(import.meta.url)
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { act } = TestRenderer

async function boot() {
  let captured = null
  globalThis.window = {
    __ModuleLoader__: { load: (m) => { captured = m } },
    localStorage: { getItem: () => '1', setItem() {} },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
  }
  await import('../lib/client.js?iterate=' + String(Date.now()) + Math.random())
  const module = captured.factory((id) => {
    if (id === 'react') return React
    if (id === 'react-dom') return require('react-dom')
    if (id === 'react/jsx-runtime') return require('react/jsx-runtime')
    throw new Error('unexpected external: ' + id)
  })
  const registered = []
  const ctx = {
    slots: {
      inject(_seat, fn) { const it = fn(); if (it !== undefined && typeof it.next === 'function') it.next(); return () => {} },
      register(options, component) { registered.push({ options, component }); return () => {} },
    },
    locale: { register() { return () => {} }, bind() { return (k) => k } },
    effect(fn) { return fn() },
    get: () => undefined,
  }
  await act(async () => { module.apply(ctx) })
  return registered.find((r) => r.options.id === 'dsh-smart-prompt-button').component
}

/** Host that answers each /improve with `v<n>` and reports the mode it was asked for (or `standard`). */
function versionHost(failOn = new Set()) {
  const bodies = []
  const original = globalThis.fetch
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body)
    bodies.push(body)
    const n = bodies.length
    if (failOn.has(n)) return { json: async () => ({ ok: false, code: 'UPSTREAM', message: 'down' }) }
    const mode = body.mode ?? 'standard'
    return { json: async () => ({ ok: true, text: 'v' + String(n), meta: { mode, model: 'p/m', ratio: 1, ratioLabel: '1x', elapsedMs: 1, anchors: { total: 0, kept: 0, reinjected: 0 }, note: '', contextUsed: 'none' } }) }
  }
  return { bodies, restore: () => { globalThis.fetch = original } }
}

async function mountLive(button, sessionId, initial) {
  const live = { draft: initial }
  const actions = { setDraft: (text) => { live.draft = text } }
  const props = () => ({ sessionId, useInput: (s) => s({ draft: live.draft, phase: 'plain' }), inputActions: actions, t: (k) => k })
  let renderer
  await act(async () => { renderer = TestRenderer.create(React.createElement(button, props())) })
  const rerender = () => act(async () => { renderer.update(React.createElement(button, props())) })
  const find = (className) => renderer.root.findAllByProps({ className })
  const press = async (className) => {
    await act(async () => { find(className)[0].props.onClick({ detail: 0 }); await new Promise((r) => setTimeout(r, 0)) })
    await rerender()
  }
  return Object.assign(live, { rerender, find, press })
}

test('IT-1 the refined capsule has a third Iterate segment', async () => {
  const button = await boot()
  const host = versionHost()
  try {
    const live = await mountLive(button, 'it1', 'draft')
    await live.press('dip-btn')
    assert.equal(live.draft, 'v1')
    assert.equal(live.find('dip-revert').length, 1)
    assert.equal(live.find('dip-retry').length, 1)
    assert.equal(live.find('dip-iterate').length, 1)
    assert.equal(live.find('dip-divider').length, 2, 'three segments, two dividers')
  } finally { host.restore() }
})

test('IT-2 Iterate refines the refined prompt in the mode that made it', async () => {
  const button = await boot()
  const host = versionHost()
  try {
    const live = await mountLive(button, 'it2', 'draft')
    await live.press('dip-btn')
    assert.equal(host.bodies[0].mode, undefined, 'the star leaves the mode to the settings page')
    await live.press('dip-iterate')
    assert.equal(host.bodies[1].text, 'v1', 'Iterate sends the refined prompt')
    assert.equal(host.bodies[1].mode, 'standard', 'in the mode the host reported for v1')
    assert.equal(live.draft, 'v2')
    assert.equal(live.find('dip-iterate').length, 1, 'the capsule stays for further iterates')
  } finally { host.restore() }
})

test('IT-3 Revert steps back one version per click, down to the original draft', async () => {
  const button = await boot()
  const host = versionHost()
  try {
    const live = await mountLive(button, 'it3', 'draft')
    await live.press('dip-btn')
    await live.press('dip-iterate')
    await live.press('dip-iterate')
    assert.equal(live.draft, 'v3')
    await live.press('dip-revert')
    assert.equal(live.draft, 'v2', 'back to the previous refined prompt')
    assert.equal(live.find('dip-revert').length, 1, 'still refined: the capsule stays')
    await live.press('dip-revert')
    assert.equal(live.draft, 'v1')
    await live.press('dip-revert')
    assert.equal(live.draft, 'draft', 'then the original draft')
    assert.equal(live.find('dip-btn').length, 1, 'and the star returns')
  } finally { host.restore() }
})

test('IT-4 after an Iterate, Retry redoes that iterate from the previous version, same mode', async () => {
  const button = await boot()
  const host = versionHost()
  try {
    const live = await mountLive(button, 'it4', 'draft')
    await live.press('dip-btn')
    await live.press('dip-iterate')
    await live.press('dip-retry')
    assert.equal(host.bodies[2].text, 'v1', 'Retry starts from the version the iterate built on')
    assert.equal(host.bodies[2].mode, 'standard')
    assert.equal(live.draft, 'v3')
    await live.press('dip-revert')
    assert.equal(live.draft, 'v1', 'Revert still steps back one version after a Retry')
  } finally { host.restore() }
})

test('IT-5 a failed Iterate keeps the version it started from and its capsule', async () => {
  const button = await boot()
  const host = versionHost(new Set([2]))
  try {
    const live = await mountLive(button, 'it5', 'draft')
    await live.press('dip-btn')
    await live.press('dip-iterate')
    assert.equal(live.draft, 'v1', 'the composer is untouched')
    assert.equal(live.find('dip-iterate').length, 1, 'the capsule stays')
    await live.press('dip-revert')
    assert.equal(live.draft, 'draft', 'Revert from v1 goes to the draft')
  } finally { host.restore() }
})

test('IT-6 a new refine from the star starts a fresh trail', async () => {
  const button = await boot()
  const host = versionHost()
  try {
    const live = await mountLive(button, 'it6', 'draft')
    await live.press('dip-btn')
    await live.press('dip-iterate')
    live.draft = 'another draft'
    await live.rerender()
    await live.press('dip-btn')
    assert.equal(host.bodies[2].mode, undefined)
    await live.press('dip-revert')
    assert.equal(live.draft, 'another draft', 'the earlier iterations are gone')
  } finally { host.restore() }
})
