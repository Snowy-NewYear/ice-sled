// 게임 방법: 처음 들어온 사람에게만 저절로 열리는지
import { describe, it, expect } from 'vitest'
import { shouldAutoOpen, markSeen } from '../Tutorial.jsx'

// 브라우저 기억 장소(localStorage) 흉내
function fakeStorage() {
  const m = new Map()
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }
}

describe('게임 방법 자동 열기', () => {
  it('처음이면 열고, 한 번 보면 다음부터는 열지 않는다', () => {
    const s = fakeStorage()
    expect(shouldAutoOpen(s)).toBe(true)
    markSeen(s)
    expect(shouldAutoOpen(s)).toBe(false)
  })
  it('기억 장소를 못 쓰는 브라우저면 열지 않고, 오류도 나지 않는다', () => {
    const broken = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }
    expect(shouldAutoOpen(broken)).toBe(false)
    expect(() => markSeen(broken)).not.toThrow()
  })
})
