// 컴퓨터 상대(bot.js) 자동 검사
import { test, expect } from 'vitest'
import { chooseShot, choosePower, BOT_MISS, STAND_IN_MISS } from '../bot.js'
import { createMatch, roundWinner } from '../match.js'
import { launch, simulate } from '../physics.js'
import { distanceToCenter, inTarget, MAX_ANGLE } from '../sheet.js'

const NO_MISS = () => 0.5 // 빗나감 0

// 컴퓨터(플레이어 1) 차례인 경기 상태. sleds: 이미 얼음판에 있는 썰매
const botTurn = (sleds = []) => ({ ...createMatch(() => 0.99), sleds, thrown: sleds.length })

// 고른 샷을 실제로 던져서 멈춘 결과
function play(state, shot) {
  return simulate([...state.sleds, launch(state.current, shot, 'bot')])
}

test('빈 얼음판에서는 과녁 안쪽 원에 넣는다', () => {
  const state = botTurn()
  const result = play(state, chooseShot(state, NO_MISS))
  const mine = result.find((s) => s.id === 'bot')
  expect(distanceToCenter(mine)).toBeLessThanOrEqual(8)
})

test('상대 썰매가 중앙에 있으면 쳐내서 라운드를 가져온다', () => {
  const state = botTurn([{ id: '0-1', owner: 0, x: 50, y: 70, vx: 0, vy: 0 }])
  const result = play(state, chooseShot(state, NO_MISS))
  expect(roundWinner(result)).toBe(1)
})

test('고른 샷은 언제나 범위 안', () => {
  for (const r of [() => 0, () => 1, NO_MISS]) {
    const shot = chooseShot(botTurn(), r)
    expect(Math.abs(shot.angle)).toBeLessThanOrEqual(MAX_ANGLE)
    expect(shot.power).toBeGreaterThanOrEqual(0)
    expect(shot.power).toBeLessThanOrEqual(1)
  }
})

test('빗나감이 있다', () => {
  const state = botTurn()
  expect(chooseShot(state, () => 0)).not.toEqual(chooseShot(state, () => 1))
})

test('얼음판에 썰매가 많아도 빨리 고른다 (폰에서 화면이 멈추지 않게)', () => {
  const sleds = [
    { id: '0-1', owner: 0, x: 50, y: 70, vx: 0, vy: 0 },
    { id: '1-2', owner: 1, x: 40, y: 150, vx: 0, vy: 0 },
    { id: '0-3', owner: 0, x: 60, y: 200, vx: 0, vy: 0 },
    { id: '1-4', owner: 1, x: 55, y: 85, vx: 0, vy: 0 },
    { id: '0-5', owner: 0, x: 45, y: 60, vx: 0, vy: 0 },
  ]
  const state = botTurn(sleds)
  // 첫 실행은 코드를 데우는 시간이 섞여서 들쭉날쭉하다. 한 번 데운 뒤 세 번 재서 가운데 값을 본다
  chooseShot(state, NO_MISS)
  const times = [0, 1, 2].map(() => {
    const t0 = performance.now()
    chooseShot(state, NO_MISS)
    return performance.now() - t0
  }).sort((a, b) => a - b)
  // 목표는 브라우저·Node에서 250ms 안 (2026-12-11 Node에서 약 150~200ms).
  // 테스트 도구 안에서는 같은 코드가 약 2배 느리게 재져서 여기서는 500ms를 기준으로 본다
  expect(times[1]).toBeLessThan(500)
})

// 같은 시드면 같은 수열이 나오는 무작위 (테스트가 매번 같은 결과를 내도록)
function mulberry32(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 빈 얼음판에서 miss 크기로 n번 던져 과녁 안에 들어간 비율
function inTargetRate(miss, n = 200, seed = 1) {
  const rnd = mulberry32(seed)
  const state = botTurn()
  let hits = 0
  for (let i = 0; i < n; i++) {
    const mine = play(state, chooseShot(state, rnd, miss)).find((s) => s.id === 'bot')
    if (mine && inTarget(mine)) hits++
  }
  return hits / n
}

test('대신 던지기(STAND_IN_MISS)는 과녁 안 비율이 10% 안팎이다', () => {
  const rate = inTargetRate(STAND_IN_MISS)
  expect(rate).toBeGreaterThanOrEqual(0.05)
  expect(rate).toBeLessThanOrEqual(0.15)
}, 60000)

test('컴퓨터와 하기(BOT_MISS)는 대신 던지기보다 과녁에 더 잘 넣는다', () => {
  expect(inTargetRate(BOT_MISS)).toBeGreaterThan(inTargetRate(STAND_IN_MISS))
}, 60000)

test('choosePower: 고정한 각도로 던져 과녁 안에 넣는 힘(0~1)을 고른다', () => {
  const state = botTurn()
  const power = choosePower(state, 12, NO_MISS)
  expect(power).toBeGreaterThanOrEqual(0)
  expect(power).toBeLessThanOrEqual(1)
  const mine = play(state, { angle: 12, power }).find((s) => s.id === 'bot')
  expect(inTarget(mine)).toBe(true)
})
