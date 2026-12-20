// 게임 방법 안내 (연날리기 게임의 "게임 방법"과 같은 틀)
//   카드 한 장 = 제목 + 움직이는 그림(움짤) + 짧은 설명. [닫기/이전] [다음/시작]으로 넘긴다
//   시작 화면 아래 메뉴의 [게임 방법] 버튼으로 언제든 다시 볼 수 있다 (HelpButton)
//   처음 게임에 들어온 사람에게는 시작 화면에서 저절로 열린다 (shouldAutoOpen / markSeen)
//   저절로 열린 안내를 닫으면: 화면을 어둡게 하고 ? 버튼만 빛나게, 위아래로 움직이는 화살표가 ?를 가리키며
//   "왼쪽 위 ? 버튼으로 언제든 다시 볼 수 있어요"를 보여 준다 (HelpCoach). 처음 한 번만
//   (사용자 요청 2026-12-18: "처음에만 나오고 나중에 다시 ?를 볼 때는 이 안내는 나오지 않도록",
//    "게임안내를 종료한 후에 화면을 반투명한 검은색 처리를 하고 물음표 버튼만 빛나게 … 화살표가 물음표를 가르키면서")
// 움짤은 gif 파일이 아니라 캔버스에 매 프레임 그린다. 썰매 그림은 게임과 같은 drawSled를 쓴다
import { useLayoutEffect, useRef, useState } from 'react'
import { drawSled, COLORS } from './drawSheet.js'
import { useAnimationFrame } from './useAnimationFrame.js'
import { playSfx } from './sound.js'

// 한 번 본 사람인지 브라우저에 기억해 두는 이름표
const SEEN_KEY = 'sled_tutorial_seen'

// 처음 들어온 사람이면 true (기억 장소를 못 쓰는 브라우저면 매번 띄우지 않게 false)
export function shouldAutoOpen(storage = globalThis.localStorage) {
  try {
    return storage.getItem(SEEN_KEY) !== '1'
  } catch {
    return false
  }
}

// "봤음"을 기억한다
export function markSeen(storage = globalThis.localStorage) {
  try {
    storage.setItem(SEEN_KEY, '1')
  } catch {
    // 기억 못 해도 게임은 그대로
  }
}

// 안내 페이지들: 제목, 그림 종류, 굵은 한 줄(lead), 짧은 항목들(items)
const PAGES = [
  {
    title: '① 방향 정하기',
    art: 'aim',
    lead: '흔들리는 화살표를 보고 탭!',
    items: ['탭한 순간의 방향으로 정해져요', '썰매는 그 방향으로 곧게 미끄러져요'],
  },
  {
    title: '② 힘 정하기',
    art: 'power',
    lead: '오르내리는 게이지를 보고 탭!',
    items: ['많이 차면 멀리, 조금 차면 가까이', "'과녁' 선에 맞추면 과녁 정중앙까지 가요"],
  },
  {
    title: '③ 과녁 중앙을 노려라',
    art: 'target',
    lead: '과녁 중앙에 가장 가까운 썰매가 라운드 승리!',
    items: ['과녁 밖에 멈춘 썰매는 점수가 없어요', '과녁 안에 아무도 없으면 무승부'],
  },
  {
    title: '④ 밀어내기와 떨어지기',
    art: 'bump',
    lead: '썰매끼리 부딪히면 밀려나요',
    items: ['상대 썰매를 밀어내 보세요', '양옆과 아래는 벽이라 튕겨 나와요', '과녁 너머 끝을 넘으면 떨어져요!'],
  },
  {
    title: '⑤ 경기 규칙',
    art: 'rules',
    items: [
      '라운드마다 썰매 3개씩 번갈아 던져요',
      '2라운드를 먼저 이기면 승리!',
      '진 사람이 다음 라운드에 먼저 던져요',
      '3라운드 뒤 동점이면 승부차기 (1개씩)',
    ],
  },
]

// ── 움짤 그리기 도우미 ──
// 캔버스 크기 (픽셀). CSS로 같은 비율로 보여 준다 (image-rendering: pixelated)
const W = 300
const H = 180
const ICE = '#dfe9f6' // 얼음 색

