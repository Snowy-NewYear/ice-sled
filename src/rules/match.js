// 경기 진행: 차례, 라운드, 3판 2승, 승부차기
// 이 파일은 화면을 모른다. 화면은 아래 함수로 상태를 바꾸고, 바뀐 상태를 그리기만 한다.
// 모든 함수는 상태를 직접 고치지 않고 새 상태를 돌려준다.
//
// 상태 모양:
//   phase: 'aim'(조준 중) | 'moving'(썰매가 움직이는 중) | 'roundOver'(라운드 끝) | 'matchOver'(경기 끝)
//   round: 몇 번째 라운드인지 (1부터. 승부차기도 이어서 4, 5…)
//   shootout: 승부차기 라운드인지
//   wins: [플레이어0 승수, 플레이어1 승수]
//   first: 이번 라운드에 먼저 던진 사람 / current: 지금 던질 사람
//   left: [플레이어0 남은 썰매, 플레이어1 남은 썰매]
//   sleds: 얼음판 위 썰매들 / thrown: 지금까지 던진 썰매 수 (썰매 이름표를 만들 때 쓴다)
//   history: 라운드별 결과 [{ round, winner }] (winner가 null이면 무승부)
//   winner: 경기 승자 (아직 안 끝났으면 null)
import { launch } from './physics.js'
import { inTarget, distanceToCenter, SLEDS_PER_ROUND, SHOOTOUT_SLEDS } from './sheet.js'

// 일반 라운드 수. 이 라운드까지 끝나고 승수가 같으면 승부차기를 한다
const NORMAL_ROUNDS = 3
// 이만큼 이기면 바로 경기 끝 (3판 2승)
const WINS_NEEDED = 2

// 무작위로 플레이어 0 또는 1을 고른다
const pick = (random) => (random() < 0.5 ? 0 : 1)
// 상대 플레이어 번호
const other = (p) => 1 - p

// 새 경기를 만든다. 첫 라운드에 먼저 던질 사람은 무작위
export function createMatch(random = Math.random) {
  const first = pick(random)
  return {
    phase: 'aim',
    round: 1,
    shootout: false,
    wins: [0, 0],
    first,
    current: first,
    left: [SLEDS_PER_ROUND, SLEDS_PER_ROUND],
    sleds: [],
    thrown: 0,
    history: [],
    winner: null,
  }
}

// 지금 차례인 사람이 썰매를 던진다. 조준 중이 아니면 아무 일도 없다 (연타 방지)
export function throwSled(state, shot) {
  if (state.phase !== 'aim') return state
  const p = state.current
  const left = [...state.left]
  left[p] -= 1
  const sled = launch(p, shot, `${p}-${state.thrown + 1}`)
  return { ...state, phase: 'moving', sleds: [...state.sleds, sled], left, thrown: state.thrown + 1 }
}

// 과녁 안에서 중앙에 가장 가까운 썰매의 주인 (0 / 1). 과녁 안에 없거나 거리가 똑같으면 null(무승부)
export function roundWinner(sleds) {
  const inside = sleds.filter(inTarget).sort((a, b) => distanceToCenter(a) - distanceToCenter(b))
  if (inside.length === 0) return null
  if (inside.length > 1 && distanceToCenter(inside[0]) === distanceToCenter(inside[1]) && inside[0].owner !== inside[1].owner) {
    return null
  }
  return inside[0].owner
}

// 경기가 끝났으면 승자, 아니면 null
function matchWinner(wins, round) {
  if (wins[0] >= WINS_NEEDED) return 0
  if (wins[1] >= WINS_NEEDED) return 1
  // 3라운드(와 그 뒤 승부차기)가 끝났을 때 승수가 다르면 많은 쪽이 이긴다
  if (round >= NORMAL_ROUNDS && wins[0] !== wins[1]) return wins[0] > wins[1] ? 0 : 1
  return null
}

// 던진 썰매가 모두 멈춘 뒤 부른다. settledSleds: 멈춘 썰매들 (떨어진 썰매는 빠져 있다)
export function finishThrow(state, settledSleds) {
  if (state.phase !== 'moving') return state
  const sleds = settledSleds.map((s) => ({ ...s }))
  const [l0, l1] = state.left
  // 아직 던질 썰매가 남았으면 상대 차례 (상대가 다 썼으면 내 차례)
  if (l0 + l1 > 0) {
    const next = state.left[other(state.current)] > 0 ? other(state.current) : state.current
    return { ...state, phase: 'aim', sleds, current: next }
  }
  // 라운드 끝: 결과 기록
  const winner = roundWinner(sleds)
  const wins = [...state.wins]
  if (winner !== null) wins[winner] += 1
  const history = [...state.history, { round: state.round, winner }]
  const done = matchWinner(wins, state.round)
  return {
    ...state,
    sleds,
    wins,
    history,
    phase: done === null ? 'roundOver' : 'matchOver',
    winner: done,
  }
}

// 다음 라운드를 시작한다: 얼음판을 비우고, 전 라운드에서 이긴 사람이 먼저 던진다.
// 마지막에 던지는 쪽이 유리해서, 진 사람이 뒷순서를 갖는다 (무승부면 앞 라운드와 순서를 바꾼다)
// (수정 요청 2026-12-21: 예전에는 진 사람이 먼저 던져서 오히려 불리했다)
export function nextRound(state) {
  if (state.phase !== 'roundOver') return state
  const last = state.history[state.history.length - 1]
  const first = last.winner === null ? other(state.first) : last.winner
  const round = state.round + 1
  const shootout = round > NORMAL_ROUNDS
  const n = shootout ? SHOOTOUT_SLEDS : SLEDS_PER_ROUND
  return { ...state, phase: 'aim', round, shootout, first, current: first, left: [n, n], sleds: [] }
}
