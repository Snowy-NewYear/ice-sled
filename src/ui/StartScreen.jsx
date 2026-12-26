// 시작 화면: 위쪽 막대 + 연못 배경 + 제목 로고 + 과녁 + 내 동물이 탄 썰매 + 아래 메뉴
// 위쪽 막대 (수정 요청 2026-12-20, 다른 세로 화면 게임들과 같은 틀):
//   왼쪽 톱니바퀴(효과음·배경음 설정, SettingsPanel.jsx) + 게임 이름, 오른쪽 [나가기](마을 안에서 열었을 때만)
// 아래 메뉴: [게임 방법] [친구와 하기] [컴퓨터와 하기]를 같은 모양으로. 게임 방법은 처음 들어온 사람에게 저절로 열린다 (Tutorial.jsx)
// 배경은 세로 화면이면 start-mobile, 가로 화면이면 start-pc 그림 (App.css의 .start)
import { useEffect, useRef, useState } from 'react'
import SettingsButton, { VillageButton } from './SettingsPanel.jsx'
import { HelpButton } from './Tutorial.jsx'
import { rivalAnimal } from '../net/character.js'
import { realAnimal, useLookData } from '../net/look.js'
import { playSfx } from './sound.js'
import { drawSled } from './drawSheet.js'
import { loginEnabled, myRecord } from '../net/auth.js'

// 배경 그림 주소: https://로 시작하는 전체 주소로 넘긴다. 'art/…'처럼 짧게 넘기면 브라우저가
// CSS 파일이 있는 assets/ 폴더에서 찾아서, 배포 주소에서 배경이 안 나온다 (2026-12-26 고침)
const bgUrl = (file) => `url(${new URL(`art/${file}`, globalThis.document?.baseURI ?? 'http://localhost/')})`
export const BG_STYLE = { '--bg-mobile': bgUrl('start-mobile.webp'), '--bg-pc': bgUrl('start-pc.webp') }

export default function StartScreen({ animal, onStart }) {
  return (
    <div className="menu start lobby" style={BG_STYLE}>
      <header className="start-bar">
        <SettingsButton />
        <h1 className="start-bar__title">얼음 썰매</h1>
        <VillageButton />
      </header>
      <img className="start-logo" src="art/logo.webp" alt="얼음 썰매" />
      <TargetPicture />
      <SledPicture animal={animal} />
      {/* 과녁 안내 글과 로그인 안내 글은 뺐다 (수정 요청 2026-12-20). 로그인한 사람의 승률만 보여 준다 */}
      <div className="start-menu">
        <MyRecord />
        <HelpButton animals={[animal, rivalAnimal(realAnimal(animal))]} autoOpen />
        <button className="btn btn-start" onClick={() => { playSfx('tap'); onStart('friend') }}>
          <FriendsIcon /> 친구와 하기
        </button>
        <button className="btn btn-start" onClick={() => { playSfx('tap'); onStart('computer') }}>
          <ComputerIcon /> 컴퓨터와 하기
        </button>
      </div>
    </div>
  )
}

// 내 승률 한 줄: "내 승률 67% · 2승 1패" (로그인한 사람만. 손님에게는 아무것도 보여 주지 않는다)
// 로그인 기능이 꺼져 있거나 읽다가 실패하면 아무것도 보여 주지 않는다
function MyRecord() {
  const [record, setRecord] = useState(undefined) // undefined: 아직 모름/실패, null: 손님, { wins, plays }
  useEffect(() => {
    let alive = true
    myRecord().then((r) => alive && setRecord(r))
    return () => {
      alive = false
    }
  }, [])
  if (!loginEnabled() || !record) return null
  let text
  if (record.plays === 0) text = '내 승률 · 아직 기록이 없어요'
  else text = `내 승률 ${Math.round((record.wins / record.plays) * 100)}% · ${record.wins}승 ${record.plays - record.wins}패`
  return <p className="start-record">{text}</p>
}

