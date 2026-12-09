// 컴퓨터 상대(bot.js) 자동 검사
import { test, expect } from 'vitest'
import { chooseShot } from '../bot.js'
import { createMatch, roundWinner } from '../match.js'
import { launch, simulate } from '../physics.js'
import { distanceToCenter, MAX_ANGLE } from '../sheet.js'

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
  const t0 = performance.now()
  chooseShot(state, NO_MISS)
  expect(performance.now() - t0).toBeLessThan(250)
})
