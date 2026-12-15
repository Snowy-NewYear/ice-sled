// 소리 설정 (효과음, 배경음): 이 기기에 저장해 두고 다음에 열어도 그대로 쓴다
const KEY = 'sled.settings'
export const DEFAULT_SETTINGS = { sfx: true, bgm: true }

export function loadSettings(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY) ?? 'null')
    return {
      sfx: saved?.sfx !== false, // 저장된 값이 없거나 이상하면 켜 둔다
      bgm: saved?.bgm !== false,
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify({ sfx: !!settings.sfx, bgm: !!settings.bgm }))
  } catch {
    // 저장할 수 없는 브라우저(사생활 보호 모드 등)면 이번 접속 동안만 쓴다
  }
}
