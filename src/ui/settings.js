// 소리 설정: 효과음 크기(sfx, 0~1. 0이면 꺼짐), 배경음 켜기(bgm): 이 기기에 저장해 두고 다음에 열어도 그대로 쓴다
// (사용자 피드백 2026-12-18: "효과음 슬라이더로 조절 가능하게 변경". 예전에는 효과음도 켜기/끄기였다)
const KEY = 'sled.settings'
export const DEFAULT_SETTINGS = { sfx: 1, bgm: true }

// 저장된 효과음 값 → 0~1 크기 (예전 켜기/끄기로 저장한 값은 켜짐 1, 꺼짐 0)
function sfxLevel(v) {
  if (v === false) return 0
  if (typeof v === 'number' && v >= 0 && v <= 1) return v
  return 1 // 저장된 값이 없거나 이상하면 켜 둔다
}

export function loadSettings(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY) ?? 'null')
    return {
      sfx: sfxLevel(saved?.sfx),
      bgm: saved?.bgm !== false, // 저장된 값이 없거나 이상하면 켜 둔다
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify({ sfx: sfxLevel(settings.sfx), bgm: !!settings.bgm }))
  } catch {
    // 저장할 수 없는 브라우저(사생활 보호 모드 등)면 이번 접속 동안만 쓴다
  }
}
