// 마을 캐릭터 읽기(character.js) 자동 검사
import { test, expect } from 'vitest'
import { ANIMALS, myAnimal, rivalAnimal } from '../character.js'

const storage = (data) => ({ getItem: (k) => (k in data ? data[k] : null) })

test('동물은 마을의 12가지', () => {
  expect(ANIMALS).toHaveLength(12)
  expect(ANIMALS).toContain('rabbit')
})

test('마을에서 고른 동물을 읽는다 (sv_char)', () => {
  expect(myAnimal(storage({ sv_char: JSON.stringify({ animal: 'tiger', t: 1 }) }))).toBe('tiger')
})

test('예전 저장값 sv_animal도 읽는다', () => {
  expect(myAnimal(storage({ sv_animal: JSON.stringify('pig') }))).toBe('pig')
  expect(myAnimal(storage({ sv_animal: 'cow' }))).toBe('cow')
})

test('없거나 모르는 동물이면 토끼', () => {
  expect(myAnimal(storage({}))).toBe('rabbit')
  expect(myAnimal(storage({ sv_char: JSON.stringify({ animal: 'unicorn' }) }))).toBe('rabbit')
  expect(myAnimal(storage({ sv_char: '{깨진' }))).toBe('rabbit')
  expect(myAnimal(undefined)).toBe('rabbit')
})

test('상대 동물은 나와 다르다', () => {
  for (const a of ANIMALS) {
    expect(rivalAnimal(a)).not.toBe(a)
    expect(ANIMALS).toContain(rivalAnimal(a))
  }
})
