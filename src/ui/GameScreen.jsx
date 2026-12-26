// 게임 화면: 연못 배경 위 얼음판(캔버스) + 위쪽 점수판 + 아래쪽 안내 글
// 경기 규칙은 rules/match.js, 썰매 움직임은 rules/physics.js가 정한다. 이 화면은 그 결과를 그리고 탭을 전달할 뿐이다.
//
// 조작 (골프 게임처럼): 화살표가 좌우로 흔들림 → 탭하면 각도 고정 → 게이지가 오르내림 → 탭하면 힘 고정, 출발
import { useRef, useState } from 'react'
import { createMatch, throwSled, finishThrow, nextRound } from '../rules/match.js'
import { step, isSettled } from '../rules/physics.js'
import { DT, SHEET, START, SLEDS_PER_ROUND, SHOOTOUT_SLEDS } from '../rules/sheet.js'
import { chooseShot } from '../rules/bot.js'
import { guidePower } from '../rules/guide.js'
import { swingAngle, swingPower, timeForAngle, timeForPower, ANGLE_PERIOD, POWER_PERIOD } from './swing.js'
import { drawSheet, COLORS } from './drawSheet.js'
import { AnimalFace, Medal, Sparkle, roundName } from './Badges.jsx'
import { EmojiBubble } from './EmojiButton.jsx'
import PondSheet from './PondSheet.jsx'
import SettingsButton, { BackButton } from './SettingsPanel.jsx'
import { playSfx } from './sound.js'
import { sfxEvents } from './sfxEvents.js'
import { newlyFallen, fallingFrames, pruneFalling } from './falling.js'
import { useAnimationFrame } from './useAnimationFrame.js'

// 컴퓨터 차례: 화살표·게이지를 적어도 이만큼(ms) 흔든 다음 멈춘다 (사람처럼 보이게)
const BOT_MIN_WAIT = 800
// 경기가 끝나면 마지막 라운드 결과를 이만큼(ms) 보여 준 뒤 결과 화면으로
const END_DELAY = 1500

// base, base+period, base+2*period … 중에서 min 이상인 첫 시각 (화살표가 같은 값으로 돌아오는 때)
function nextTime(base, period, min) {
  let t = base
  while (t < min) t += period
  return t
}

