// 게임 화면: 3D 얼음판 + 위쪽 점수판 + 힘 게이지 + 아래쪽 안내 글
// 경기 규칙은 rules/match.js, 썰매 움직임은 rules/physics.js가 정한다. 이 화면은 그 결과를 그리고 탭을 전달할 뿐이다.
//
// 조작 (골프 게임처럼): 화살표가 좌우로 흔들림 → 탭하면 각도 고정 → 게이지가 오르내림 → 탭하면 힘 고정
// 카메라 흐름: 길 훑기 → 등 뒤 조준 → 박차기 → 위로 전환(썰매는 멈춘 채) → 썰매 출발·따라가기 → 결과 보기 → 다음 사람 등 뒤로
import { useEffect, useRef, useState } from 'react'
import { createMatch, throwSled, finishThrow, nextRound } from '../rules/match.js'
import { step, isSettled } from '../rules/physics.js'
import { DT, START, TARGET } from '../rules/sheet.js'
import { chooseShot } from '../rules/bot.js'
import { guidePower } from '../rules/guide.js'
import { swingAngle, swingPower, timeForAngle, timeForPower, ANGLE_PERIOD, POWER_PERIOD } from './swing.js'
import { COLORS } from './drawSheet.js'
import { createScene3d } from './scene3d.js'
import {
  CAMERA_MS, behindView, overheadView, flyView, blendView, acceptsTap, followTarget,
} from './camera.js'
import { useAnimationFrame } from './useAnimationFrame.js'

// 컴퓨터 차례: 화살표·게이지를 적어도 이만큼(ms) 흔든 다음 멈춘다 (사람처럼 보이게)
const BOT_MIN_WAIT = 800
// 경기가 끝나면 마지막 라운드 결과를 이만큼(ms) 보여 준 뒤 결과 화면으로
const END_DELAY = 1500
// 썰매가 다 멈춘 뒤 보여 주는 시점: 과녁 위에서 내려다보기
const RESULT_VIEW = overheadView(TARGET.x, TARGET.y + 40)
const AIM_VIEW = behindView(START.x, START.y)

// base, base+period, base+2*period … 중에서 min 이상인 첫 시각 (화살표가 같은 값으로 돌아오는 때)
function nextTime(base, period, min) {
  let t = base
  while (t < min) t += period
  return t
}

