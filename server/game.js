// 서버의 썰매 한 판 (1대1)
// 소켓(인터넷 연결)은 모른다. 각도·힘을 받아 규칙 함수로 판정하고, 바뀐 모습을 onUpdate로 알린다.
// 차례, 한 동작 15초 시간 제한, 컴퓨터가 대신 던지기, 접속 끊김과 나가기도 여기서 처리한다.
//
// 흐름: 각도 고정 → 힘 고정 → 던지기 → (썰매가 움직이는 시간 + 여유) 뒤 멈춘 자리로 정리
//       → 다음 차례 / 라운드 끝이면 3초 뒤 다음 라운드 / 경기 끝이면 3초 뒤 onEnd
import { createMatch, throwSled, finishThrow, nextRound } from '../src/rules/match.js'
import { simulateTimed } from '../src/rules/physics.js'
import { chooseShot, choosePower, BOT_MISS, STAND_IN_MISS } from '../src/rules/bot.js'
import { MAX_ANGLE } from '../src/rules/sheet.js'

// 값을 min ~ max 사이로 자른다
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
// 제대로 된 숫자인지 (글자, NaN, 무한대는 아니다)
const isNumber = (x) => typeof x === 'number' && Number.isFinite(x)

// players: [{ playerId, name, animal, bot }] (순서 = 자리 번호 0, 1)
//   bot: true면 처음부터 컴퓨터 자리 (컴퓨터와 하기). "컴퓨터와 하기"와 같은 실력(BOT_MISS)으로 던진다
export function createGame({
  players,
  random = Math.random,
  turnMs = 15000, // 사람의 한 동작(각도 고정, 힘 고정) 제한 시간. 동작할 때마다 다시 15초
  botDelayMs = 1000, // 끊기거나 나간 사람 대신 컴퓨터가 던지기 전 "생각하는" 시간
  roundPauseMs = 3000, // 라운드(경기) 결과를 보여 주는 시간
  settlePadMs = 300, // 썰매가 멈춘 뒤 잠깐 여유 (폰 화면의 움직임이 끝나기를 기다린다)
  emptyGraceMs = 60000, // 접속한 사람이 아무도 없을 때 게임을 남겨 두는 시간 (그사이 돌아오면 이어서 한다)
  onUpdate = () => {},
  onEnd = () => {},
}) {
  let match = createMatch(random)
  // 자리 상태: 'playing'(사람이 두는 중) | 'away'(끊김) | 'left'(완전히 나감) | 'bot'(컴퓨터 자리)
  const seats = players.map(({ bot, ...p }) => ({ ...p, status: bot ? 'bot' : 'playing' }))
  let stage = null // 지금 차례 사람의 조준 단계: 'angle' | 'power' | null
  let lockedAngle = null // 고정한 각도 (힘 단계에서만)
  let lastThrow = null // 마지막으로 던진 썰매 정보 (폰 화면이 움직임을 보여 줄 때 쓴다)
  let throwSeq = 0 // 던질 때마다 1씩 증가
  let timer = null // 예약은 하나만 둔다 (시간 초과, 컴퓨터 던지기, 썰매 정리, 라운드 넘기기)
  let deadline = null // 사람이 직접 두는 중일 때 이 동작의 마감 시각
  let graceTimer = null // 사람이 모두 끊겼을 때 게임을 끝내는 예약
  let ended = false

  // 지금 조준 중인지 (썰매가 움직이는 중, 라운드 사이, 경기 끝이면 아니다)
  const aiming = () => !ended && match.phase === 'aim'
  // 지금 차례가 컴퓨터 자리인지 (컴퓨터와 하기의 상대)
  const botTurn = () => seats[match.current].status === 'bot'
  // 지금 차례를 컴퓨터가 대신 두는지 (차례 사람이 끊겼거나 나갔을 때. 컴퓨터 자리는 대신 두는 게 아니다)
  const standIn = () => aiming() && !['playing', 'bot'].includes(seats[match.current].status)

  function view() {
    const on = aiming()
    return {
      match,
      seats: seats.map(({ name, animal, status }) => ({ name, animal, status })),
      stage: on ? stage : null,
      lockedAngle: on ? lockedAngle : null,
      turnMsLeft: deadline === null ? null : clamp(deadline - Date.now(), 0, turnMs),
      standIn: standIn(),
      lastThrow,
    }
  }

  // 지금 예약을 지운다
  function clearTimer() {
    clearTimeout(timer)
    timer = null
    deadline = null
  }

  // 조준 중일 때 다음 할 일을 예약한다:
  // 차례 사람이 접속해 있으면 15초 시간 초과, 아니면(컴퓨터 자리 포함) 1초 뒤 컴퓨터가 던지기
  function schedule() {
    clearTimer()
    if (!aiming()) return
    if (seats[match.current].status !== 'playing') {
      timer = setTimeout(throwForPlayer, botDelayMs)
    } else {
      deadline = Date.now() + turnMs
      timer = setTimeout(throwForPlayer, turnMs) // 시간 초과: 이 동작만 컴퓨터가 마저 한다
    }
  }

  // 컴퓨터가 던진다. 컴퓨터 자리면 제 실력으로, 사람 대신이면 약하게.
  // 각도를 이미 고정했으면 그 각도로 힘만 정한다
  function throwForPlayer() {
    timer = null
    deadline = null
    const bot = botTurn()
    const miss = bot ? BOT_MISS : STAND_IN_MISS
    const shot = stage === 'power'
      ? { angle: lockedAngle, power: choosePower(match, lockedAngle, random, miss) }
      : chooseShot(match, random, miss)
    doThrow(shot, !bot) // 컴퓨터 자리의 던지기는 "대신 던지기"가 아니다
  }

  // 썰매를 던진다: 멈출 자리와 걸리는 시간을 미리 계산해서 바로 알리고, 멈춘 뒤 정리를 예약한다
  function doThrow(rawShot, byComputer) {
    clearTimer()
    // throwSled(launch)와 같은 방법으로 자른 샷
    const shot = {
      angle: clamp(rawShot.angle, -MAX_ANGLE, MAX_ANGLE),
      power: clamp(rawShot.power, 0, 1),
    }
    const before = match.sleds
    const owner = match.current
    match = throwSled(match, shot)
    const sled = match.sleds[match.sleds.length - 1] // 방금 던진 썰매
    const { sleds: after, seconds } = simulateTimed(match.sleds)
    throwSeq += 1
    lastThrow = { seq: throwSeq, owner, id: sled.id, shot, before, after, ms: seconds * 1000, standIn: byComputer }
    stage = null
    lockedAngle = null
    timer = setTimeout(settle, lastThrow.ms + settlePadMs)
    onUpdate(view())
  }

  // 썰매가 모두 멈춘 뒤: 다음 차례, 라운드 끝, 경기 끝
  function settle() {
    timer = null
    match = finishThrow(match, lastThrow.after)
    if (match.phase === 'aim') return beginAim()
    if (match.phase === 'roundOver') {
      timer = setTimeout(() => {
        timer = null
        match = nextRound(match, random)
        beginAim()
      }, roundPauseMs)
      onUpdate(view())
      return
    }
    // 경기 끝: 결과를 3초 보여 준 뒤 알린다
    timer = setTimeout(() => {
      timer = null
      finish(match.winner)
    }, roundPauseMs)
    onUpdate(view())
  }

  // 새 조준을 시작한다: 각도 단계부터
  function beginAim() {
    stage = 'angle'
    lockedAngle = null
    schedule()
    onUpdate(view())
  }

  // 게임 끝내기 (한 번만)
  function finish(winner) {
    if (ended) return
    ended = true
    clearTimer()
    clearTimeout(graceTimer)
    graceTimer = null
    onEnd({ winner, history: match.history })
  }

  // 접속한 사람이 아무도 없는지 살핀다:
  // - 사람이 모두 [나가기]로 완전히 나갔으면 바로 끝낸다 (true를 돌려준다. 컴퓨터와 하기에서 내가 나가면 바로 끝)
  // - 끊긴 사람이 있으면 1분 기다린다 (그사이 컴퓨터가 대신 던지고, 돌아오면 이어서 한다)
  function checkEmpty() {
    if (!seats.some((s) => s.status === 'playing')) {
      if (!seats.some((s) => s.status === 'away')) {
        onUpdate(view())
        finish(null)
        return true
      }
      if (graceTimer === null) graceTimer = setTimeout(() => finish(null), emptyGraceMs)
    } else if (graceTimer !== null) {
      clearTimeout(graceTimer) // 누군가 돌아왔다
      graceTimer = null
    }
    return false
  }

  // 자리 상태를 바꾼 뒤 정리한다. 지금 조준 중인 차례 사람이면 예약을 새로 한다
  // (끊겼으면 1초 뒤 컴퓨터, 돌아왔으면 다시 15초)
  function changeStatus(i, status) {
    seats[i].status = status
    if (checkEmpty()) return
    if (aiming() && i === match.current) schedule()
    onUpdate(view())
  }

  // 이 사람의 자리 번호 (없으면 -1)
  const indexOf = (playerId) => seats.findIndex((s) => s.playerId === playerId)
  // 지금 차례이고 직접 두고 있는 사람인지
  const isTurnOf = (playerId) => aiming() && indexOf(playerId) === match.current && !standIn()

  return {
    start() {
      beginAim()
    },

    // 각도를 고정한다. 숫자가 아니면 무시, 범위 밖이면 ±MAX_ANGLE로 자른다
    angle(playerId, angle) {
      if (!isNumber(angle) || !isTurnOf(playerId) || stage !== 'angle') return
      lockedAngle = clamp(angle, -MAX_ANGLE, MAX_ANGLE)
      stage = 'power'
      schedule() // 힘 단계는 새로 15초
      onUpdate(view())
    },

    // 힘을 고정하고 던진다. 숫자가 아니면 무시, 범위 밖이면 0 ~ 1로 자른다
    power(playerId, power) {
      if (!isNumber(power) || !isTurnOf(playerId) || stage !== 'power') return
      doThrow({ angle: lockedAngle, power }, false)
    },

    // 접속이 끊기거나 다시 이어졌을 때 (나간 자리는 바뀌지 않는다)
    setConnected(playerId, connected) {
      const i = indexOf(playerId)
      if (ended || i < 0 || ['left', 'bot'].includes(seats[i].status)) return // 나간 자리, 컴퓨터 자리는 그대로
      const status = connected ? 'playing' : 'away'
      if (seats[i].status === status) return
      changeStatus(i, status)
    },

    // 완전히 나감: 이 자리는 끝까지 컴퓨터가 던진다
    leave(playerId) {
      const i = indexOf(playerId)
      if (ended || i < 0 || ['left', 'bot'].includes(seats[i].status)) return
      changeStatus(i, 'left')
    },

    // 나가지 않은 사람의 자리 번호 (나갔거나 없으면 -1)
    seatOf(playerId) {
      const i = indexOf(playerId)
      return i >= 0 && seats[i].status !== 'left' ? i : -1
    },

    view,

    // 게임을 멈춘다: 남은 예약을 모두 지운다 (onEnd는 부르지 않는다)
    stop() {
      ended = true
      clearTimer()
      clearTimeout(graceTimer)
      graceTimer = null
    },
  }
}
