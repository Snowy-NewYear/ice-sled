// 서버 주소와 내 접속 번호
// 접속할 서버 주소: 빌드할 때 VITE_SERVER_URL로 정한다. 없으면 내 컴퓨터의 서버(3002번).
export const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3002'

// 이 탭의 접속 번호(playerId). 탭마다 다른 sessionStorage에 저장해서,
// 한 컴퓨터의 두 탭으로 시험할 때 둘이 다른 사람으로 보이게 한다.
// 저장소를 못 쓰는 브라우저는 매번 새 값을 만든다.
export function myPlayerId(storage = globalThis.sessionStorage) {
  const KEY = 'sled.playerId'
  try {
    const saved = storage?.getItem(KEY)
    if (saved) return saved
  } catch {
    // 저장소를 못 쓰면 그냥 새로 만든다
  }
  const id = newId()
  try {
    storage?.setItem(KEY, id)
  } catch {
    // 저장 못 해도 이번에는 이 값을 쓴다
  }
  return id
}

// 새 접속 번호를 만든다. crypto.randomUUID는 https 주소에서만 되고 오래된 아이폰에는 없어서,
// 없으면 (집 와이파이에서 http 주소로 폰을 연결해 시험할 때 등) 무작위 숫자로 만든다
function newId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  const part = () => Math.random().toString(36).slice(2, 10)
  return `${Date.now().toString(36)}-${part()}-${part()}`
}

// 서버 깨우기: 무료 서버는 한동안 안 쓰면 잠든다. 게임을 열자마자 한 번 불러서 미리 깨워 둔다
// (대답은 읽지 않는다. 실패해도 괜찮다)
export function wakeServer(fetcher = globalThis.fetch) {
  try {
    fetcher?.(SERVER_URL, { mode: 'no-cors' })?.catch?.(() => {})
  } catch {
    // 깨우기는 실패해도 괜찮다
  }
}