// onHome: 왼쪽 위 [X] 나가기: 로비로 돌아가기 (한 번 묻고 시작 화면으로)
export default function GameScreen({ mode, names, animals, onEnd, onHome }) {
  // 경기 상태 (점수판·안내 글을 다시 그릴 때 쓴다)
  const [match, setMatch] = useState(() => createMatch())
  // 매 프레임 바뀌는 값은 화면을 다시 그리지 않도록 ref에 둔다
  const live = useRef({
    match, // 최신 경기 상태
    sleds: match.sleds, // 지금 그릴 썰매 (움직이는 중에는 매 프레임 바뀐다)
    stage: 'angle', // 조준 단계: 'angle' | 'power' | null
    stageStart: performance.now(), // 지금 조준 단계가 시작된 시각
    angle: 0, // 고정한 각도
    guide: 0, // 힘 가이드: 고정한 각도로 과녁 정중앙에 멈추는 힘 (0~1)
    acc: 0, // 아직 계산하지 않고 쌓인 시간(초)
    bot: null, // 컴퓨터가 고른 샷과 멈출 시각 { shot, angleAt, powerAt }
    falling: [], // 떨어지는 중인 썰매 효과 (ui/falling.js)
  })
  // 지금 컴퓨터 차례인지
  const isBotTurn = (m) => mode === 'computer' && m.current === 1 && m.phase === 'aim'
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
    if (next.phase === 'moving' && g.match.phase !== 'moving') playSfx('launch') // 쉬익~
    const ended = (p) => p === 'roundOver' || p === 'matchOver'
    if (ended(next.phase) && !ended(g.match.phase)) playSfx('round') // 띠링~
    g.sleds = next.sleds
    g.match = next
    setMatch(next)
    if (next.phase === 'matchOver') setTimeout(() => onEnd?.(next), END_DELAY)
  }

  // 매 프레임: 움직이는 썰매 계산 + 얼음판 그리기
  useAnimationFrame((dt, now) => {
    const g = live.current
    if (g.match.phase === 'moving') {
      g.acc += dt
      // 쌓인 시간을 DT 단위로 나눠 계산한다 (규칙 코드와 똑같은 걸음으로)
      while (g.acc >= DT) {
        const nextSleds = step(g.sleds)
        for (const e of sfxEvents(g.sleds, nextSleds)) playSfx(e) // 부딪힘·벽 튕김 소리
        g.falling.push(...newlyFallen(g.sleds, nextSleds, now)) // 떨어진 썰매: 잠깐 작아지며 사라지는 효과
        g.sleds = nextSleds
        g.acc -= DT
        if (isSettled(g.sleds)) {
          g.acc = 0
          update(finishThrow(g.match, g.sleds))
          break
        }
      }
    }
    // 컴퓨터 차례: 샷을 고르고, 화살표·게이지가 그 값에 왔을 때 멈춘다
    if (isBotTurn(g.match) && g.stage) {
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
      if (g.stage === 'angle' && t >= g.bot.angleAt) {
        g.angle = g.bot.shot.angle
        g.guide = guidePower(g.angle) // 이 방향으로 과녁 정중앙에 멈추는 힘
        setStage('power')
      } else if (g.stage === 'power' && t >= g.bot.powerAt) {
        const shot = g.bot.shot
        g.bot = null
        setStage(null)
        g.acc = 0
        update(throwSled(g.match, shot))
      }
    }
    g.falling = pruneFalling(g.falling, now) // 다 사라진 효과는 지운다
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
        guide: g.guide,
      }
    }
    drawSheet(canvas.getContext('2d'), { sleds: g.sleds, aim, animals, falling: fallingFrames(g.falling, now) })
  })

  // 화면을 탭했을 때
  function handleTap() {
    const g = live.current
    const m = g.match
    if (m.phase === 'roundOver') return update(nextRound(m))
    if (m.phase !== 'aim' || !g.stage) return // 움직이는 중에는 무시 (연타 방지)
    if (isBotTurn(m)) return // 컴퓨터 차례에는 무시
    const t = performance.now() - g.stageStart
    if (g.stage === 'angle') {
      g.angle = swingAngle(t)
      g.guide = guidePower(g.angle) // 이 방향으로 과녁 정중앙에 멈추는 힘
      setStage('power')
    } else {
      const power = swingPower(t)
      setStage(null)
      g.acc = 0
      update(throwSled(m, { angle: g.angle, power }))
    }
  }

  const hint = hintText(match, names, stageView, mode) // 아래쪽 안내 글 (없으면 띠도 숨긴다)
  return (
    <PondSheet canvasRef={canvasRef} hint={hint} onPointerDown={handleTap} overlay={(L) => <LaneInfo match={match} L={L} animals={animals} />}>
      <BackButton onLeave={onHome} />
      <SettingsButton />
      <ScoreBoard match={match} names={names} />
      {match.phase === 'roundOver' && <RoundBanner match={match} names={names} animals={animals} />}
      <FirstThrow match={match} names={names} animals={animals} />
    </PondSheet>
  )
}

// 아래쪽 안내 글
function hintText(match, names, stage, mode) {
  const who = names[match.current]
  if (match.phase === 'moving') return '쓩~'
  if (match.phase === 'roundOver') return '화면을 누르면 다음 라운드'
  if (match.phase === 'matchOver') return ''
  if (mode === 'computer' && match.current === 1) return '컴퓨터가 조준하는 중…'
  // 조준 안내는 얼음 길 가운데에 크게 (PondSheet). 한 폰으로 둘이 하면 누구 차례인지도 위에
  return { ...aimGuide(stage), who: mode === 'friend' ? `${who} 차례` : undefined }
}

