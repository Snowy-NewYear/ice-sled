import { describe, it, expect } from 'vitest'
import { myPlayerId, SERVER_URL } from '../server.js'

// 가짜 저장소
const fakeStorage = () => {
  const data = {}
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v } }
}

describe('myPlayerId', () => {
  it('같은 저장소에서 두 번 부르면 같은 값', () => {
    const s = fakeStorage()
    expect(myPlayerId(s)).toBe(myPlayerId(s))
  })
  it('다른 저장소(다른 탭)면 다른 값', () => {
    expect(myPlayerId(fakeStorage())).not.toBe(myPlayerId(fakeStorage()))
  })
  it("'sled.playerId' 키에 저장한다", () => {
    const s = fakeStorage()
    expect(s.getItem('sled.playerId')).toBeNull()
    const id = myPlayerId(s)
    expect(s.getItem('sled.playerId')).toBe(id)
  })
  it('저장소가 오류를 던져도 문자열을 돌려준다', () => {
    const broken = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }
    expect(typeof myPlayerId(broken)).toBe('string')
    expect(myPlayerId(broken)).not.toBe(myPlayerId(broken))
  })
  it('서버 주소 기본값', () => {
    expect(typeof SERVER_URL).toBe('string')
  })
})
