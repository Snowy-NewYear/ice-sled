// 맵에서 입은 옷 정보. 서버와 화면이 같이 쓴다
// 맵은 { 칸: 옷 이름 }(예: {"head":"head_gat"})을 JSON 글자로 저장한다.
// 게임끼리는 그림이 아니라 이 옷 이름만 주고받고, 그림은 각자의 맵이 그린다 (이상한 그림을 보낼 수 없게)

const MAX_LENGTH = 2000 // 받은 글자가 이보다 길면 보지도 않는다
const MAX_ITEMS = 16 // 한 번에 입을 수 있는 칸보다 넉넉하게

// 옷 정보를 검사해 늘 같은 모양의 글자로 만든다 (칸 이름 순서, 빈칸 없음). 입은 게 없거나 모양이 이상하면 빈 글자
export function cleanWear(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_LENGTH) return ''
  let wear
  try {
    wear = JSON.parse(raw)
  } catch {
    return ''
  }
  if (!wear || typeof wear !== 'object' || Array.isArray(wear)) return ''
  const items = Object.entries(wear)
    .filter(([slot, id]) => /^[a-z]{1,12}$/.test(slot) && typeof id === 'string' && /^[a-z0-9_]{1,40}$/.test(id))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .slice(0, MAX_ITEMS)
  return items.length ? JSON.stringify(Object.fromEntries(items)) : ''
}
