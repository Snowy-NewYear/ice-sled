// 로그인 읽기(auth.js) 검사
import { test, expect } from 'vitest'
import { isAuthConfigured, freshToken, pickMine } from '../auth.js'

test('주소와 공개 키가 둘 다 있어야 로그인이 켜진다', () => {
  expect(isAuthConfigured({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' })).toBe(true)
  expect(isAuthConfigured({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBe(false)
  expect(isAuthConfigured({})).toBe(false)
})

test('로그인 표: 로그인했으면 표, 아니면 null, 오류가 나도 null', async () => {
  const sb = (session) => ({ auth: { getSession: async () => ({ data: { session } }) } })
  expect(await freshToken(sb({ access_token: 'abc' }))).toBe('abc')
  expect(await freshToken(sb(null))).toBeNull()
  expect(await freshToken({ auth: { getSession: async () => { throw new Error('x') } } })).toBeNull()
})

test('승률 표에서 내 줄(me)만 골라 승·판 수를 돌려준다', () => {
  const rows = [
    { nick: '다른 사람', wins: 5, plays: 6, me: false },
    { nick: '나', wins: 2, plays: 3, me: true },
  ]
  expect(pickMine(rows)).toEqual({ wins: 2, plays: 3 })
  expect(pickMine([{ nick: '다른 사람', wins: 1, plays: 1, me: false }])).toEqual({ wins: 0, plays: 0 }) // 아직 안 해 봄
  expect(pickMine(null)).toEqual({ wins: 0, plays: 0 })
})