// 얼음 위 과녁 (위에서 비스듬히 본 납작한 원): 픽셀 하나하나 칠해서 픽셀아트처럼
export function TargetPicture() {
  const ref = useRef(null)
  useEffect(() => {
    const ctx = ref.current.getContext('2d')
    const W = 64
    const H = 30
    const cx = W / 2 - 0.5
    const cy = H / 2 - 0.5
    // 가운데에서 얼마나 떨어졌는지 (바깥 테두리 = 1)
    const dist = (x, y) => Math.hypot((x - cx) / (W / 2 - 0.5), (y - cy) / (H / 2 - 0.5))
    const rings = [
      [1, '#3f4f8f'], // 바깥 테두리 (남색)
      [0.92, '#f4f6fb'], // 흰 원
      [0.66, '#e06a88'], // 분홍 원 테두리
      [0.6, '#f8c4d0'], // 분홍 원
      [0.32, '#d8476e'], // 진분홍 중심
    ]
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = dist(x, y)
        let color = null
        for (const [r, c] of rings) if (d <= r) color = c
        if (color) {
          ctx.fillStyle = color
          ctx.fillRect(x, y, 1, 1)
        }
      }
    }
    // 가운데 흰 꽃 (꽃잎 다섯 개 + 가운데)
    ctx.fillStyle = '#ffffff'
    for (const [dx, dy] of [[0, 0], [0, -2], [-2, -1], [2, -1], [-1, 2], [1, 2]]) {
      ctx.fillRect(Math.round(cx) + dx, Math.round(cy) + dy, 1, 1)
    }
  }, [])
  return <canvas ref={ref} className="start-target" width={64} height={30} />
}

// 내 동물이 썰매에 탄 그림 + 얼음에 난 썰매 자국과 튀는 눈 (동물 그림을 다 불러올 때까지 잠깐 다시 그린다)
// animal이 null이면 빈 썰매, owner는 좌석 색 (0: 내 색, 1: 상대 색)
const PAD = { x: 18, y: 22 } // 모자·날개가 잘리지 않게 둘레에 둔 빈칸 (화면 자리는 CSS의 음수 여백으로 그대로)
export function SledPicture({ animal, owner = 0 }) {
  const ref = useRef(null)
  const look = useLookData(animal) // 상대의 옷 그림이 늦게 오면 그때 다시 그린다
  useEffect(() => {
    let tries = 0
    const draw = () => {
      const ctx = ref.current?.getContext('2d')
      if (!ctx) return
      ctx.imageSmoothingEnabled = false
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, 56 + PAD.x * 2, 100 + PAD.y)
      ctx.translate(PAD.x, PAD.y)
      // 썰매 자국: 양쪽 날 아래로 조금씩 벌어지며 흐려지는 흰 줄
      for (let y = 62; y < 98; y++) {
        const spread = Math.floor((y - 62) / 9)
        ctx.fillStyle = `rgba(255, 255, 255, ${0.9 - (y - 62) / 45})`
        ctx.fillRect(11 - spread, y, 2, 1)
        ctx.fillRect(43 + spread, y, 2, 1)
      }
      // 튀는 눈
      ctx.fillStyle = '#ffffff'
      for (const [x, y] of [[4, 68], [1, 74], [6, 78], [50, 68], [53, 74], [48, 78]]) ctx.fillRect(x, y, 2, 2)
      drawSled(ctx, { owner, x: 14, y: 22 }, animal, 2)
      if (++tries < 20) timer = setTimeout(draw, 100)
    }
    let timer = setTimeout(draw, 0)
    return () => clearTimeout(timer)
  }, [animal, owner, look])
  return <canvas ref={ref} className="start-sled" width={56 + PAD.x * 2} height={100 + PAD.y} />
}

// 버튼 아이콘 (픽셀 그림): 사람 두 명, 모니터
function FriendsIcon() {
  return (
    <svg className="btn-icon" viewBox="0 0 14 10" shapeRendering="crispEdges" aria-hidden="true">
      {[0, 8].map((x) => (
        <g key={x}>
          {/* 동그란 머리 */}
          <rect x={x + 2} y="0" width="2" height="1" />
          <rect x={x + 1} y="1" width="4" height="2" />
          <rect x={x + 2} y="3" width="2" height="1" />
          {/* 어깨가 둥근 몸 */}
          <rect x={x + 1} y="5" width="4" height="1" />
          <rect x={x} y="6" width="6" height="4" />
        </g>
      ))}
    </svg>
  )
}
function ComputerIcon() {
  return (
    <svg className="btn-icon" viewBox="0 0 12 10" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M0 0h12v7H0z M1 1v5h10V1z" fillRule="evenodd" />
      <rect x="5" y="7" width="2" height="2" />
      <rect x="3" y="9" width="6" height="1" />
    </svg>
  )
}
