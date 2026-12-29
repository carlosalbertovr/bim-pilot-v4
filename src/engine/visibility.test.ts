import { expect, it } from 'vitest'
import { ALL_VISIBLE, hide, isEverythingVisible, isolate, isVisible, show } from './visibility'

const wall = { modelId: 'a', localId: 1 }
const door = { modelId: 'a', localId: 2 }
const curtainWall = { modelId: 'a', localId: 3, parts: [31, 32] }
const panel = { modelId: 'a', localId: 31 }
const beam = { modelId: 'b', localId: 1 }

it('hides and shows without mixing models', () => {
  const hidden = hide(ALL_VISIBLE, [wall])
  expect([wall, door, beam].map((ref) => isVisible(hidden, ref))).toEqual([false, true, true])
  expect(isEverythingVisible(show(hidden, [wall]))).toBe(true)
})

it('keeps an element visible while one of its parts is', () => {
  const one = hide(ALL_VISIBLE, [panel])
  expect(isVisible(one, curtainWall)).toBe(true)
  const all = hide(ALL_VISIBLE, [curtainWall])
  expect([curtainWall, panel].map((ref) => isVisible(all, ref))).toEqual([false, false])
})

it('isolates in the models that are on, and can hide and show on top', () => {
  const alone = isolate([wall, door], ['a'])
  expect([wall, door, panel, beam].map((ref) => isVisible(alone, ref))).toEqual([true, true, false, true])
  expect(isVisible(hide(alone, [door]), door)).toBe(false)
  const more = show(alone, [panel, beam])
  expect([wall, panel, beam].map((ref) => isVisible(more, ref))).toEqual([true, true, true])
  expect(isVisible(isolate([wall], ['a', 'b']), beam)).toBe(false)
})
