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
  const id = crypto.randomUUID()
  try {
    storage?.setItem(KEY, id)
  } catch {
    // 저장 못 해도 이번에는 이 값을 쓴다
  }
  return id
}
