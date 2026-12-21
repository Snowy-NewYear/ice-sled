// 왼쪽 위 톱니바퀴 버튼과 설정 창 (연날리기 게임과 같은 모양·크기)
// 설정 창: 효과음 크기 · 배경음 크기 (둘 다 슬라이더) → 계속하기
// 나가는 버튼은 설정 창 밖 오른쪽 위에 있다 (사용자 결정 2026-12-20: 모든 게임에서 설정은 왼쪽 위, 나가기는 오른쪽 위):
//   시작 화면은 위쪽 막대 오른쪽 [나가기](마을 안일 때만), 게임 화면은 오른쪽 위 [X](나가기: 로비로)
import { useState } from 'react'
import { getSettings, setSettings, playSfx } from './sound.js'
import { isInVillage, exitToVillage } from '../net/village.js'

// 마을 게임들과 같은 톱니바퀴: 11×11 도트
const GEAR = '....ooo.... .oo.ooo.oo. .ooooooooo. ..ooooooo.. oooo...oooo oooo...oooo oooo...oooo ..ooooooo.. .ooooooooo. .oo.ooo.oo. ....ooo....'.split(' ')

// 톱니바퀴 버튼 + 누르면 열리는 설정 창
export default function SettingsButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        className="gear-btn"
        aria-label="설정"
        title="설정"
        onPointerDown={(e) => e.stopPropagation()} // 게임 화면에서 눌러도 얼음판 탭으로 치지 않게
        onClick={() => {
          playSfx('tap')
          setOpen(true)
        }}
      >
        <svg viewBox="0 0 11 11" width="22" height="22" aria-hidden="true" shapeRendering="crispEdges">
          {GEAR.flatMap((row, y) =>
            [...row].map((ch, x) => (ch === 'o' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)),
          )}
        </svg>
      </button>
      {open && <SettingsPanel onClose={() => setOpen(false)} />}
    </>
  )
}

function SettingsPanel({ onClose }) {
  const [settings, setLocal] = useState(getSettings)
  // 손잡이를 끄는 동안 계속 바꾸고 바로 적용한다 (key: 'sfx' 효과음 | 'bgm' 배경음. 배경음은 0이면 멈춘다)
  function slide(key, v) {
    const next = { ...settings, [key]: v }
    setLocal(next)
    setSettings(next)
  }
  return (
    <div
      className="settings-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="설정"
      onPointerDown={(e) => e.stopPropagation()} // 창을 눌러도 뒤의 게임이 탭으로 받지 않게
    >
      <div className="settings-card">
        <h2 className="settings-title">설정</h2>
        <div className="set-rows">
          {/* 효과음은 손을 떼면 바뀐 크기로 한 번 들려준다 */}
          <SliderRow label="효과음" value={settings.sfx} onChange={(v) => slide('sfx', v)} onRelease={() => playSfx('tap')} />
          <SliderRow label="배경음" value={settings.bgm} onChange={(v) => slide('bgm', v)} />
        </div>
        <div className="settings-actions">
          <button type="button" className="v-btn v-btn--main" onClick={onClose}>
            계속하기
          </button>
        </div>
      </div>
    </div>
  )
}

// 이름 + 크기 슬라이더 한 줄. value: 0~1
function SliderRow({ label, value, onChange, onRelease }) {
  const pct = Math.round(value * 100)
  return (
    <div className="set-row">
      <span className="set-row__label">{label}</span>
      <input
        type="range"
        className="set-slider"
        aria-label={`${label} 크기`}
        min="0"
        max="100"
        value={pct}
        style={{ '--fill': `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerUp={onRelease}
        onKeyUp={onRelease}
      />
    </div>
  )
}

// 시작 화면 위쪽 막대 오른쪽 [나가기]: 마을(눈꽃마을) 안에서 열었을 때만 보인다. 누르면 게임 창을 닫고 마을로
// 문 밖으로 나가는 화살표 그림 (o = 칠하는 칸): 왼쪽은 문틀, 오른쪽은 밖을 가리키는 화살표
// 화살촉은 꽉 찬 세모 (예전 세로 점 3개는 '+'를 늘린 것처럼 보였다. 윷놀이와 같은 그림으로 통일, 수정 요청 2026-12-21)
const EXIT = 'oooo..... o.....o.. o.....oo. o.ooooooo o.....oo. o.....o.. oooo.....'.split(' ')
export function VillageButton() {
  if (!isInVillage()) return null
  return (
    <button
      type="button"
      className="corner-btn village-btn"
      aria-label="나가기"
      onClick={() => {
        playSfx('tap')
        exitToVillage()
      }}
    >
      <svg viewBox="0 0 9 7" width="18" height="14" aria-hidden="true" shapeRendering="crispEdges">
        {EXIT.flatMap((row, y) =>
          [...row].map((ch, x) => (ch === 'o' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)),
        )}
      </svg>
      나가기
    </button>
  )
}

// 게임 화면 오른쪽 위 [X]: 게임에서 나가 로비(시작 화면)로. 실수로 누를 수 있으니 누르면 확인 창으로 한 번 묻는다
// onLeave: 확인 창에서 [나가기]를 눌렀을 때 부른다
// 픽셀 X 모양 (o = 칠하는 칸)
const CROSS = 'oo.....oo ooo...ooo .ooo.ooo. ..ooooo.. .ooo.ooo. ooo...ooo oo.....oo'.split(' ')
export function BackButton({ onLeave }) {
  const [asking, setAsking] = useState(false) // 확인 창이 열려 있는지
  return (
    <>
    <button
      type="button"
      className="corner-btn back-btn"
      aria-label="나가기"
      title="나가기"
      onPointerDown={(e) => e.stopPropagation()} // 게임 화면에서 눌러도 얼음판 탭으로 치지 않게
      onClick={() => {
        playSfx('tap')
        setAsking(true)
      }}
    >
      <svg viewBox="0 0 9 7" width="20" height="16" aria-hidden="true" shapeRendering="crispEdges">
        {CROSS.flatMap((row, y) =>
          [...row].map((ch, x) => (ch === 'o' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)),
        )}
      </svg>
    </button>
    {asking && <LeaveConfirm onLeave={onLeave} onStay={() => setAsking(false)} />}
    </>
  )
}

// 나가기 확인 창: 설정 창과 같은 크림색 카드 (수정 요청 2026-12-21: 아이폰 기본 알림 창 대신)
function LeaveConfirm({ onLeave, onStay }) {
  return (
    <div
      className="settings-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="게임에서 나가기"
      onPointerDown={(e) => e.stopPropagation()} // 창을 눌러도 뒤의 게임이 탭으로 받지 않게
    >
      <div className="settings-card">
        <h2 className="settings-title">게임에서 나갈까요?</h2>
        <p className="leave-text">나가면 패배로 처리돼요</p>
        <div className="settings-actions leave-actions">
          <button type="button" className="v-btn" onClick={() => { playSfx('tap'); onLeave() }}>
            나가기
          </button>
          <button type="button" className="v-btn v-btn--main" onClick={() => { playSfx('tap'); onStay() }}>
            계속하기
          </button>
        </div>
      </div>
    </div>
  )
}