export default function GameScreen({ mode, names, animals, onEnd }) {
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
    bot: null, // 컴퓨터가 고른 샷과 멈출 시각 { shot, angleAt, powerAt }
    // 카메라: 단계, 시작 시각, 전환 출발 시점, 따라갈 썰매 id와 자리, 박차기가 끝나면 던질 샷, 마지막으로 그린 시점
    cam: { stage: 'fly', start: performance.now(), from: AIM_VIEW, followId: null, follow: START, shot: null, view: AIM_VIEW },
  })
  // 지금 컴퓨터 차례인지
  const isBotTurn = (m) => mode === 'computer' && m.current === 1 && m.phase === 'aim'
  const holderRef = useRef(null) // 3D 캔버스를 넣을 자리
  const sceneRef = useRef(null)
  const fillRef = useRef(null) // 힘 게이지 채움 (매 프레임 스타일만 바꾼다)
  const [noWebGL, setNoWebGL] = useState(false)
  // 안내 글·게이지에 보여 줄 조준 단계와 카메라 단계 (ref 값과 같다. 바뀔 때 화면을 다시 그리기 위해 따로 둔다)
  const [stageView, setStageView] = useState('angle')
  const [camView, setCamView] = useState('fly')
  const [guide, setGuide] = useState(0) // 힘 가이드 선 높이 (0~1)

  // 3D 장면 만들기 / 화면 크기 맞추기 / 떠날 때 정리
  // (animals 배열은 부모가 그릴 때마다 새로 만들어지므로, 내용이 바뀔 때만 다시 만든다)
  const animalKey = animals.join(',')
  useEffect(() => {
    // 캔버스는 여기서 새로 만든다. 정리할 때 3D 그리기 기능을 완전히 꺼 버리므로 같은 캔버스는 다시 쓸 수 없다
    // (개발 모드의 React는 이 준비를 두 번 해 보기 때문에 특히 필요하다)
    const holder = holderRef.current
    const canvas = document.createElement('canvas')
    canvas.className = 'sheet3d'
    holder.prepend(canvas)
    const scene = createScene3d(canvas, { animals: animalKey.split(',') })
    if (!scene) {
      canvas.remove()
      setNoWebGL(true)
      return
    }
    sceneRef.current = scene
    const fit = () => scene.resize(canvas.clientWidth, canvas.clientHeight)
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      sceneRef.current = null
      scene.dispose()
      canvas.remove()
    }
  }, [animalKey])

  // 조준 단계를 바꾼다 (ref와 화면 둘 다)
  function setStage(stage) {
    live.current.stage = stage
    live.current.stageStart = performance.now()
    setStageView(stage)
  }

  // 카메라 단계를 바꾼다. 전환은 지금 보이는 시점에서 출발한다
  function setCam(stage) {
    const cam = live.current.cam
    cam.stage = stage
    cam.start = performance.now()
    cam.from = cam.view
    setCamView(stage)
  }

  // 등 뒤 시점에 도착: 이때부터 화살표를 흔들고, 컴퓨터도 이때 샷을 고른다
  function enterAim() {
    live.current.bot = null
    setCam('aim')
    setStage('angle')
  }

  // 힘까지 정했다: 바로 던지지 않고 박차기 동작부터 (박차기 → 카메라가 위로 옮겨진 뒤에 던진다)
  function startPush(shot) {
    live.current.cam.shot = shot
    setStage(null)
    setCam('push')
  }

  // 힘 단계로: 고정한 각도로 가이드 높이를 한 번 계산한다
  function enterPower(angle) {
    live.current.angle = angle
    setGuide(guidePower(angle))
    setStage('power')
  }

  // 경기 상태를 바꾼다
  function update(next) {
    const g = live.current
    if (next === g.match) return
    g.sleds = next.sleds
    g.match = next
    setMatch(next)
    if (next.phase === 'matchOver') setTimeout(() => onEnd?.(next), END_DELAY)
  }

  // 지금 카메라 단계에서 보여 줄 시점
  function viewFor(cam, now) {
    const t = (now - cam.start) / (CAMERA_MS[cam.stage] || 1)
    switch (cam.stage) {
      case 'fly': return flyView(Math.min(1, t))
      case 'aim':
      case 'push': return AIM_VIEW
      case 'toTop': return blendView(cam.from, overheadView(cam.follow.x, cam.follow.y), t)
      case 'follow': return overheadView(cam.follow.x, cam.follow.y)
      case 'result': return blendView(cam.from, RESULT_VIEW, t)
      case 'toBehind': return blendView(cam.from, AIM_VIEW, t)
      default: return cam.view
    }
  }

  // 매 프레임: 움직이는 썰매 계산 + 카메라 단계 넘기기 + 3D 그리기
  useAnimationFrame((dt, now) => {
    const g = live.current
    const cam = g.cam
    if (g.match.phase === 'moving') {
      g.acc += dt
      // 쌓인 시간을 DT 단위로 나눠 계산한다 (규칙 코드와 똑같은 걸음으로)
      while (g.acc >= DT) {
        g.sleds = step(g.sleds)
        g.acc -= DT
        if (isSettled(g.sleds)) {
          g.acc = 0
          update(finishThrow(g.match, g.sleds))
          setCam('result')
          break
        }
      }
    }
    // 따라갈 자리 (썰매가 판 밖으로 빠지면 마지막 자리에 멈춘다)
    if (cam.followId) cam.follow = followTarget(cam.follow, g.sleds.find((s) => s.id === cam.followId))

    // 카메라 단계: 시간이 다 되면 다음 단계로
    const elapsed = now - cam.start
    if (cam.stage === 'fly' && elapsed >= CAMERA_MS.fly) enterAim()
    else if (cam.stage === 'push' && elapsed >= CAMERA_MS.push) {
      // 박차기가 끝나면 썰매는 출발점에 멈춘 채로, 카메라부터 위에서 내려다보는 시점으로 옮긴다
      cam.follow = START
      setCam('toTop')
    } else if (cam.stage === 'toTop' && elapsed >= CAMERA_MS.toTop) {
      // 카메라가 위에 도착한 다음에 썰매가 출발한다
      const next = throwSled(g.match, cam.shot)
      cam.shot = null
      g.acc = 0
      update(next)
      cam.followId = next.sleds[next.sleds.length - 1]?.id ?? null
      setCam('follow')
    }
    else if (cam.stage === 'result' && elapsed >= CAMERA_MS.result && g.match.phase === 'aim') {
      cam.followId = null
      setCam('toBehind')
    } else if (cam.stage === 'toBehind' && elapsed >= CAMERA_MS.toBehind) enterAim()

    // 컴퓨터 차례: 샷을 고르고, 화살표·게이지가 그 값에 왔을 때 멈춘다 (등 뒤 시점에 도착한 뒤에만)
    if (cam.stage === 'aim' && isBotTurn(g.match) && g.stage) {
      if (!g.bot) {
        const shot = chooseShot(g.match)
        g.bot = {
          shot,
          angleAt: nextTime(timeForAngle(shot.angle), ANGLE_PERIOD, BOT_MIN_WAIT),
          powerAt: nextTime(timeForPower(shot.power), POWER_PERIOD, BOT_MIN_WAIT),
        }
        // 샷을 고르는 데 걸린 시간만큼 화살표가 건너뛰지 않게, 흔들기를 지금부터 다시 시작한다
        g.stageStart = performance.now()
      }
      const t = now - g.stageStart
      if (g.stage === 'angle' && t >= g.bot.angleAt) enterPower(g.bot.shot.angle)
      else if (g.stage === 'power' && t >= g.bot.powerAt) {
        const shot = g.bot.shot
        g.bot = null
        startPush(shot)
      }
    }

    // 힘 게이지 채움
    const t = now - g.stageStart
    if (fillRef.current && g.stage === 'power') fillRef.current.style.height = `${swingPower(t) * 100}%`

    const scene = sceneRef.current
    if (!scene) return
    const aiming = cam.stage === 'aim' && g.match.phase === 'aim' && g.stage
    scene.setSleds(g.sleds)
    scene.setWaiting(g.match.phase === 'aim' ? g.match.current : null)
    scene.setAim(aiming ? { owner: g.match.current, angle: g.stage === 'angle' ? swingAngle(t) : g.angle } : null)
    scene.setPush(cam.stage === 'push' ? Math.min(1, elapsed / CAMERA_MS.push) : null)
    cam.view = viewFor(cam, now)
    scene.render(cam.view)
  })

  // 화면을 탭했을 때
  function handleTap() {
    const g = live.current
    const m = g.match
    const cam = g.cam
    if (m.phase === 'roundOver') {
      // 결과 시점으로 다 옮겨진 다음에만 다음 라운드로 (연타로 건너뛰지 않게)
      if (cam.stage === 'result' && performance.now() - cam.start >= CAMERA_MS.result) {
        update(nextRound(m))
        cam.followId = null
        setCam('fly')
      }
      return
    }
    if (!acceptsTap(cam.stage)) return // 카메라가 옮겨지는 중·박차기 중에는 무시
    if (cam.stage === 'fly') return enterAim() // 길 훑기 건너뛰기
    if (m.phase !== 'aim' || !g.stage) return
    if (isBotTurn(m)) return // 컴퓨터 차례에는 무시
    const t = performance.now() - g.stageStart
    if (g.stage === 'angle') enterPower(swingAngle(t))
    else startPush({ angle: g.angle, power: swingPower(t) })
  }

  const showGauge = camView === 'aim' && stageView === 'power'
  const hint = hintText(match, names, stageView, mode, camView) // 아래쪽 안내 글 (없으면 띠도 숨긴다)
  return (
    <div className="game" onPointerDown={handleTap}>
      <ScoreBoard match={match} names={names} />
      <div className="sheet-wrap" ref={holderRef}>
        {noWebGL && <p className="card no-webgl">이 기기에서는 게임을 열 수 없어요</p>}
        {showGauge && (
          <div className="gauge">
            <div className="gauge-fill" ref={fillRef} />
            <div className="gauge-guide" style={{ bottom: `${guide * 100}%` }}>
              <span>과녁</span>
            </div>
          </div>
        )}
        {match.phase === 'roundOver' && <RoundBanner match={match} names={names} />}
      </div>
      {hint && <p className="hint">{hint}</p>}
    </div>
  )
}

// 아래쪽 안내 글
function hintText(match, names, stage, mode, cam) {
  const who = names[match.current]
  if (cam === 'fly') return '얼음길을 살펴보는 중… (탭하면 건너뛰기)'
  if (cam === 'push' || match.phase === 'moving') return '쓩~'
  if (match.phase === 'roundOver') return '화면을 누르면 다음 라운드'
  if (match.phase === 'matchOver') return ''
  if (cam !== 'aim') return ''
  if (mode === 'computer' && match.current === 1) return '컴퓨터가 조준하는 중…'
  const turn = mode === 'friend' ? `${who} 차례 · ` : ''
  return stage === 'power' ? `${turn}게이지를 보고 탭! (힘)` : `${turn}화살표를 보고 탭! (방향)`
}

// 위쪽 점수판: 두 사람 이름, 승수, 남은 썰매, 라운드
function ScoreBoard({ match, names }) {
  const roundLabel = match.shootout ? '승부차기' : `${Math.min(match.round, 3)} 라운드`
  return (
    <header className="scoreboard card">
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
