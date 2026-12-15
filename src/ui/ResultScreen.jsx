// 결과 화면: 누가 이겼는지, 라운드별 결과, "다시 하기" / "처음으로"
// onAgain이 없으면(온라인 경기) [다시 하기]를 숨긴다
export default function ResultScreen({ match, names, onAgain, onHome }) {
  return (
    <div className="menu">
      {/* 이긴 사람이 없으면(winner가 null) 무승부 */}
      <h1 className="title">{match.winner === null ? '무승부' : `${names[match.winner]} 승리!`}</h1>
      <ol className="rounds card">
        {match.history.map(({ round, winner }) => (
          <li key={round}>
            <span>{round > 3 ? `승부차기${round > 4 ? ` ${round - 3}` : ''}` : `${round} 라운드`}</span>
            <span>{winner === null ? '무승부' : `${names[winner]} 승`}</span>
          </li>
        ))}
      </ol>
      {onAgain && <button className="btn" onClick={onAgain}>다시 하기</button>}
      <button className="btn btn-sub" onClick={onHome}>처음으로</button>
    </div>
  )
}
