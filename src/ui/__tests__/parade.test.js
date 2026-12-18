import { expect, test } from 'vitest'
import { DIRECTIONS, makeSled, nextGap, sledAt } from '../parade.js'
import { ANIMALS } from '../../net/character.js'

// 정해진 숫자를 차례로 돌려주는 가짜 random
const seq = (...nums) => {
  let i = 0
  return () => nums[i++ % nums.length]
}

test('상하좌우 네 방향 모두 나올 수 있고, 화면 밖에서 나타나 반대편 화면 밖으로 사라진다', () => {
  const W = 130
  const H = 280
  for (let d = 0; d < 4; d++) {
    const s = makeSled(W, H, seq((d + 0.5) / 4, 0.5, 0.5, 0.5, 0.5))
    expect(s.dir).toBe(DIRECTIONS[d])
    const out = (p) => p.x < 0 || p.x > W || p.y < 0 || p.y > H
    expect(out(s.from)).toBe(true)
    expect(out(s.to)).toBe(true)
  }
  expect(makeSled(W, H, seq(0)).dir).toBe('left')
  const right = makeSled(W, H, seq(0.3))
  expect(right.dir).toBe('right')
  expect(right.from.x).toBeLessThan(right.to.x) // 오른쪽으로 간다
  const up = makeSled(W, H, seq(0.6))
  expect(up.dir).toBe('up')
  expect(up.from.y).toBeGreaterThan(up.to.y) // 위로 간다
})

test('지나가는 줄은 가장자리에 붙지 않는다 (10%~90%)', () => {
  const lo = makeSled(100, 200, seq(0, 0))
  const hi = makeSled(100, 200, seq(0, 0.999))
  expect(lo.from.y).toBe(20)
  expect(hi.from.y).toBe(180)
})

test('동물을 정하면 그 동물이, 아니면 12띠 중 하나가 탄다', () => {
  expect(makeSled(100, 100, seq(0.5), 'tiger').animal).toBe('tiger')
  expect(ANIMALS).toContain(makeSled(100, 100, seq(0.5, 0.5, 0.5, 0.99)).animal)
})

test('시간이 지나면 출발점에서 도착점으로 움직이고, 다 가면 done', () => {
  const s = makeSled(100, 100, seq(0.3, 0.5, 0.5))
  expect(sledAt(s)).toEqual({ ...s.from, done: false })
  s.age = s.duration / 2
  expect(sledAt(s).x).toBeCloseTo((s.from.x + s.to.x) / 2)
  s.age = s.duration
  expect(sledAt(s).done).toBe(true)
})

test('다음 썰매는 0.7~1.3초 뒤에 나온다', () => {
  expect(nextGap(seq(0))).toBeCloseTo(0.7)
  expect(nextGap(seq(0.999))).toBeCloseTo(1.3, 2)
})