// 썰매 하나 (x, y는 캔버스 픽셀. drawSled는 1칸 = 2픽셀 단위라서 반으로 나눠 넘긴다)
function sled(ctx, owner, x, y, animal) {
  drawSled(ctx, { owner, x: x / 2, y: y / 2 }, animal, 2)
}

// 방향 화살표 (게임 화면과 같은 점선 몸통 + 세모 화살촉). angle: 위쪽 0°, 오른쪽 +
function arrow(ctx, cx, cy, angle, owner, len = 86) {
  const c = COLORS[owner]
  const rad = (angle * Math.PI) / 180
  const dx = Math.sin(rad)
  const dy = -Math.cos(rad)
  for (let d = 30; d < len - 8; d += 4) {
    const px = Math.round(cx + dx * d)
    const py = Math.round(cy + dy * d)
    ctx.fillStyle = c.dark
    ctx.fillRect(px - 4, py - 4, 8, 8)
    ctx.fillStyle = c.body
    ctx.fillRect(px - 2, py - 2, 4, 4)
  }
  const tx = cx + dx * len
  const ty = cy + dy * len
  ctx.fillStyle = c.body
  ctx.strokeStyle = c.dark
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(tx, ty)
  ctx.lineTo(tx - dx * 12 + dy * 8, ty - dy * 12 - dx * 8)
  ctx.lineTo(tx - dx * 12 - dy * 8, ty - dy * 12 + dx * 8)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
}

// 화살표가 오가는 범위 (반투명 부채꼴, 양쪽 40°)
function fan(ctx, cx, cy, r) {
  const half = (40 * Math.PI) / 180
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.arc(cx, cy, r, -Math.PI / 2 - half, -Math.PI / 2 + half)
  ctx.closePath()
  ctx.fillStyle = 'rgba(255, 246, 230, 0.6)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(63, 51, 146, 0.55)'
  ctx.lineWidth = 2
  ctx.stroke()
}

// 과녁 (게임과 같은 색: 흰 바깥 원, 분홍 원, 진분홍 중심). r: 바깥 원 반지름
function target(ctx, cx, cy, r) {
  const looks = [
    [r, '#f4f6fb', '#3f4f8f'],
    [r * 0.66, '#f8c4d0', '#d8476e'],
    [r * 0.32, '#d8476e', '#b23258'],
  ]
  for (const [rr, fill, line] of looks) {
    ctx.beginPath()
    ctx.arc(cx, cy, rr - 1, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = line
    ctx.stroke()
  }
}

// "탭!" 말풍선 (남보라 바탕 크림 글씨)
function tapBubble(ctx, x, y, text = '탭!') {
  ctx.font = '700 16px Title, Body, sans-serif'
  const w = ctx.measureText(text).width + 18
  ctx.fillStyle = '#3f3392'
  ctx.fillRect(Math.round(x - w / 2), y - 13, Math.round(w), 26)
  ctx.fillStyle = '#fff6e6'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 1)
  ctx.textAlign = 'start'
}

// 0~1 사이로 자르기, 부드럽게 멈추기(감속)
const clamp01 = (v) => Math.max(0, Math.min(1, v))
const easeOut = (v) => 1 - (1 - v) * (1 - v)

