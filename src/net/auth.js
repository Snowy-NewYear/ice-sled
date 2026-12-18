// 로그인 읽기 (승률 기록용)
// 썰매 게임은 로그인 화면이 따로 없다. 마을(또는 윷놀이)에서 카카오·구글로 로그인하면
// 같은 사이트 주소(snowy-newyear.github.io)라서 그 로그인을 이 게임도 그대로 읽을 수 있다.
// - 빌드할 때 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY(공개 키)가 둘 다 있어야 켜진다. 없으면 늘 손님.
// - 로그인 표(access token)는 서버 인사(hello)에 함께 보내고, 서버가 진짜인지 확인한 뒤 승패를 기록한다.
//   (기록은 서버만 쓴다. 화면에는 공개 키만 들어간다)

// 로그인 설정이 다 되어 있는지 (테스트하기 쉽게 env를 받는다)
export function isAuthConfigured(env) {
  return Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY)
}

const env = import.meta.env
let client = null // 로그인 도구 (처음 쓸 때 만든다. 게임 첫 화면이 늦게 뜨지 않게 그때 불러온다)

// 지금 쓸 수 있는 로그인 표를 로그인 도구(sb)에 묻는다.
// 표가 만료됐으면 도구가 새로 받아 준다. 로그인이 없거나 묻다가 실패하면 null
export async function freshToken(sb) {
  try {
    const { data } = await sb.auth.getSession()
    return data.session?.access_token ?? null
  } catch {
    return null
  }
}

// 로그인 도구 (로그인 설정이 없거나 불러오지 못하면 null)
async function loginClient() {
  if (!isAuthConfigured(env)) return null
  try {
    if (!client) {
      const { createClient } = await import('@supabase/supabase-js')
      client ??= createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
    }
    return client
  } catch {
    return null // 로그인 도구를 못 불러왔다 (손님으로 한다)
  }
}

// 내 로그인 표 (로그인 설정이 없거나 로그인하지 않았으면 null)
export async function getToken() {
  const sb = await loginClient()
  return sb ? freshToken(sb) : null
}

// 로그인 기능이 켜져 있는지 (꺼져 있으면 시작 화면에 승률 안내를 아예 보여 주지 않는다)
export const loginEnabled = () => isAuthConfigured(env)

// 썰매 승률 표(sv_winrate 'pond')의 줄들 중 내 줄 → { wins, plays }. 내 줄이 없으면(아직 안 해 봄) 0판
export function pickMine(rows) {
  const me = (rows ?? []).find((r) => r.me)
  return me ? { wins: me.wins, plays: me.plays } : { wins: 0, plays: 0 }
}

// 내 썰매 승률 (시작 화면에 보여 준다). 로그인하지 않았으면 null, 읽다가 실패하면 undefined
// 마을 게시판과 같은 창구(sv_winrate)를 쓴다: 전적 표는 직접 못 읽고, 이 함수가 내 줄인지(me)만 알려 준다
// (사용자 피드백 2026-12-18: "얘도 로비화면에 승률 떠야 함")
export async function myRecord() {
  const sb = await loginClient()
  if (!sb || !(await freshToken(sb))) return null
  try {
    const { data, error } = await sb.rpc('sv_winrate', { p_game: 'pond' })
    if (error) return undefined
    return pickMine(data)
  } catch {
    return undefined
  }
}
