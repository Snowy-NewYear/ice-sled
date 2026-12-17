// 서버의 썰매 한 판 테스트 (가짜 시계로 15초·1초·3초 예약을 빨리 감는다)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createGame } from '../game.js'
import { launch, simulateTimed } from '../../src/rules/physics.js'

// 두 사람: 자리 0 = p1, 자리 1 = p2
const players = [
  { playerId: 'p1', name: '하나', animal: 'rabbit' },
  { playerId: 'p2', name: '두리', animal: 'fox' },
]
// 늘 0.3을 돌려주는 무작위 → 첫 라운드는 자리 0(p1)이 먼저 던진다
const random = () => 0.3
const ids = ['p1', 'p2']

// 게임을 만들고 시작한다. 받은 onUpdate / onEnd를 기록해 둔다
function setup(options = {}) {
  const onUpdate = vi.fn()
  const onEnd = vi.fn()
  const game = createGame({ players, random, onUpdate, onEnd, ...options })
  game.start()
  return { game, onUpdate, onEnd }
}

// 지금 차례 사람이 직접 던진다 (자리 0은 과녁 쪽으로, 자리 1은 옆으로 약하게)
function throwNow(game) {
  const v = game.view()
  const pid = ids[v.match.current]
  if (v.match.current === 0) {
    game.angle(pid, 0)
    game.power(pid, 0.8)
  } else {
    game.angle(pid, 40)
    game.power(pid, 0.3)
  }
}