// 각 장면: t = 이 장면이 시작된 뒤 흐른 시간(초). 모두 일정 시간마다 처음부터 반복한다
const SCENES = {
  // ① 화살표가 좌우로 흔들리다가 탭하면 멈춘다
  aim(ctx, t, animals) {
    const T = t % 4
    const cx = 150
    const cy = 150
    fan(ctx, cx, cy, 110)
    const swing = (s) => 40 * Math.sin((s / 2.4) * Math.PI * 2)
    const angle = swing(Math.min(T, 2.15))
    arrow(ctx, cx, cy, angle, 0)
    sled(ctx, 0, cx, cy, animals[0])
    if (T > 2.15) tapBubble(ctx, 240, 40)
  },
  // ② 게이지가 오르내리다가 탭하면 멈추고, 썰매가 출발한다
  power(ctx, t, animals) {
    const T = t % 4.6
    const cx = 130
    const angle = 8
    const guide = 0.72 // '과녁' 선 높이
    // 게이지 (게임과 같은 크림색 + 남보라 테두리, 아래에서 위로 찬다)
    const gx = 196
    const gy = 54
    const gw = 14
    const gh = 110
    const tri = (s) => 1 - Math.abs(((s / 1.6) % 2) - 1) // 0→1→0 왕복
    const stopAt = 1.6 * 0.72 + 1.6 // 두 번째로 오를 때 '과녁' 선에서 멈춘다
    const power = T < stopAt ? tri(T) : guide
    ctx.fillStyle = '#3f3392'
    ctx.fillRect(gx - 3, gy - 3, gw + 6, gh + 6)
    ctx.fillStyle = '#fff6e6'
    ctx.fillRect(gx, gy, gw, gh)
    const filled = Math.round(gh * power)
    ctx.fillStyle = power > 0.85 ? '#d36f86' : '#f2b552'
    ctx.fillRect(gx, gy + gh - filled, gw, filled)
    const ly = Math.round(gy + gh - gh * guide)
    ctx.fillStyle = '#3f3392'
    ctx.fillRect(gx - 6, ly - 1, gw + 12, 3)
    ctx.font = '700 13px Body, sans-serif'
    ctx.textBaseline = 'middle'
    ctx.fillText('과녁', gx + gw + 9, ly + 1)
    // 썰매: 멈춘 뒤 0.5초 있다가 그 방향으로 미끄러져 화면 위로 나간다
    const go = clamp01((T - stopAt - 0.5) / 1.1)
    const d = easeOut(go) * 230
    const rad = (angle * Math.PI) / 180
    if (go === 0) arrow(ctx, cx, 150, angle, 0, 80)
    sled(ctx, 0, cx + Math.sin(rad) * d, 150 - Math.cos(rad) * d, animals[0])
    if (T > stopAt && go === 0) tapBubble(ctx, 255, 30)
  },
  // ③ 상대 썰매가 있는 과녁으로 내 썰매가 미끄러져 와서 중앙 가까이 멈추면 승리
  target(ctx, t, animals) {
    const T = t % 5
    target(ctx, 150, 86, 72)
    // 상대 썰매: 분홍 원 근처
    sled(ctx, 1, 96, 112, animals[1])
    // 내 썰매: 아래에서 올라와 중앙 가까이 멈춘다
    const go = easeOut(clamp01(T / 1.6))
    const x = 170 + (158 - 170) * go
    const y = 230 + (94 - 230) * go
    // 멈춘 뒤: 이긴 썰매 둘레에 금색 고리 (반짝반짝) + "승리!"
    const shine = T > 1.9 && (Math.floor(T * 3) % 2 === 0 || T > 3)
    if (shine) {
      ctx.beginPath()
      ctx.arc(x, y, 26, 0, Math.PI * 2)
      ctx.lineWidth = 4
      ctx.strokeStyle = '#f6c94c'
      ctx.stroke()
    }
    sled(ctx, 0, x, y, animals[0])
    if (shine) tapBubble(ctx, 236, 40, '승리!')
  },
  // ④ 내 썰매가 상대 썰매를 쳐서, 상대 썰매가 위쪽 끝을 넘어 떨어진다
  bump(ctx, t, animals) {
    const T = t % 5
    // 위쪽: 얼음이 끝나는 곳 (넘으면 떨어진다)
    ctx.fillStyle = '#5a6aa8'
    ctx.fillRect(0, 0, W, 22)
    ctx.fillStyle = '#3f4f8f'
    for (let x = 0; x < W; x += 12) ctx.fillRect(x, 22, 6, 4)
    ctx.font = '700 12px Body, sans-serif'
    ctx.fillStyle = '#fff6e6'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillText('여기를 넘으면 떨어져요', 150, 11)
    ctx.textAlign = 'start'
    target(ctx, 150, 120, 72)
    const hit = 1.0 // 부딪히는 시각
    const blueY0 = 92
    // 내 썰매: 빠르게 올라와 부딪히면 멈춘다
    const redY = T < hit ? 240 - (240 - (blueY0 + 34)) * (T / hit) : blueY0 + 34
    // 상대 썰매: 부딪힌 뒤 위로 밀려나 끝을 넘으면 작아지며 사라진다
    const push = clamp01((T - hit) / 0.9)
    const blueY = blueY0 - 70 * easeOut(push)
    const fall = clamp01((T - hit - 0.7) / 0.6)
    if (fall < 1) {
      ctx.save()
      ctx.globalAlpha = 1 - fall
      const k = 1 - 0.6 * fall
      ctx.translate(150, blueY)
      ctx.scale(k, k)
      ctx.translate(-150, -blueY)
      sled(ctx, 1, 150, blueY, animals[1])
      ctx.restore()
    }
    sled(ctx, 0, 150, redY, animals[0])
    if (T > hit && T < hit + 0.7) tapBubble(ctx, 222, blueY0 + 30, '쿵!')
    if (T > hit + 1.3 && T < 4.6) tapBubble(ctx, 236, 54, '퐁당!')
  },
}

