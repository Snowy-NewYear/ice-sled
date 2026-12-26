import { expect, test } from 'vitest'
import { askLook, dressed, lookData, myWear, parseLook, realAnimal, takeAnswer } from '../look.js'
import { mySide } from '../perspective.js'

const wear = '{"top":"top_pirate"}'
const good = { v: 1, a: 'tiger', w: wear, cw: 56, ch: 48, ox: 12, oy: 14, img: 'data:image/png;base64,AAAA' }

test('마을에서 받은 내 모습: 지금 옷과 같으면 쓴다', () => {
  expect(parseLook(JSON.stringify(good), wear)?.a).toBe('tiger')
  expect(parseLook(JSON.stringify({ ...good, w: '' }), null)?.a).toBe('tiger')
})

test('옷이 다르거나 없거나 깨졌으면 안 쓴다 (기본 동물로)', () => {
  expect(parseLook(JSON.stringify(good), '{}')).toBeNull()
  expect(parseLook(null, wear)).toBeNull()
  expect(parseLook('{깨짐', wear)).toBeNull()
  expect(parseLook(JSON.stringify({ ...good, img: 'https://x/y.png' }), wear)).toBeNull()
})

test('옷 입은 상대: 동물 이름과 옷을 함께 넘기고, 진짜 동물 이름을 다시 꺼낸다', () => {
  expect(dressed('tiger', wear)).toBe(`tiger|${wear}`)
  expect(realAnimal(dressed('tiger', wear))).toBe('tiger')
  expect(dressed('tiger', '')).toBe('tiger')
  expect(dressed('tiger', undefined)).toBe('tiger') // 옷을 안 알려 주는 예전 서버
  expect(lookData('tiger')).toBeNull()
  expect(myWear({ getItem: () => '{ "top": "top_pirate" }' })).toBe(wear)
})

test('내 쪽에서 보기: 옷도 자리와 함께 바뀐다', () => {
  expect(mySide({ wears: ['가', '나'] }, 1).wears).toEqual(['나', '가'])
})

test('상대 옷은 마을에 한 번만 물어보고, 마을이 보낸 물어본 그림만 쓴다', () => {
  globalThis.Image = class {}
  const sent = []
  const parent = { postMessage: (message) => sent.push(message) }
  const win = { parent, location: { origin: 'https://newsnowyear.me' }, addEventListener: () => {} }
  const answer = (look, from = {}) => takeAnswer({ data: { sv: 1, type: 'look', look }, source: parent, origin: 'https://newsnowyear.me', ...from }, win)
  const key = dressed('tiger', wear)
  answer(good) // 묻지도 않은 그림
  expect(lookData(key)).toBeNull()
  askLook(key, win)
  askLook(key, win)
  expect(sent).toEqual([{ sv: 1, type: 'look', animal: 'tiger', wear }])
  answer(good, { source: {} })
  answer(good, { origin: 'https://example.com' })
  answer({ ...good, img: 'https://x/y.png' })
  expect(lookData(key)).toBeNull()
  answer(good)
  expect(lookData(key)).toEqual(good)
  delete globalThis.Image
})
