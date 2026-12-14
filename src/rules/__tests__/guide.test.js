// 힘 가이드(guide.js) 자동 검사
import { test, expect } from 'vitest'
import { guidePower } from '../guide.js'
import { launch, simulate } from '../physics.js'
import { distanceToCenter } from '../sheet.js'

// 그 각도·힘으로 혼자 던졌을 때 과녁 중심까지 거리 (판 밖으로 빠지면 무한대)
const at = (angle, power) => {
  const r = simulate([launch(0, { angle, power }, 'g')])
  return r.length ? distanceToCenter(r[0]) : Infinity
}

test('가이드 힘으로 곧게 던지면 과녁 중심 3칸 안에 멈춘다', () => {
  expect(at(0, guidePower(0))).toBeLessThanOrEqual(3)
})

test('비스듬히 던져도 가이드 힘이 중심에 가장 가깝다', () => {
  for (const angle of [-12, 7]) {
    const p = guidePower(angle)
    expect(at(angle, p)).toBeLessThanOrEqual(at(angle, p + 0.03))
    expect(at(angle, p)).toBeLessThanOrEqual(at(angle, p - 0.03))
  }
})

test('가이드 힘은 언제나 0~1', () => {
  for (const angle of [-25, 0, 25]) {
    const p = guidePower(angle)
    expect(p).toBeGreaterThanOrEqual(0)
    expect(p).toBeLessThanOrEqual(1)
  }
})
