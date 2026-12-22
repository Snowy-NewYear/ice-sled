// 경기 진행(match.js) 자동 검사: 차례, 라운드, 3판 2승, 승부차기
import { test, expect } from 'vitest'
import { createMatch, throwSled, finishThrow, nextRound, roundWinner } from '../match.js'
import { TARGET } from '../sheet.js'

const Y = TARGET.y // 과녁 중심 높이 (과녁을 옮겨도 테스트가 따라가게)

const P0 = () => 0 // 무작위를 플레이어 0으로 고정
const P1 = () => 0.99 // 무작위를 플레이어 1로 고정
const shot = { angle: 0, power: 0.1 }

// 멈춘 썰매 하나 만들기
const at = (owner, x, y, id = `t${owner}-${x}-${y}`) => ({ id, owner, x, y, vx: 0, vy: 0 })

// 라운드가 끝났을 때 winner가 이기도록 얼음판을 만든다 (null이면 아무도 과녁 안에 없음)
const boardFor = (winner) => (winner === null ? [at(0, 50, 300), at(1, 50, 310)] : [at(winner, 50, Y)])

// 한 라운드를 끝까지 던진다. 마지막 썰매가 멈췄을 때의 얼음판으로 승자를 정한다
function playRound(state, winner) {
  let s = state
  while (s.phase === 'aim') {
    s = throwSled(s, shot)
    const last = s.left[0] + s.left[1] === 0
    s = finishThrow(s, last ? boardFor(winner) : s.sleds.map((x) => ({ ...x, vx: 0, vy: 0 })))
  }
  return s
}

// 여러 라운드 결과를 차례대로 만든다 (라운드 사이 무작위는 random)
function playRounds(winners, random = P0) {
  let s = createMatch(P0)
  for (const w of winners) {
    if (s.phase === 'roundOver') s = nextRound(s, random)
    s = playRound(s, w)
  }
  return s
}

test('처음에는 한 사람이 3개씩, 무작위로 먼저', () => {
  const a = createMatch(P0)
  expect(a).toMatchObject({ phase: 'aim', round: 1, shootout: false, wins: [0, 0], left: [3, 3], sleds: [], winner: null })
  expect(a.first).toBe(0)
  expect(a.current).toBe(0)
  expect(createMatch(P1).current).toBe(1)
})

test('번갈아 던진다: A B A B A B', () => {
  let s = createMatch(P0)
  const order = []
  while (s.phase === 'aim') {
    order.push(s.current)
    s = throwSled(s, shot)
    s = finishThrow(s, s.sleds.map((x) => ({ ...x, vx: 0, vy: 0 })))
  }
  expect(order).toEqual([0, 1, 0, 1, 0, 1])
})

test('던지면 썰매가 생기고 움직이는 상태가 된다', () => {
  const s = throwSled(createMatch(P0), shot)
  expect(s.phase).toBe('moving')
  expect(s.sleds).toHaveLength(1)
  expect(s.sleds[0].owner).toBe(0)
  expect(s.left).toEqual([2, 3])
})

test('썰매 이름표는 겹치지 않는다', () => {
  let s = createMatch(P0)
  s = finishThrow(throwSled(s, shot), [])
  s = throwSled(s, shot)
  s = finishThrow(s, s.sleds)
  s = throwSled(s, shot)
  const ids = s.sleds.map((x) => x.id)
  expect(new Set(ids).size).toBe(ids.length)
})

test('움직이는 중에는 던질 수 없다', () => {
  const moving = throwSled(createMatch(P0), shot)
  expect(throwSled(moving, shot)).toBe(moving)
})

test('과녁 안 가장 가까운 썰매의 주인이 라운드를 이긴다', () => {
  expect(roundWinner([at(0, 50, Y + 10), at(1, 50, Y + 4)])).toBe(1)
  expect(roundWinner([at(0, 52, Y), at(1, 50, Y + 20)])).toBe(0)
})

test('과녁 안에 아무것도 없으면 무승부', () => {
  expect(roundWinner([at(0, 50, 200)])).toBe(null)
  expect(roundWinner([])).toBe(null)
})

test('과녁 밖 썰매는 세지 않는다', () => {
  expect(roundWinner([at(0, 50, Y + 59), at(1, 50, Y + 25)])).toBe(1)
  // 흰 부분에 걸친 썰매 둘: 무승부가 아니라 더 가까운 쪽이 이긴다 (사용자 피드백 2026-12-22)
  expect(roundWinner([at(0, 50, Y + 56), at(1, 50, Y + 53)])).toBe(1)
})

test('거리가 똑같으면 무승부', () => {
  expect(roundWinner([at(0, 45, Y), at(1, 55, Y)])).toBe(null)
})

test('라운드가 끝나면 결과가 기록된다', () => {
  const s = playRounds([1])
  expect(s.phase).toBe('roundOver')
  expect(s.wins).toEqual([0, 1])
  expect(s.history).toEqual([{ round: 1, winner: 1 }])
})

test('2승하면 바로 경기 끝', () => {
  const s = playRounds([1, 1])
  expect(s.phase).toBe('matchOver')
  expect(s.winner).toBe(1)
  expect(s.history).toHaveLength(2)
})

// 마지막에 던지는 쪽이 유리해서 진 사람이 뒷순서 (수정 요청 2026-12-21)
test('다음 라운드는 얼음판을 비우고 이긴 사람이 먼저, 진 사람이 나중에 던진다', () => {
  const s = nextRound(playRounds([1]))
  expect(s).toMatchObject({ phase: 'aim', round: 2, sleds: [], left: [3, 3], first: 1, current: 1 })
  const t = nextRound(playRounds([0]))
  expect(t.first).toBe(0)
})

test('무승부 다음 라운드는 앞 라운드와 순서를 바꾼다', () => {
  // 1라운드는 플레이어 0이 먼저 (createMatch(P0))
  expect(nextRound(playRounds([null])).first).toBe(1)
  // 2라운드 플레이어 1이 먼저 → 또 무승부면 3라운드는 플레이어 0이 먼저
  expect(nextRound(playRounds([null, null])).first).toBe(0)
})

test('3라운드 뒤 1승 1패 1무면 승부차기, 썰매 1개씩', () => {
  const s = playRounds([0, 1, null])
  expect(s.phase).toBe('roundOver')
  const t = nextRound(s, P0)
  expect(t).toMatchObject({ round: 4, shootout: true, left: [1, 1] })
})

test('승부차기 승자가 경기를 이긴다', () => {
  const s = playRounds([0, 1, null, 1])
  expect(s.phase).toBe('matchOver')
  expect(s.winner).toBe(1)
})

test('승부차기에서 둘 다 과녁 밖이면 또 승부차기', () => {
  const s = playRounds([0, 1, null, null])
  expect(s.phase).toBe('roundOver')
  const t = nextRound(s, P0)
  expect(t).toMatchObject({ round: 5, shootout: true, left: [1, 1] })
  expect(playRounds([0, 1, null, null, 0]).winner).toBe(0)
})

test('3라운드 뒤 승수가 많은 쪽이 이긴다 (1승 2무)', () => {
  const s = playRounds([null, 0, null])
  expect(s.phase).toBe('matchOver')
  expect(s.winner).toBe(0)
})

test('3라운드 뒤 0승 0승(3무)이면 승부차기', () => {
  const s = playRounds([null, null, null])
  expect(s.phase).toBe('roundOver')
  expect(nextRound(s, P0).shootout).toBe(true)
})