// 썰매가 멈추고 정리될 때까지 시계를 감는다 (움직이는 시간 + 300ms)
function settle(game) {
  vi.advanceTimersByTime(game.view().lastThrow.ms + 300)
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('썰매 한 판', () => {
  it('시작하면 각도 단계, 15초. 차례가 아닌 사람의 각도는 무시', () => {
    const { game, onUpdate } = setup()
    const v = game.view()
    expect(v.match.current).toBe(0)
    expect(v.stage).toBe('angle')
    expect(v.turnMsLeft).toBe(15000)
    expect(v.standIn).toBe(false)
    expect(v.lastThrow).toBeNull()
    expect(v.seats).toEqual([
      { name: '하나', animal: 'rabbit', status: 'playing' },
      { name: '두리', animal: 'fox', status: 'playing' },
    ])
    expect(onUpdate).toHaveBeenCalled()
    game.angle('p2', 10)
    expect(game.view().stage).toBe('angle')
    expect(game.view().lockedAngle).toBeNull()
    game.stop()
  })

  it('각도 → 힘 단계, 힘을 받으면 던지고 멈출 자리를 미리 계산한다', () => {
    const { game } = setup()
    vi.advanceTimersByTime(5000)
    game.angle('p1', 12)
    let v = game.view()
    expect(v.stage).toBe('power')
    expect(v.lockedAngle).toBe(12)
    expect(v.turnMsLeft).toBe(15000) // 각도를 고정하면 새로 15초
    game.angle('p1', 20) // 같은 메시지 두 번 → 무시
    expect(game.view().lockedAngle).toBe(12)
    game.power('p1', 0.8)
    v = game.view()
    const expected = simulateTimed([launch(0, { angle: 12, power: 0.8 }, '0-1')])
    expect(v.lastThrow).toEqual({
      seq: 1,
      owner: 0,
      id: '0-1',
      shot: { angle: 12, power: 0.8 },
      before: [],
      after: expected.sleds,
      ms: expected.seconds * 1000,
      standIn: false,
    })
    expect(v.match.phase).toBe('moving')
    expect(v.stage).toBeNull()
    expect(v.lockedAngle).toBeNull()
    expect(v.turnMsLeft).toBeNull()
    game.power('p1', 0.8) // 두 번째 힘 → 무시
    expect(game.view().lastThrow.seq).toBe(1)
    game.stop()
  })

  it('숫자가 아닌 값은 무시, 범위 밖은 범위 안으로 자른다', () => {
    const { game } = setup()
    game.angle('p1', 'abc')
    expect(game.view().stage).toBe('angle')
    game.angle('p1', Infinity)
    expect(game.view().stage).toBe('angle')
    game.angle('p1', 99)
    expect(game.view().lockedAngle).toBe(40)
    game.power('p1', NaN)
    expect(game.view().lastThrow).toBeNull()
    game.power('p1', 5)
    expect(game.view().lastThrow.shot).toEqual({ angle: 40, power: 1 })
    game.stop()
  })

  it('멈춘 뒤(움직이는 시간 + 300ms) 상대 차례 각도 단계', () => {
    const { game } = setup()
    game.angle('p1', 0)
    game.power('p1', 0.8)
    const ms = game.view().lastThrow.ms
    vi.advanceTimersByTime(ms + 299)
    expect(game.view().match.phase).toBe('moving')
    vi.advanceTimersByTime(1)
    const v = game.view()
    expect(v.match.phase).toBe('aim')
    expect(v.match.current).toBe(1)
    expect(v.stage).toBe('angle')
    expect(v.turnMsLeft).toBe(15000)
    expect(v.match.sleds).toEqual(game.view().lastThrow.after)
    game.stop()
  })

  it('각도 단계에서 15초가 지나면 컴퓨터가 대신 던지고, 다음 차례는 다시 사람이 둔다', () => {
    const { game } = setup()
    vi.advanceTimersByTime(14999)
    expect(game.view().lastThrow).toBeNull()
    vi.advanceTimersByTime(1)
    const v = game.view()
    expect(v.lastThrow.seq).toBe(1)
    expect(v.lastThrow.owner).toBe(0)
    expect(v.lastThrow.standIn).toBe(true)
    // 늦게 온 각도·힘 → 무시
    game.angle('p1', 5)
    game.power('p1', 0.9)
    expect(game.view().lastThrow.seq).toBe(1)
    settle(game)
    throwNow(game) // p2가 직접
    settle(game)
    const w = game.view()
    expect(w.match.current).toBe(0)
    expect(w.standIn).toBe(false) // 시간 초과는 그 동작만: 다음 차례는 p1이 직접
    expect(w.turnMsLeft).toBe(15000)
    game.stop()
  })

  it('각도를 고정한 뒤 시간 초과면 그 각도로 힘만 컴퓨터가 정한다. 늦게 온 힘은 무시', () => {
    const { game } = setup()
    game.angle('p1', 12)
    vi.advanceTimersByTime(15000)
    const v = game.view()
    expect(v.lastThrow.standIn).toBe(true)
    expect(v.lastThrow.shot.angle).toBe(12)
    game.power('p1', 0.9)
    expect(game.view().lastThrow.seq).toBe(1)
    expect(game.view().lastThrow.shot.angle).toBe(12)
    game.stop()
  })

  it('썰매가 움직이는 중에 다음 차례 사람이 끊기면, 멈춘 뒤 1초 뒤 컴퓨터가 던진다', () => {
    const { game } = setup()
    game.angle('p1', 0)
    game.power('p1', 0.8)
    game.setConnected('p2', false)
    expect(game.view().seats[1].status).toBe('away')
    settle(game)
    let v = game.view()
    expect(v.match.current).toBe(1)
    expect(v.stage).toBe('angle')
    expect(v.standIn).toBe(true)
    expect(v.turnMsLeft).toBeNull()
    vi.advanceTimersByTime(999)
    expect(game.view().lastThrow.seq).toBe(1)
    vi.advanceTimersByTime(1)
    v = game.view()
    expect(v.lastThrow.seq).toBe(2)
    expect(v.lastThrow.owner).toBe(1)
    expect(v.lastThrow.standIn).toBe(true)
    game.stop()
  })

  it('라운드 끝 → 3초 뒤 다음 라운드, 경기 끝 → 3초 뒤 onEnd 한 번', () => {
    const { game, onEnd } = setup()
    // 1라운드: 썰매 6개
    for (let i = 0; i < 6; i++) {
      throwNow(game)
      settle(game)
    }
    expect(game.view().match.phase).toBe('roundOver')
    expect(game.view().stage).toBeNull()
    vi.advanceTimersByTime(2999)
    expect(game.view().match.phase).toBe('roundOver')
    vi.advanceTimersByTime(1)
    expect(game.view().match.phase).toBe('aim')
    expect(game.view().match.round).toBe(2)
    expect(game.view().stage).toBe('angle')
    // 경기가 끝날 때까지 계속 (라운드 사이는 3초씩)
    for (let n = 0; n < 60 && game.view().match.phase !== 'matchOver'; n++) {
      if (game.view().match.phase === 'roundOver') vi.advanceTimersByTime(3000)
      throwNow(game)
      settle(game)
    }
    const match = game.view().match
    expect(match.phase).toBe('matchOver')
    expect(onEnd).not.toHaveBeenCalled()
    vi.advanceTimersByTime(3000)
    expect(onEnd).toHaveBeenCalledTimes(1)
    expect(onEnd).toHaveBeenCalledWith({ winner: match.winner, history: match.history })
    expect(game.view().stage).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('한 사람이 나가면 자리 -1, 그 차례는 1초 뒤 컴퓨터. 둘 다 나가면 바로 끝', () => {
    const { game, onEnd } = setup()
    expect(game.seatOf('p1')).toBe(0)
    expect(game.seatOf('p2')).toBe(1)
    expect(game.seatOf('nobody')).toBe(-1)
    game.leave('p1')
    expect(game.seatOf('p1')).toBe(-1)
    expect(game.view().seats[0].status).toBe('left')
    game.setConnected('p1', true) // 나간 자리는 돌아오지 않는다
    expect(game.view().seats[0].status).toBe('left')
    expect(game.view().standIn).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(game.view().lastThrow.standIn).toBe(true)
    expect(game.view().lastThrow.owner).toBe(0)
    expect(onEnd).not.toHaveBeenCalled()
    game.leave('p2')
    expect(onEnd).toHaveBeenCalledTimes(1)
    expect(onEnd.mock.calls[0][0].winner).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('둘 다 끊기면 60초 뒤 끝. 그 전에 한 명 돌아오면 끝나지 않는다', () => {
    // 컴퓨터가 던지는 계산은 오래 걸려서, 이 테스트에서는 컴퓨터 생각 시간을 길게 잡는다
    const { game, onEnd } = setup({ botDelayMs: 1000000 })
    game.setConnected('p1', false)
    game.setConnected('p2', false)
    vi.advanceTimersByTime(59999)
    expect(onEnd).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onEnd).toHaveBeenCalledTimes(1)
    expect(onEnd.mock.calls[0][0].winner).toBeNull()

    const second = setup({ botDelayMs: 1000000 })
    second.game.setConnected('p1', false)
    second.game.setConnected('p2', false)
    vi.advanceTimersByTime(30000)
    second.game.setConnected('p2', true)
    vi.advanceTimersByTime(60000)
    expect(second.onEnd).not.toHaveBeenCalled()
    second.game.stop()
  })

  it('stop() 뒤에는 아무 예약도 남지 않는다', () => {
    const { game } = setup()
    game.angle('p1', 0)
    game.power('p1', 0.8)
    game.stop()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('컴퓨터 자리 (컴퓨터와 하기)', () => {
  // 자리 0 = 사람, 자리 1 = 컴퓨터
  const withBot = [players[0], { playerId: 'bot:p1', name: '컴퓨터', animal: 'dog', bot: true }]

  it('컴퓨터 자리는 처음부터 bot 상태, 끊김·나가기로 바뀌지 않는다', () => {
    const { game } = setup({ players: withBot })
    expect(game.view().seats.map((s) => s.status)).toEqual(['playing', 'bot'])
    game.setConnected('bot:p1', false)
    game.leave('bot:p1')
    expect(game.view().seats[1].status).toBe('bot')
  })

  it('컴퓨터 차례: 1초 뒤 스스로 던지고, "대신 던지기"가 아니다', () => {
    const { game } = setup({ players: withBot })
    throwNow(game) // 사람(자리 0) 먼저
    settle(game)
    const v = game.view()
    expect(v.match.current).toBe(1)
    expect(v.standIn).toBe(false)
    expect(v.turnMsLeft).toBeNull() // 컴퓨터에게는 15초 제한이 없다
    vi.advanceTimersByTime(1000)
    const t = game.view().lastThrow
    expect(t.owner).toBe(1)
    expect(t.standIn).toBe(false)
  })

  it('사람이 나가면 바로 끝난다 (이긴 사람 없음)', () => {
    const { game, onEnd } = setup({ players: withBot })
    game.leave('p1')
    expect(onEnd).toHaveBeenCalledWith({ winner: null, history: [] })
  })
})
