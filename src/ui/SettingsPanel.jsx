// 오른쪽 위 톱니바퀴 버튼과 설정 창 (연날리기 게임과 같은 모양·크기)
// 설정 창: 효과음 · 배경음 켜기/끄기 → 계속하기 · (마을 안이면) 마을로 돌아가기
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
  function toggle(key) {
    const next = { ...settings, [key]: !settings[key] }
    setLocal(next)
    setSettings(next) // 저장하고 바로 적용 (배경음은 바로 멈추거나 다시 나온다)
    playSfx('tap')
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
          <SwitchRow label="효과음" on={settings.sfx} onToggle={() => toggle('sfx')} />
          <SwitchRow label="배경음" on={settings.bgm} onToggle={() => toggle('bgm')} />
        </div>
        <div className="settings-actions">
          <button type="button" className="v-btn v-btn--main" onClick={onClose}>
            계속하기
          </button>
          {isInVillage() && (
            <button type="button" className="v-btn" onClick={() => exitToVillage()}>
              마을로 돌아가기
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function SwitchRow({ label, on, onToggle }) {
  return (
    <div className="set-row">
      <span className="set-row__label">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`${label} ${on ? '켜짐' : '꺼짐'}`}
        className={`set-switch${on ? ' is-on' : ''}`}
        onClick={onToggle}
      >
        <span className="set-switch__text">{on ? 'ON' : 'OFF'}</span>
        <i className="set-switch__knob" />
      </button>
    </div>
  )
}
