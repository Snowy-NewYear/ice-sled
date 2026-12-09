// 썰매끼리 부딪힘과 끝까지 계산하기(simulate) 자동 검사
import { test, expect } from 'vitest'
import { step, simulate, isSettled } from '../physics.js'
import { SLED_RADIUS, START } from '../sheet.js'

const sled = (id, props) => ({ id, owner: 0, vx: 0, vy: 0, ...props })

// 맞은 썰매(id 'b')가 움직이기 시작할 때까지 step을 반복한다
function untilHit(sleds) {
  let now = sleds
  for (let i = 0; i < 1000; i++) {
    now = step(now)
    if (now.find((s) => s.id === 'b').vy !== 0 || now.find((s) => s.id === 'b').vx !== 0) return now
  }
  throw new Error('부딪히지 않았다')
}

test('정면으로 맞으면 맞은 썰매가 앞으로 밀려나고 쏜 썰매는 거의 멈춘다', () => {
  const [a, b] = untilHit([sled('a', { x: 50, y: 212, vy: -100 }), sled('b', { x: 50, y: 200 })])
  expect(b.vy).toBeLessThanOrEqual(-80)
  expect(Math.abs(a.vy)).toBeLessThanOrEqual(15)
})

test('비스듬히 맞으면 양쪽으로 갈라진다', () => {
  const [a, b] = untilHit([sled('a', { x: 50, y: 212, vy: -100 }), sled('b', { x: 54, y: 200 })])
  expect(b.vx).toBeGreaterThan(0)
  expect(a.vx).toBeLessThan(0)
})

test('겹친 채 시작해도 떼어 놓고 멈춘다', () => {
  const result = simulate([
    sled('a', { x: START.x, y: START.y, vy: -50 }),
    sled('b', { x: START.x, y: START.y }),
  ])
  expect(result).toHaveLength(2)
  const gap = Math.hypot(result[0].x - result[1].x, result[0].y - result[1].y)
  expect(gap).toBeGreaterThanOrEqual(2 * SLED_RADIUS - 0.01)
  expect(isSettled(result)).toBe(true)
})

test('모서리에 몰려도 숫자가 깨지지 않고 멈춘다', () => {
  const result = simulate([
    sled('a', { x: 5, y: 415 }),
    sled('b', { x: 15, y: 415 }),
    sled('c', { x: 5, y: 405 }),
    sled('d', { x: 15, y: 405 }),
    sled('e', { x: 40, y: 380, vx: -120, vy: 120 }),
  ])
  for (const s of result) {
    for (const v of [s.x, s.y, s.vx, s.vy]) expect(Number.isFinite(v)).toBe(true)
  }
  expect(isSettled(result)).toBe(true)
})

test('같은 입력이면 결과가 언제나 같다', () => {
  const input = [
    sled('a', { x: 48, y: 390, vx: 10, vy: -140 }),
    sled('b', { x: 52, y: 120 }),
    sled('c', { x: 40, y: 80 }),
  ]
  expect(simulate(input)).toEqual(simulate(input))
})

test('simulate는 입력 배열을 바꾸지 않는다', () => {
  const input = [sled('a', { x: 50, y: 390, vy: -120 }), sled('b', { x: 50, y: 150 })]
  const copy = structuredClone(input)
  simulate(input)
  expect(input).toEqual(copy)
})

test('시간 안에 안 멈추면 강제로 멈춘다', () => {
  const result = simulate([sled('a', { x: 50, y: 300, vx: 100 })], 0.1)
  expect(isSettled(result)).toBe(true)
})
