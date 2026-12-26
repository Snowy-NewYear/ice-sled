// 온라인 게임 화면: 얼음판(캔버스) + 위쪽 점수판·남은 시간 + 아래쪽 안내 글
// 나가기는 왼쪽 위 [X] 버튼으로 한다 (한 번 묻고 로비로)
// 경기 진행은 서버가 정한다. 이 화면은 서버가 보낸 모습(view)을 그리고, 내 탭(각도·힘)을 서버에 보낼 뿐이다.
//
// - 나는 늘 자리 0(빨강)으로 보이게 mySide로 바꿔서 그린다
// - 던진 썰매는 서버가 보낸 lastThrow로 폰에서 움직여 보여 주고, 멈추면 서버가 정한 자리(after)로 맞춘다
import { useEffect, useMemo, useRef, useState } from 'react'
import { launch, step, isSettled } from '../rules/physics.js'
import { DT, START } from '../rules/sheet.js'
import { guidePower } from '../rules/guide.js'
import { swingAngle, swingPower } from './swing.js'
import { drawSheet } from './drawSheet.js'
import PondSheet from './PondSheet.jsx'
import SettingsButton, { BackButton } from './SettingsPanel.jsx'
import { playSfx } from './sound.js'
import { sfxEvents } from './sfxEvents.js'
import { newlyFallen, fallingFrames, pruneFalling } from './falling.js'
import { useAnimationFrame } from './useAnimationFrame.js'
import { mySide } from '../net/perspective.js'
import { ME, dressed } from '../net/look.js'
import { myName, iGa } from '../net/nickname.js'
import EmojiButton from './EmojiButton.jsx'
import { ScoreBoard, RoundBanner, LaneInfo, FirstThrow, aimGuide } from './GameScreen.jsx'

// 내가 직접 조준할 차례인지 (컴퓨터가 대신 두는 중이면 아니다)
const isMyAim = (v) => v.match.phase === 'aim' && v.match.current === 0 && !v.standIn && v.stage !== null

