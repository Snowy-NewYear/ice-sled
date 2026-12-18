import { expect, test } from 'vitest'
import { DIRECTIONS, crashes, makeSled, nextGap, pickSled, sledAt } from '../parade.js'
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

// 썰매 하나를 직접 만든다 (from → to, duration초)
const sled = (from, to, duration, age = 0) => ({ dir: 'right', from, to, duration, age, animal: ANIMALS[0], sled: 0 })

test('가로로 가는 썰매와 세로로 가는 썰매가 같은 때 같은 자리를 지나면 부딪힌다', () => {
  const across = sled({ x: 0, y: 100 }, { x: 200, y: 100 }, 2) // 1초에 (100,100)
  const down = sled({ x: 100, y: 0 }, { x: 100, y: 200 }, 2) // 1초에 (100,100)
  expect(crashes(across, down)).toBe(true)
})

test('길이 엇갈려도 지나가는 때가 다르면 부딪히지 않는다', () => {
  const across = sled({ x: 0, y: 100 }, { x: 200, y: 100 }, 2, 1.9) // 이미 거의 다 지나감
  const down = sled({ x: 100, y: 0 }, { x: 100, y: 200 }, 2)
  expect(crashes(across, down)).toBe(false)
})

test('새 썰매는 지나가는 썰매들과 부딪히지 않는 것만 고르고, 마땅한 것이 없으면 null', () => {
  for (let i = 0; i < 200; i++) {
    const list = [makeSled(300, 200), makeSled(300, 200)].filter((s, k, arr) => k === 0 || !crashes(s, arr[0]))
    const s = pickSled(300, 200, list)
    if (s) expect(list.some((o) => crashes(s, o))).toBe(false)
  }
  // 화면을 꽉 채운 썰매들 사이에는 자리가 없다
  const wall = Array.from({ length: 30 }, (_, k) => sled({ x: -24, y: k * 10 }, { x: 324, y: k * 10 }, 0.5))
  expect(pickSled(300, 200, wall)).toBe(null)
})