// 캔버스 움짤 (장면이 바뀌면 처음부터)
function CanvasArt({ kind, animals }) {
  const ref = useRef(null)
  const time = useRef(0)
  useAnimationFrame((dt) => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    time.current += dt
    ctx.imageSmoothingEnabled = false
    ctx.fillStyle = ICE
    ctx.fillRect(0, 0, W, H)
    SCENES[kind](ctx, time.current, animals)
  })
  return <canvas ref={ref} className="tut-canvas" width={W} height={H} />
}

// ⑤ 경기 규칙 그림: 라운드 칸 3개가 차례로 채워지고 "2승 승리!" (CSS 움직임)
function RulesArt() {
  const rounds = [0, 1, 0] // 라운드마다 이긴 사람 (0 빨강 나, 1 파랑 상대)
  return (
    <div className="tut-rules" aria-hidden="true">
      <div className="tut-rounds">
        {rounds.map((p, i) => (
          <div key={i} className="tut-round">
            <span className="tut-round__label">{i + 1}R</span>
            <i className={`tut-round__win tut-round__win--${i}`} style={{ background: COLORS[p].body, borderColor: COLORS[p].dark }} />
          </div>
        ))}
      </div>
      <p className="tut-rules__win">2승 먼저 하면 승리!</p>
    </div>
  )
}

function Art({ kind, animals }) {
  if (kind === 'rules') return <RulesArt />
  return (
    <div className="tut-art" aria-hidden="true">
      <CanvasArt kind={kind} animals={animals} />
    </div>
  )
}

