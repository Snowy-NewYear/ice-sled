// 승패 정하기(results.js) 검사
import { test, expect } from 'vitest'
import { matchResults } from '../results.js'

const human = (userId, status = 'playing') => ({ kind: 'human', userId, status })
const bot = { kind: 'bot', userId: null, status: 'bot' }

test('친구와 하기: 이긴 사람 승, 진 사람 패', () => {
  expect(matchResults({ seats: [human('u1'), human('u2')], winner: 1 })).toEqual([
    { userId: 'u1', won: false },
    { userId: 'u2', won: true },
  ])
})

test('컴퓨터와 하기: 내가 이기면 승, 컴퓨터가 이기면 패 (컴퓨터는 기록하지 않음)', () => {
  expect(matchResults({ seats: [human('u1'), bot], winner: 0 })).toEqual([{ userId: 'u1', won: true }])
  expect(matchResults({ seats: [human('u1'), bot], winner: 1 })).toEqual([{ userId: 'u1', won: false }])
})

test('손님(계정 없음)은 기록하지 않는다', () => {
  expect(matchResults({ seats: [human(null), human('u2')], winner: 0 })).toEqual([{ userId: 'u2', won: false }])
})

test('나가기로 나간 사람은 그 자리가 이겨도 패', () => {
  expect(matchResults({ seats: [human('u1', 'left'), human('u2')], winner: 0 })).toEqual([
    { userId: 'u1', won: false },
    { userId: 'u2', won: false },
  ])
})

test('이긴 사람 없이 끝난 판: 나간 사람만 패, 끊긴 사람은 기록하지 않음', () => {
  expect(matchResults({ seats: [human('u1', 'left'), bot], winner: null })).toEqual([{ userId: 'u1', won: false }])
  expect(matchResults({ seats: [human('u1', 'away'), human('u2', 'left')], winner: null })).toEqual([
    { userId: 'u2', won: false },
  ])
})

test('잠깐 끊겼던 사람도 이긴 사람이 있으면 원래대로 센다', () => {
  expect(matchResults({ seats: [human('u1', 'away'), bot], winner: 0 })).toEqual([{ userId: 'u1', won: true }])
})
