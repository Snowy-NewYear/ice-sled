// 한 판이 끝났을 때 누가 승이고 누가 패인지 정한다 (소켓·데이터베이스는 모른다)
// 윷놀이 서버(server/results.js)와 같은 규칙이다.
//
// seats: 자리 목록 (순서 = 자리 번호). 자리마다
//   { kind: 'human' | 'bot', userId: 로그인한 계정 id 또는 null(손님/컴퓨터), status: 'playing' | 'away' | 'left' | 'bot' }
// winner: 이긴 자리 번호, 이긴 사람 없이 끝났으면 null
//
// 규칙
// - 사람이 1명이라도 있는 판은 센다 (사람 1명 + 컴퓨터 판도 센다)
// - 이긴 자리의 사람은 승, 다른 사람은 패 (컴퓨터가 이기면 사람은 패)
// - "나가기"로 나간 사람(status 'left')은 그 자리를 컴퓨터가 마저 던져 이겨도 패
// - 이긴 사람 없이 끝났으면(모두 나가거나 끊겨서 끝남) "나가기"로 나간 사람만 패로 센다.
//   컴퓨터랑 하다가 지는 판을 나가기로 지울 수 없게 하려는 것. 끊긴 사람(away)은 기록하지 않는다
// - 잠깐 끊겼던 사람(away)은 이긴 사람이 있으면 원래대로 센다
// - 로그인하지 않은 손님(userId 없음)은 기록하지 않는다
// 돌려주는 값: [{ userId, won }]
export function matchResults({ seats, winner }) {
  const noWinner = winner === null || winner === undefined
  const results = []
  seats.forEach((seat, index) => {
    if (seat.kind !== 'human' || !seat.userId) return
    if (noWinner && seat.status !== 'left') return // 이긴 사람 없는 판: 나간 사람만 센다
    results.push({ userId: seat.userId, won: index === winner && seat.status !== 'left' })
  })
  return results
}