// 게임 방법 카드
//   animals: [내 동물, 상대 동물] (움짤 속 썰매에 태운다)
//   lastLabel: 마지막 장 오른쪽 버튼 글씨 (시작 화면 '시작', 게임 중 '계속하기')
export default function Tutorial({ animals, lastLabel = '시작', onClose }) {
  const [i, setI] = useState(0)
  const page = PAGES[i]
  const last = i === PAGES.length - 1
  const go = (fn) => {
    playSfx('tap')
    fn()
  }
  return (
    <div
      className="settings-overlay tut-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="게임 방법"
      onPointerDown={(e) => e.stopPropagation()} // 카드를 눌러도 뒤의 게임이 탭으로 받지 않게
    >
      <div className="settings-card tut-card">
        <button type="button" className="tut-close" aria-label="게임 방법 닫기" onClick={() => go(onClose)}>
          ✕
        </button>
        {/* 쪽수(1/5)와 쪽 점은 쓰지 않는다: 제목 앞 ①과 겹친다 (수정 요청 2026-12-20) */}
        <p className="tut-eyebrow">게임 방법</p>
        <h2 className="tut-title">{page.title}</h2>
        <Art key={i} kind={page.art} animals={animals} />
        {page.lead && <p className="tut-lead">{page.lead}</p>}
        {page.items && (
          <ul className="tut-lines">
            {page.items.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        )}
        <div className="tut-actions">
          <button type="button" className="v-btn" onClick={() => go(() => (i === 0 ? onClose() : setI(i - 1)))}>
            {i === 0 ? '닫기' : '이전'}
          </button>
          <button type="button" className="v-btn v-btn--main" onClick={() => go(() => (last ? onClose() : setI(i + 1)))}>
            {last ? lastLabel : '다음'}
          </button>
        </div>
      </div>
    </div>
  )
}

// 시작 화면 아래 메뉴의 [게임 방법] 버튼(책 그림 + 글자) + 누르면 열리는 게임 방법
// (사용자 결정 2026-12-19: ? 대신 "게임 방법" 글자 버튼, 시작 화면에만 둔다.
//  수정 요청 2026-12-20: 오른쪽 위에서 아래 메뉴로 옮겨 [친구와 하기]·[컴퓨터와 하기]와 같은 모양으로)
//   autoOpen: true면 처음 들어온 사람에게 저절로 연다
// 책 그림 (윷놀이와 같은 펼친 책): b 갈색 표지, p 크림색 책장, s 접힌 가운데 그림자, l 글줄
const BOOK = [
  '..ppp....ppp..',
  '.pppppssppppp.',
  'bpllllssllllpb',
  'bpppppsspppppb',
  'bpllllssllllpb',
  'bpppppsspppppb',
  'bplllpsslllppb',
  'bpppppsspppppb',
  'bbbbbbppbbbbbb',
  '.bbbbbbbbbbbb.',
]
const BOOK_COLORS = { b: '#8b4a22', p: '#fff3d6', s: '#d9b57a', l: '#b58a55' }
export function HelpButton({ animals, autoOpen = false, lastLabel }) {
  // 처음이면 열린 채로 시작하고, 저절로 열린 것인지(first)도 기억한다
  const [first, setFirst] = useState(() => autoOpen && shouldAutoOpen())
  const [open, setOpen] = useState(first)
  const [coach, setCoach] = useState(false) // 게임 방법 버튼 알려 주기 (어두운 화면 + 화살표)
  const ref = useRef(null)
  function close() {
    markSeen() // 한 번 보면(닫으면) 다음부터는 저절로 열리지 않는다
    setOpen(false)
    if (first) setCoach(true) // 처음 저절로 열린 안내를 닫았을 때만 게임 방법 버튼을 알려 준다
    setFirst(false)
  }
  return (
    <>
      <button
        ref={ref}
        type="button"
        className={`btn btn-start help-menu-btn${coach ? ' is-lit' : ''}`}
        aria-label="게임 방법"
        onClick={() => {
          playSfx('tap')
          setCoach(false)
          setOpen(true)
        }}
      >
        <svg className="help-btn__book" viewBox="0 0 14 10" aria-hidden="true" shapeRendering="crispEdges">
          {BOOK.flatMap((row, y) =>
            [...row].map((ch, x) => (ch === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={BOOK_COLORS[ch]} />)),
          )}
        </svg>
        게임 방법
      </button>
      {coach && <HelpCoach target={ref} onClose={() => setCoach(false)} />}
      {open && <Tutorial animals={animals} lastLabel={lastLabel} onClose={close} />}
    </>
  )
}

// 게임 방법 버튼 알려 주기: 화면을 반투명한 검은색으로 덮고(게임 방법 버튼만 위로 올라와 빛난다),
// 위아래로 살짝씩 움직이는 화살표가 그 버튼을 가리키며 안내 글을 보여 준다. 화면 아무 데나 누르면 닫힌다
// target: 가리킬 게임 방법 버튼. 화살표와 안내 글을 그 버튼 바로 위에 놓는다
function HelpCoach({ target, onClose }) {
  const [above, setAbove] = useState(null) // 화면 아래 끝에서 버튼 위쪽 끝까지 (px)
  useLayoutEffect(() => {
    const btn = target.current
    const box = btn?.offsetParent
    if (btn && box) setAbove(box.clientHeight - btn.offsetTop)
  }, [target])
  return (
    <div
      className="help-coach"
      role="dialog"
      aria-label="게임 방법 다시 보기 안내"
      onPointerDown={(e) => {
        e.stopPropagation() // 뒤의 화면이 탭으로 받지 않게
        playSfx('tap')
        onClose()
      }}
    >
      <svg className="help-coach__arrow" style={{ bottom: above + 10 }} viewBox="-1 -1 12 13" aria-hidden="true">
        {/* 아래를 가리키는 화살표 (크림색 + 남보라 테두리) */}
        <polygon points="5,11 10,6 7,6 7,0 3,0 3,6 0,6" fill="#fff3d6" stroke="#3f3392" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      <p className="help-coach__text" style={{ bottom: above + 64 }}>
        아래 <b>게임 방법</b> 버튼으로
        <br />
        언제든 게임 방법을 다시 볼 수 있어요
      </p>
      <p className="help-coach__tip">화면을 누르면 닫혀요</p>
    </div>
  )
}
