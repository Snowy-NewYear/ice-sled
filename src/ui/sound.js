// 소리: 효과음(코드로 만든 짧은 소리)과 배경음(눈꽃마을의 썰매 곡 public/music/game_ssulmae.mp3)
// 브라우저는 사람이 화면을 한 번 누른 뒤에야 소리를 내 준다. 그래서 첫 터치 때 unlock()을 부른다.
import { loadSettings, saveSettings } from './settings.js'
import { askVillageMusic } from '../net/village.js'

const BGM_VOLUME = 0.3 // 배경음 슬라이더를 끝까지 올렸을 때의 크기
const SFX_VOLUME = 0.5

let settings = loadSettings()
let ctx = null // 효과음을 만드는 오디오 장치 (처음 쓸 때 만든다)
let bgmEl = null
let unlocked = false // 사람이 화면을 한 번 눌렀는지
let villageMusicOn = true // 마을 설정에서 배경음을 켜 두었는지 (마을 밖이면 늘 켜짐)
let hidden = false // 다른 탭·앱으로 가서 화면이 안 보이는지

export function getSettings() {
  return settings
}

export function setSettings(next) {
  settings = { ...next }
  saveSettings(settings)
  syncBgm()
}

// 첫 터치 때 한 번: 소리를 낼 수 있게 열고, 배경음을 튼다
export function unlock() {
  if (unlocked) return
  unlocked = true
  // 마을 안이면 "썰매 음악을 틀 테니 마을 음악은 쉬어 줘"라고 알리고, 마을 배경음 설정을 받는다
  askVillageMusic((on) => {
    villageMusicOn = on
    syncBgm()
  })
  audioContext()?.resume?.()
  syncBgm()
}

// 다른 탭으로 가면 배경음을 멈추고, 돌아오면 다시 튼다
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    hidden = document.visibilityState === 'hidden'
    syncBgm()
  })
}

function syncBgm() {
  const play = unlocked && settings.bgm > 0 && villageMusicOn && !hidden
  if (!play) {
    bgmEl?.pause()
    return
  }
  if (!bgmEl) {
    bgmEl = new Audio('music/game_ssulmae.mp3') // 페이지 주소 기준
    bgmEl.loop = true
  }
  bgmEl.volume = BGM_VOLUME * settings.bgm // 슬라이더를 움직이면 바로 크기가 바뀐다
  bgmEl.play().catch(() => {})
}

function audioContext() {
  if (!ctx) {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
    if (!AC) return null
    ctx = new AC()
  }
  return ctx
}

// 소리 한 조각: 주파수가 from → to로 바뀌는 짧은 음
function tone({ type = 'sine', from, to = from, at = 0, dur, vol = 1 }) {
  const ac = audioContext()
  const t0 = ac.currentTime + at
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t0)
  osc.frequency.exponentialRampToValueAtTime(to, t0 + dur)
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(SFX_VOLUME * settings.sfx * vol, t0 + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(gain).connect(ac.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

// 부드럽게 미끄러지는 음 (슝~): 천천히 커졌다가 길게 작아진다. 끝으로 갈수록 음이 천천히 내려간다
function glide({ from, to, dur, vol = 1 }) {
  const ac = audioContext()
  const t0 = ac.currentTime
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(from, t0)
  osc.frequency.setTargetAtTime(to, t0, dur / 3) // 처음엔 빨리, 나중엔 천천히 내려간다
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(SFX_VOLUME * settings.sfx * vol, t0 + 0.08)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(gain).connect(ac.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

// 쉬익 소리 (얼음 위를 미끄러지는 바람 소리): 잡음을 거르개로 다듬는다
function swish({ dur, from, to, vol = 1 }) {
  const ac = audioContext()
  const t0 = ac.currentTime
  const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = ac.createBufferSource()
  src.buffer = buf
  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.2
  filter.frequency.setValueAtTime(from, t0)
  filter.frequency.exponentialRampToValueAtTime(to, t0 + dur)
  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(SFX_VOLUME * settings.sfx * vol, t0 + 0.15)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(filter).connect(gain).connect(ac.destination)
  src.start(t0)
}

// 효과음 목록
const SOUNDS = {
  // 썰매 출발: 슝~~ (높은 음에서 낮은 음으로 길게 미끄러지는 소리 + 아주 작은 바람 소리)
  launch: () => {
    glide({ from: 1100, to: 260, dur: 0.9, vol: 0.55 })
    swish({ dur: 0.9, from: 900, to: 300, vol: 0.12 })
  },
  // 썰매끼리 부딪힘: 나무 썰매가 딱!
  hit: () => {
    tone({ type: 'square', from: 520, to: 180, dur: 0.09, vol: 0.5 })
    tone({ type: 'triangle', from: 260, to: 120, dur: 0.12, vol: 0.7 })
  },
  // 옆 벽에 튕김: 통
  wall: () => tone({ type: 'triangle', from: 300, to: 140, dur: 0.1, vol: 0.45 }),
  // 라운드 끝: 띠링~ (올라가는 세 음)
  round: () => {
    tone({ type: 'triangle', from: 660, dur: 0.16, vol: 0.5 })
    tone({ type: 'triangle', from: 880, at: 0.12, dur: 0.16, vol: 0.5 })
    tone({ type: 'triangle', from: 1320, at: 0.24, dur: 0.3, vol: 0.5 })
  },
  // 버튼·탭: 톡
  tap: () => tone({ type: 'sine', from: 900, to: 700, dur: 0.05, vol: 0.35 }),
}

// 효과음 내기 (설정에서 크기를 0으로 했거나 아직 화면을 누르지 않았으면 조용히 넘어간다)
export function playSfx(name) {
  if (!(settings.sfx > 0) || !unlocked) return
  try {
    if (!audioContext()) return
    SOUNDS[name]?.()
  } catch {
    // 소리가 안 나도 게임은 계속한다
  }
}
