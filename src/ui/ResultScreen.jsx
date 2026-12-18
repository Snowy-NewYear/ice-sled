// 결과 화면: 시작 화면과 같은 연못 배경 위에 크림색 카드
//   카드: 승리! / 아쉬운 패배 / 무승부 띠 → 내 동물이 탄 썰매 → 승수 (나 2 : 1 상대) → 라운드별 결과
//   아래: "다시 하기" / "처음으로" (onAgain이 없으면(친구와 한 온라인 경기) [다시 하기]를 숨긴다)
// match, names는 늘 "나 = 0" 쪽으로 맞춰서 받는다 (names[0] = 나)
// (사용자 피드백 2026-12-18: "승리 화면이 너무 못생김")
import { BG_STYLE, SledPicture } from './StartScreen.jsx'
import { COLORS } from './drawSheet.js'
import { playSfx } from './sound.js'

// 라운드 이름: 1~3 라운드, 그 뒤는 승부차기
const roundName = (round) => (round > 3 ? `승부차기${round > 4 ? ` ${round - 3}` : ''}` : `${round} 라운드`)

export default function ResultScreen({ match, names, animal, onAgain, onHome }) {
  const kind = match.winner === null ? 'draw' : match.winner === 0 ? 'win' : 'lose'
  const title = { win: '승리!', lose: '아쉬운 패배', draw: '무승부' }[kind]
  // 이긴 라운드 수 (승부차기 포함)
  const wins = [0, 1].map((p) => match.history.filter((h) => h.winner === p).length)
  return (
    <div className="menu start result" style={BG_STYLE}>
      <div className="card result-card">
        <div className={`result-title ${kind}`}>
          {kind === 'win' && <span className="result-sparkle" aria-hidden="true">✦</span>}
          {title}
          {kind === 'win' && <span className="result-sparkle" aria-hidden="true">✦</span>}
        </div>
        <SledPicture animal={animal} />
        <div className="result-score">
          <span className="result-name">
            <i style={{ background: COLORS[0].body, borderColor: COLORS[0].dark }} />
            {names[0]}
          </span>
          <b>
            {wins[0]} : {wins[1]}
          </b>
          <span className="result-name">
            {names[1]}
            <i style={{ background: COLORS[1].body, borderColor: COLORS[1].dark }} />
          </span>
        </div>
        <ol className="rounds">
          {match.history.map(({ round, winner }) => (
            <li key={round}>
              <span>{roundName(round)}</span>
              <span className="round-who">
                {winner !== null && <i style={{ background: COLORS[winner].body, borderColor: COLORS[winner].dark }} />}
                {winner === null ? '무승부' : `${names[winner]} 승`}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {onAgain && (
        <button className="btn btn-start" onClick={() => { playSfx('tap'); onAgain() }}>
          다시 하기
        </button>
      )}
      <button className="btn btn-start" onClick={() => { playSfx('tap'); onHome() }}>
        처음으로
      </button>
    </div>
  )
}