// 내가 조준할 때 얼음 길 가운데 안내 (수정 요청 2026-12-21). 온라인 화면도 같이 쓴다
export const aimGuide = (stage) =>
  stage === 'power' ? { title: '힘 조절', text: '게이지를 보고\n터치하세요!' } : { title: '방향 조절', text: '화살표를 보고\n터치하세요!' }

// 위쪽 점수판: 두 사람 이름, 승수, 남은 썰매, 라운드
export function ScoreBoard({ match, names }) {
  const roundLabel = match.shootout ? '승부차기' : `${Math.min(match.round, 3)} 라운드`
  return (
    <header className="scoreboard card">
      {[0, 1].map((p) => (
        <div key={p} className={`player ${match.current === p && match.phase === 'aim' ? 'turn' : ''}`}>
          <span className="dot" style={{ background: COLORS[p].body }} />
          <span className="name">{names[p]}</span>
          {/* 이긴 라운드 수: 메달 2개 (이기면 금메달로 채워진다) */}
          <span className="wins" aria-label={`${match.wins[p]}승`}>
            {Array.from({ length: Math.max(2, match.wins[p]) }, (_, i) => (
              <Medal key={i} won={i < match.wins[p]} color={COLORS[p]} />
            ))}
          </span>
          <span className="left">{'●'.repeat(match.left[p])}</span>
        </div>
      ))}
      <div className="round">{roundLabel}</div>
    </header>
  )
}

// 휴대폰: 점수판이 폰 카메라에 가려서, 라운드는 썰매가 떨어지는 얼음 길 맨 위에, 남은 썰매는 얼음 길 양옆에 보여 준다
// (사용자 피드백 2026-12-18: "말 사라지는 부분에 몇 라운드인지 뜨는 게 나을지도 & 라인 양옆 빈 공간에 남은 말 보여주기")
// PC: 라운드는 점수판에 그대로, 남은 썰매만 얼음 길 바로 양옆 출발 썰매(캐릭터) 옆에 세로로 보여 준다
// (사용자 피드백 2026-12-18: "PC도 남은 말은 사이드로, 캐릭터 옆으로")
// 왼쪽 = 나(자리 0), 오른쪽 = 상대(자리 1)
// emojis: 지금 떠 있는 이모지 말풍선 { 자리: { emoji, key } } (친구와 하는 온라인 게임만). 남은 썰매 바로 위에 뜬다
export function LaneInfo({ match, L, animals, emojis = {}, names = [] }) {
  const laneRight = L.lane.left + L.lane.width
  const faces = (p, size) =>
    Array.from({ length: match.left[p] }, (_, i) => <AnimalFace key={i} animal={animals[p]} size={size} />)
  // 말풍선: 남은 썰매 칸의 위 끝에서 조금 띄운다. 썰매를 다 던졌으면 맨 아래 썰매가 있던 자리에
  // left: 칸의 가운데, bottom: 칸의 아래 끝, size: 얼굴 크기, pad: 칸 위아래 안쪽 여백 (App.css의 .lane-left와 같게)
  const bubble = (p, left, bottom, size, pad) => {
    const n = match.left[p]
    const height = n === 0 ? 0 : n * size + (n - 1) * 2 + pad * 2
    return emojis[p] && <EmojiBubble key={`emoji-${p}-${emojis[p].key}`} emoji={emojis[p].emoji} name={names[p]} left={left} bottom={bottom - height - 9} />
  }
  if (L.kind === 'pc') {
    // 출발 썰매 높이(START.y)에 맞춰, 얼음 길 울타리 바로 바깥에 붙인다
    const unit = L.lane.width / SHEET.width
    const top = L.lane.top + (START.y + 8) * unit // 아래 끝을 출발 썰매 바닥 높이에 맞춘다
    const gap = 24 // 울타리와 떨어진 거리
    const half = 25 // 남은 썰매 칸 너비(얼굴 40 + 여백)의 절반
    return [0, 1].map((p) => [
      bubble(p, p === 0 ? L.lane.left - gap - half : laneRight + gap + half, top, 40, 6),
      <div
        key={p}
        className={`lane-left pc-side ${p === 0 ? 'to-left' : 'to-right'}`}
        style={{ left: p === 0 ? L.lane.left - gap : laneRight + gap, top }}
        aria-label={`남은 썰매 ${match.left[p]}개`}
      >
        {faces(p, 40)}
      </div>,
    ])
  }
  const roundLabel = match.shootout ? '승부차기' : `${Math.min(match.round, 3)} 라운드`
  const boxW = L.ox * 2 + L.bg.w * L.s // 화면 너비
  const bottom = L.lane.top + L.lane.height
  // 양옆 빈 곳의 가운데 (화면 안에 보이는 부분 기준)
  const centers = [L.lane.left / 2, (laneRight + boxW) / 2]
  return (
    <>
      <div className="lane-round" style={{ left: L.lane.left + L.lane.width / 2, top: L.lane.top + 4 * L.s }}>
        {roundLabel}
      </div>
      {[0, 1].map((p) => (
        <div key={p} className="lane-left" style={{ left: centers[p], top: bottom }} aria-label={`남은 썰매 ${match.left[p]}개`}>
          {/* 남은 썰매 수만큼 그 사람 동물 얼굴 (사용자 피드백 2026-12-18: 네모 대신 캐릭터로) */}
          {faces(p, 32)}
        </div>
      ))}
      {[0, 1].map((p) => bubble(p, centers[p], bottom, 32, 5))}
    </>
  )
}

