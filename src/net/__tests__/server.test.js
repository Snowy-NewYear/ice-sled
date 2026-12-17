import { describe, it, expect, vi, afterEach } from 'vitest'
import { myPlayerId, SERVER_URL, wakeServer } from '../server.js'

// 가짜 저장소
const fakeStorage = () => {
  const data = {}
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v } }
}

describe('myPlayerId', () => {
  afterEach(() => vi.unstubAllGlobals())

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
  it('crypto.randomUUID가 없는 브라우저(집 와이파이의 http 주소, 오래된 아이폰)에서도 서로 다른 문자열', () => {
    vi.stubGlobal('crypto', {})
    const a = myPlayerId(fakeStorage())
    const b = myPlayerId(fakeStorage())
    expect(typeof a).toBe('string')
    expect(a.length).toBeGreaterThan(8)
    expect(a).not.toBe(b)
  })
  it('서버 주소 기본값', () => {
    expect(typeof SERVER_URL).toBe('string')
  })
})

describe('wakeServer', () => {
  it('서버 주소를 한 번 불러 깨운다 (대답은 읽지 않음)', () => {
    const fetcher = vi.fn(() => Promise.resolve())
    wakeServer(fetcher)
    expect(fetcher).toHaveBeenCalledWith(SERVER_URL, { mode: 'no-cors' })
  })
  it('부르기가 실패해도 오류를 던지지 않는다', () => {
    expect(() => wakeServer(() => { throw new Error('x') })).not.toThrow()
    expect(() => wakeServer(() => Promise.reject(new Error('x')))).not.toThrow()
  })
})
