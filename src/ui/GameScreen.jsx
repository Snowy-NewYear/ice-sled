// 게임 화면: 얼음판(캔버스) + 위쪽 점수판 + 아래쪽 안내 글
// 경기 규칙은 rules/match.js, 썰매 움직임은 rules/physics.js가 정한다. 이 화면은 그 결과를 그리고 탭을 전달할 뿐이다.
//
// 조작 (골프 게임처럼): 화살표가 좌우로 흔들림 → 탭하면 각도 고정 → 게이지가 오르내림 → 탭하면 힘 고정, 출발
import { useRef, useState } from 'react'
import { createMatch, throwSled, finishThrow, nextRound } from '../rules/match.js'
import { step, isSettled } from '../rules/physics.js'
import { SHEET, DT } from '../rules/sheet.js'
import { swingAngle, swingPower } from './swing.js'
import { drawSheet, COLORS } from './drawSheet.js'
import { useAnimationFrame } from './useAnimationFrame.js'

// 캔버스에서 1칸을 몇 픽셀로 그릴지 (작게 그려서 크게 늘리면 픽셀아트처럼 보인다)
const SCALE = 2

export default function GameScreen({ mode, names, onEnd }) {
  // 경기 상태 (점수판·안내 글을 다시 그릴 때 쓴다)
  const [match, setMatch] = useState(() => createMatch())
  // 매 프레임 바뀌는 값은 화면을 다시 그리지 않도록 ref에 둔다
  const live = useRef({
    match, // 최신 경기 상태
    sleds: match.sleds, // 지금 그릴 썰매 (움직이는 중에는 매 프레임 바뀐다)
    stage: 'angle', // 조준 단계: 'angle' | 'power' | null
    stageStart: performance.now(), // 지금 조준 단계가 시작된 시각
    angle: 0, // 고정한 각도
    acc: 0, // 아직 계산하지 않고 쌓인 시간(초)
  })
  const canvasRef = useRef(null)
  // 안내 글에 보여 줄 조준 단계 (ref의 stage와 같은 값. 바뀔 때 화면을 다시 그리기 위해 따로 둔다)
  const [stageView, setStageView] = useState('angle')

  // 조준 단계를 바꾼다 (ref와 화면 둘 다)
  function setStage(stage) {
    live.current.stage = stage
    live.current.stageStart = performance.now()
    setStageView(stage)
  }

  // 경기 상태를 바꾸고, 새로 조준이 시작되면 화살표를 처음부터 흔든다
  function update(next) {
    const g = live.current
    if (next === g.match) return
    if (next.phase === 'aim' && g.match.phase !== 'aim') setStage('angle')
    g.sleds = next.sleds
    g.match = next
    setMatch(next)
    if (next.phase === 'matchOver') onEnd?.(next)
  }

  // 매 프레임: 움직이는 썰매 계산 + 얼음판 그리기
  useAnimationFrame((dt, now) => {
    const g = live.current
    if (g.match.phase === 'moving') {
      g.acc += dt
      // 쌓인 시간을 DT 단위로 나눠 계산한다 (규칙 코드와 똑같은 걸음으로)
      while (g.acc >= DT) {
        g.sleds = step(g.sleds)
        g.acc -= DT
        if (isSettled(g.sleds)) {
          g.acc = 0
          update(finishThrow(g.match, g.sleds))
          break
        }
      }
    }
    const canvas = canvasRef.current
    if (!canvas) return
    let aim = null
    if (g.match.phase === 'aim' && g.stage) {
      const t = now - g.stageStart
      aim = {
        owner: g.match.current,
        stage: g.stage,
        angle: g.stage === 'angle' ? swingAngle(t) : g.angle,
        power: g.stage === 'power' ? swingPower(t) : 0,
      }
    }
    drawSheet(canvas.getContext('2d'), { sleds: g.sleds, aim }, SCALE)
  })

  // 화면을 탭했을 때
  function handleTap() {
    const g = live.current
    const m = g.match
    if (m.phase === 'roundOver') return update(nextRound(m))
    if (m.phase !== 'aim' || !g.stage) return // 움직이는 중에는 무시 (연타 방지)
    const t = performance.now() - g.stageStart
    if (g.stage === 'angle') {
      g.angle = swingAngle(t)
      setStage('power')
    } else {
      const power = swingPower(t)
      setStage(null)
      g.acc = 0
      update(throwSled(m, { angle: g.angle, power }))
    }
  }

  return (
    <div className="game" onPointerDown={handleTap}>
      <ScoreBoard match={match} names={names} />
      <div className="sheet-wrap">
        <canvas
          ref={canvasRef}
          className="sheet"
          width={SHEET.width * SCALE}
          height={SHEET.height * SCALE}
        />
        {match.phase === 'roundOver' && <RoundBanner match={match} names={names} />}
      </div>
      <p className="hint">{hintText(match, names, stageView, mode)}</p>
    </div>
  )
}

// 아래쪽 안내 글
function hintText(match, names, stage, mode) {
  const who = names[match.current]
  if (match.phase === 'moving') return '쓩~'
  if (match.phase === 'roundOver') return '화면을 누르면 다음 라운드'
  if (match.phase === 'matchOver') return ''
  const turn = mode === 'friend' ? `${who} 차례 · ` : ''
  return stage === 'power' ? `${turn}게이지를 보고 탭! (힘)` : `${turn}화살표를 보고 탭! (방향)`
}

// 위쪽 점수판: 두 사람 이름, 승수, 남은 썰매, 라운드
function ScoreBoard({ match, names }) {
  const roundLabel = match.shootout ? '승부차기' : `${Math.min(match.round, 3)} 라운드`
  return (
    <header className="scoreboard">
      {[0, 1].map((p) => (
        <div key={p} className={`player ${match.current === p && match.phase === 'aim' ? 'turn' : ''}`}>
          <span className="dot" style={{ background: COLORS[p].body }} />
          <span className="name">{names[p]}</span>
          <span className="wins">{'★'.repeat(match.wins[p])}{'☆'.repeat(Math.max(0, 2 - match.wins[p]))}</span>
          <span className="left">{'●'.repeat(match.left[p])}</span>
        </div>
      ))}
      <div className="round">{roundLabel}</div>
    </header>
  )
}

// 라운드가 끝났을 때 결과 알림
function RoundBanner({ match, names }) {
  const last = match.history[match.history.length - 1]
  const text = last.winner === null ? '무승부' : `${names[last.winner]} 라운드 승리!`
  return <div className="banner">{text}</div>
}