// 라운드를 시작할 때 "○○ 먼저 던져요" 카드를 잠깐 띄운다 (CSS가 1.6초 뒤 저절로 숨긴다)
// 아직 아무도 안 던졌을 때만 그린다. 라운드마다 key가 바뀌어 새로 튀어나온다 (수정 요청 2026-12-21)
export function FirstThrow({ match, names, animals }) {
  const full = match.shootout ? SHOOTOUT_SLEDS : SLEDS_PER_ROUND
  if (match.phase !== 'aim' || match.left[0] !== full || match.left[1] !== full) return null
  const p = match.first
  return (
    <div key={match.round} className="round-pop first-pop" role="status" style={{ '--c': COLORS[p].body, '--cd': COLORS[p].dark }}>
      <div className="round-pop-tag">{roundName(match.round)}</div>
      <div className="round-pop-faces">
        <AnimalFace animal={animals[p]} size={64} />
      </div>
      <div className="round-pop-text">{names[p]} 먼저 던져요</div>
    </div>
  )
}

// 라운드가 끝났을 때 결과 알림: 크림색 카드가 통 튀어나오고, 이긴 동물 앞모습 + "산타 승리!" (위에 작게 몇 라운드)
// 테두리·리본은 이긴 사람 색. 무승부면 두 동물이 나란히 "무승부"
// (사용자 피드백 2026-12-18: "라운드 승리 표기 밤티")
export function RoundBanner({ match, names, animals }) {
  const last = match.history[match.history.length - 1]
  const draw = last.winner === null
  const color = draw ? { body: '#d9a54a', dark: '#8a5a2b' } : COLORS[last.winner]
  return (
    <div className={`round-pop${draw ? ' draw' : ''}`} role="status" style={{ '--c': color.body, '--cd': color.dark }}>
      <div className="round-pop-tag">{roundName(last.round)}</div>
      <div className="round-pop-faces">
        {(draw ? [0, 1] : [last.winner]).map((p) => (
          <AnimalFace key={p} animal={animals[p]} size={64} />
        ))}
      </div>
      <div className="round-pop-text">{draw ? '무승부' : `${names[last.winner]} 승리!`}</div>
      {!draw && (
        <>
          <Sparkle className="s1" />
          <Sparkle className="s2" />
          <Sparkle className="s3" />
        </>
      )}
    </div>
  )
}
