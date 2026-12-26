// 이모지 목록(emojis.js) 자동 검사
import { test, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { EMOJIS, isEmoji } from '../emojis.js'

test('이모지는 6개이고, 저마다 그림 파일이 있다', () => {
  expect(EMOJIS).toHaveLength(6)
  for (const { id } of EMOJIS) expect(existsSync(`public/emoji/${id}.png`)).toBe(true)
})

test('목록에 있는 이모지만 맞다고 한다', () => {
  expect(isEmoji('heart')).toBe(true)
  for (const bad of ['poop', '', null, undefined, 3, {}, '__proto__']) expect(isEmoji(bad)).toBe(false)
})