// game: 서버가 보낸 모습 (mySeat 포함), send: 서버에 보내기, onLeave: 왼쪽 위 [X] 나가기 뒤 시작 화면으로
// emojis: 지금 떠 있는 이모지 { 서버의 자리 번호: { emoji, key } }
export default function OnlineGameScreen({ game, send, onLeave, emojis = {} }) {
  // 내 쪽에서 본 모습 (나 = 자리 0)
  const view = useMemo(() => mySide(game, game.mySeat), [game])
  // 이름: 나는 이 폰의 이름, 상대는 서버가 알려 준 이름
  const names = [myName(), view.seats[1].name]
  const animals = [ME, dressed(view.seats[1].animal, view.wears?.[1])] // 나는 늘 자리 0. 둘 다 마을에서 입은 옷까지

  // 매 프레임 바뀌는 값은 화면을 다시 그리지 않도록 ref에 둔다
  const live = useRef({
    view, // 최신 모습
    viewAt: performance.now(), // 최신 모습을 받은 시각 (남은 시간을 줄여 보일 때 쓴다)
    // 이미 본 던지기 번호. 처음 받은 모습에 이미 던지기가 있으면(다시 접속 등) 다시 보여 주지 않는다
    seenSeq: view.lastThrow?.seq ?? 0,
    anim: null, // 움직여 보여 주는 중인 던지기 { sleds, acc, after }
    stage: null, // 내 조준 단계: 'angle' | 'power' | null
    stageStart: performance.now(), // 지금 조준 단계가 시작된 시각
    angle: 0, // 고정한 각도
    guide: 0, // 힘 가이드: 고정한 각도로 과녁 정중앙에 멈추는 힘 (0~1)
    sentPower: null, // 서버에 보낸 힘 (보낸 뒤에는 게이지를 멈춰 두고 탭을 무시한다)
    serverKey: '', // 서버의 조준 단계·경기 단계·던지기 번호 (바뀌면 다시 탭을 받는다)
    falling: [], // 떨어지는 중인 썰매 효과 (ui/falling.js)
  })
  const canvasRef = useRef(null)
  // 안내 글에 보여 줄 내 조준 단계 (ref의 stage와 같은 값)
  const [stageView, setStageView] = useState(null)
  // 썰매가 움직이는 중인 던지기 (안내 글용): null | { standIn, away }
  //   standIn: 컴퓨터가 대신 던졌는지, away: 던진 자리 사람이 끊겼거나 나갔는지
  const [throwing, setThrowing] = useState(null)
  // 남은 시간(초, 올림). 시간 제한이 없으면 null
  const [seconds, setSeconds] = useState(null)

  // 내 조준 단계를 바꾼다 (ref와 화면 둘 다)
  function setStage(stage) {
    live.current.stage = stage
    live.current.stageStart = performance.now()
    setStageView(stage)
  }

  // 서버에서 새 모습이 올 때마다
  useEffect(() => {
    const g = live.current
    const prev = g.view
    const first = prev === view // 처음 그릴 때
    g.view = view
    g.viewAt = performance.now()
    // 서버의 조준 단계·경기 단계·던지기 번호가 바뀌었을 때만 다시 탭을 받는다
    // (상대가 끊기는 등 다른 이유로 온 새 모습에는 그대로 기다린다)
    const key = `${view.stage}|${view.match.phase}|${view.lastThrow?.seq ?? 0}`
    if (key !== g.serverKey) {
      g.serverKey = key
      g.sentPower = null
    }

    // 새 던지기: 던지기 전 썰매 + 방금 출발한 썰매부터 움직여 보여 준다
    const t = view.lastThrow
    if (t && t.seq > g.seenSeq) {
      g.seenSeq = t.seq
      g.anim = { sleds: [...t.before, launch(t.owner, t.shot, t.id)], acc: 0, after: t.after }
      playSfx('launch') // 쉬익~
      setThrowing({ standIn: t.standIn, away: view.seats[t.owner].status !== 'playing' })
    }
    // 이 폰의 움직임이 늦어서 서버는 벌써 다음 단계(조준, 라운드 끝 등)면: 움직임을 바로 끝내고 서버 자리를 그린다
    if (g.anim && view.match.phase !== 'moving') {
      g.anim = null
      setThrowing(null)
    }

    // 내 조준 단계를 서버에 맞춘다
    // 라운드(또는 경기)가 막 끝났으면 띠링~
    const ended = (p) => p === 'roundOver' || p === 'matchOver'
    if (!first && ended(view.match.phase) && !ended(prev.match.phase)) playSfx('round')

    const wasAngle = !first && isMyAim(prev) && prev.stage === 'angle'
    if (isMyAim(view)) {
      if (view.stage === 'angle' && !wasAngle) {
        setStage('angle') // 새 조준: 화살표를 처음부터 흔든다
      } else if (view.stage === 'power' && g.stage !== 'power') {
        // 서버는 이미 힘 단계인데 화면은 아직이면 서버가 고정한 각도로 맞춘다
        g.angle = view.lockedAngle
        g.guide = guidePower(g.angle)
        setStage('power')
      }
    } else if (g.stage !== null) {
      setStage(null) // 내 차례가 아니다 (던졌거나, 시간 초과, 라운드 끝 등)
    }
  }, [view])

  // 매 프레임: 움직이는 썰매 계산 + 남은 시간 + 얼음판 그리기
  useAnimationFrame((dt, now) => {
    const g = live.current
    const v = g.view
    if (g.anim) {
      const a = g.anim
      a.acc += dt
      // 쌓인 시간을 DT 단위로 나눠 계산한다 (서버의 규칙 코드와 똑같은 걸음으로)
      while (a.acc >= DT) {
        const next = step(a.sleds)
        for (const e of sfxEvents(a.sleds, next)) playSfx(e) // 부딪힘·벽 튕김 소리
        g.falling.push(...newlyFallen(a.sleds, next, now)) // 떨어진 썰매: 잠깐 작아지며 사라지는 효과
        a.sleds = next
        a.acc -= DT
        if (isSettled(a.sleds)) {
          g.anim = null // 다 멈췄다: 이제부터 서버가 정한 자리를 그린다
          setThrowing(null)
          break
        }
      }
    }

    // 남은 시간: 받은 값에서 받은 뒤 흐른 시간만큼 빼서 보여 준다
    if (v.turnMsLeft === null || v.turnMsLeft === undefined) setSeconds(null)
    else setSeconds(Math.ceil(Math.max(0, v.turnMsLeft - (now - g.viewAt)) / 1000))

    g.falling = pruneFalling(g.falling, now) // 다 사라진 효과는 지운다
    const canvas = canvasRef.current
    if (!canvas) return
    // 그릴 썰매: 움직이는 중이면 폰에서 계산한 자리, 멈췄는데 서버가 아직 정리 전이면 서버가 정한 멈출 자리
    let sleds = v.match.sleds
    if (g.anim) sleds = g.anim.sleds
    else if (v.match.phase === 'moving' && v.lastThrow) sleds = v.lastThrow.after
    let aim = null
    if (v.match.phase === 'aim') {
      if (isMyAim(v) && g.stage && !g.anim) {
        const t = now - g.stageStart
        aim = {
          owner: 0,
          stage: g.stage,
          angle: g.stage === 'angle' ? swingAngle(t) : g.angle,
          power: g.stage === 'power' ? (g.sentPower ?? swingPower(t)) : 0,
          guide: g.guide,
        }
      } else {
        // 상대(또는 컴퓨터) 차례: 화살표·게이지 없이 출발 자리의 썰매만 그린다
        sleds = [...sleds, { owner: v.match.current, x: START.x, y: START.y, waiting: true }]
      }
    }
    drawSheet(canvas.getContext('2d'), { sleds, aim, animals, falling: fallingFrames(g.falling, now) })
  })

  // 화면을 탭했을 때: 내 차례면 각도 → 힘 순서로 고정해서 서버에 보낸다
  function handleTap() {
    const g = live.current
    if (!isMyAim(g.view) || !g.stage || g.anim) return // 내 차례가 아니거나 썰매가 움직이는 중이면 무시
    if (g.sentPower !== null) return // 힘을 이미 보냈으면 서버 답을 기다린다 (연타 방지)
    const t = performance.now() - g.stageStart
    if (g.stage === 'angle') {
      const angle = swingAngle(t)
      g.angle = angle
      g.guide = guidePower(angle) // 이 방향으로 과녁 정중앙에 멈추는 힘
      setStage('power')
      send('game:angle', { angle })
    } else {
      const power = swingPower(t)
      g.sentPower = power
      send('game:power', { power })
    }
  }

  // 오른쪽 위 [X] 나가기(로비로): 확인 창에서 [나가기]를 누르면 나간다
  function handleLeave() {
    send('game:leave')
    onLeave()
  }

  // 이모지도 내 쪽에서 보기로 (나 = 자리 0). 상대가 컴퓨터이거나 나갔으면 받을 사람이 없으니 버튼을 숨긴다
  const shown = { 0: emojis[game.mySeat], 1: emojis[1 - game.mySeat] }
  const canSend = !['bot', 'left'].includes(view.seats[1].status)
  const match = view.match
  const hint = hintText(view, names, stageView, throwing) // 아래쪽 안내 글 (없으면 띠도 숨긴다)
  return (
    <PondSheet canvasRef={canvasRef} hint={hint} onPointerDown={handleTap} overlay={(L) => <LaneInfo match={match} L={L} animals={animals} emojis={shown} names={names} />}>
      <BackButton onLeave={handleLeave} />
      <SettingsButton />
      {canSend && <EmojiButton onSend={(emoji) => send('game:emoji', { emoji })} />}
      <ScoreBoard match={match} names={names} />
      {seconds !== null && (
        <div className="timer-wrap">
          <span className={`timer card ${seconds <= 5 ? 'urgent' : ''}`}>⏱ {seconds}</span>
        </div>
      )}
      {match.phase === 'roundOver' && <RoundBanner match={match} names={names} animals={animals} />}
      <FirstThrow match={match} names={names} animals={animals} />
    </PondSheet>
  )
}

// 아래쪽 안내 글
function hintText(view, names, stage, throwing) {
  const match = view.match
  // 컴퓨터가 대신 던졌다: 끊기거나 나간 자리면 그냥 대신, 접속 중인 사람이면 시간 초과
  if (throwing?.standIn) return throwing.away ? '컴퓨터가 대신 던져요' : '시간 초과! 컴퓨터가 대신 던져요'
  if (throwing || match.phase === 'moving') return '쓩~'
  if (match.phase !== 'aim') return '' // 라운드 끝, 경기 끝: 알림 띠만 보여 준다
  if (isMyAim(view)) return aimGuide(stage) // 얼음 길 가운데에 크게
  // 차례 사람이 끊겼거나 나갔으면 컴퓨터가 조준한다
  if (view.seats[match.current].status !== 'playing') return '컴퓨터가 조준 중…'
  const who = names[match.current]
  return `${who}${iGa(who)} 조준 중…` // 받침에 따라 '이/가'
}
