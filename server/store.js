// 로그인 확인과 승/패 기록 저장소
// 썰매 서버는 윷놀이와 같은 Supabase를 쓴다. 표 구조는 윷놀이 저장소(Snowy-NewYear/yut-game)의
// supabase/schema.sql, supabase/ranking.sql 에 있다. 썰매 기록은 전적 표(game_results)에 game = 'pond'로 적는다.
// (마을 게시판의 "썰매타기" 탭이 이 기록으로 승률 순위를 보여 준다)
//
// 저장소가 할 일 (세 가지 저장소가 모두 같은 모양이다)
// - enabled: 로그인·기록이 켜져 있는지
// - verifyToken(token) → { userId } | null : 화면이 보낸 로그인 표가 진짜인지 확인 (가짜·만료면 null)
// - addResults(matchId, [{ userId, won }]) : 한 판의 결과 저장
import { createClient } from '@supabase/supabase-js'

// 전적 표에서 썰매 기록을 나타내는 이름 (마을 게시판과 같은 값)
export const GAME = 'pond'

// 빈 저장소: 로그인·기록을 쓰지 않는다 (Supabase 설정이 없을 때)
export function createNullStore() {
  return {
    enabled: false,
    verifyToken: async () => null,
    addResults: async () => {},
  }
}

// 테스트용 저장소: 기록을 메모리에 모아 둔다
// tokens: { 로그인 표: 계정 id } (테스트에서 "진짜" 표를 정해 준다)
export function createMemoryStore({ tokens = {} } = {}) {
  const results = [] // [{ matchId, userId, won }]
  return {
    enabled: true,
    results,
    verifyToken: async (token) => (typeof token === 'string' && tokens[token] ? { userId: tokens[token] } : null),
    addResults: async (matchId, rows) => {
      for (const row of rows) results.push({ matchId, ...row })
    },
  }
}

// 실제 저장소 (Supabase)
// serviceKey(비밀 키)는 서버에서만 쓴다. 이 키로는 보안 규칙(RLS)을 넘어 읽고 쓸 수 있다.
export function createSupabaseStore({ url, serviceKey }) {
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  return {
    enabled: true,
    async verifyToken(token) {
      if (typeof token !== 'string' || token.length === 0) return null
      const { data, error } = await db.auth.getUser(token)
      if (error || !data?.user) {
        // 왜 실패했는지 서버 기록에 남긴다 (표 값은 남기지 않는다)
        console.error('로그인 확인 실패:', error?.status ?? '', error?.message ?? '사용자 없음')
        return null
      }
      return { userId: data.user.id }
    },
    async addResults(matchId, rows) {
      if (rows.length === 0) return
      const { error } = await db
        .from('game_results')
        .insert(rows.map((r) => ({ user_id: r.userId, won: r.won, match_id: matchId, game: GAME })))
      if (error) throw error
    },
  }
}

// 환경 변수로 저장소 고르기: 주소와 비밀 키가 둘 다 있으면 Supabase, 아니면 빈 저장소
export function createStoreFromEnv(env = process.env) {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    return createSupabaseStore({ url: env.SUPABASE_URL, serviceKey: env.SUPABASE_SERVICE_ROLE_KEY })
  }
  return createNullStore()
}
