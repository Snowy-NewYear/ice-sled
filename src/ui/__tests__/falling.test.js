// 떨어지는 썰매 효과(falling.js) 자동 검사
import { describe, it, expect } from 'vitest'
import { FALL_MS, newlyFallen, fallingFrame, fallingFrames, pruneFalling } from '../falling.js'

const sled = (id, props) => ({ id, owner: 0, x: 50, y: 30, vx: 0, vy: 0, ...props })

describe('떨어지는 썰매 효과', () => {
  it('한 걸음 사이에 없어진 썰매만 효과로 만든다', () => {
    const before = [sled('a', { y: 20.1, vy: -40 }), sled('b')]
    const after = [sled('b')]
    const fx = newlyFallen(before, after, 1000)
    expect(fx).toHaveLength(1)
    expect(fx[0]).toMatchObject({ owner: 0, x: 50, y: 20.1, at: 1000 })
  })

  it('시간이 지나면서 작아지고, FALL_MS가 지나면 끝난다', () => {
    const f = { owner: 1, x: 50, y: 19, vx: 0, vy: -20, at: 1000 }
    expect(fallingFrame(f, 1000).k).toBeCloseTo(1)
    const mid = fallingFrame(f, 1000 + FALL_MS / 2)
    expect(mid.k).toBeCloseTo(0.5)
    expect(mid.y).toBeLessThan(19) // 하던 방향(위)으로 조금 더 간다
    expect(fallingFrame(f, 1000 + FALL_MS)).toBeNull()
  })

  it('썰매가 다 멈춘 뒤에도 시간만 지나면 효과는 사라진다 (잔상 없음)', () => {
    const list = [{ owner: 0, x: 50, y: 19, vx: 0, vy: 0, at: 0 }]
    expect(fallingFrames(list, FALL_MS - 1)).toHaveLength(1)
    expect(fallingFrames(list, FALL_MS + 1)).toHaveLength(0)
    expect(pruneFalling(list, FALL_MS + 1)).toHaveLength(0)
  })
})
