// 결과 화면: 시작 화면과 같은 연못 배경 위에 크림색 카드
//   카드: 승리! / 아쉬운 패배 / 무승부 리본 → 내 동물 앞모습(이기면 왕관) → 승수 (나 2 : 1 상대, 동물 얼굴) → 라운드별 결과
//   animals: [내 동물, 상대 동물] (없으면 animal과 그 다음 동물)
//   아래: "다시 하기" / "처음으로" (onAgain이 없으면(친구와 한 온라인 경기) [다시 하기]를 숨긴다)
// match, names는 늘 "나 = 0" 쪽으로 맞춰서 받는다 (names[0] = 나)
// (사용자 피드백 2026-12-18: "승리 화면이 너무 못생김")
import { BG_STYLE } from './StartScreen.jsx'
import { ANIMALS, rivalAnimal } from '../net/character.js'
import { lookTop, realAnimal } from '../net/look.js'
import { AnimalFace, Crown, HEAD_TOP, Sparkle, SweatDrop, roundName } from './Badges.jsx'
import { playSfx } from './sound.js'

// 큰 동물 그림 크기: 32칸 그림을 3배로
const HERO = 96

export default function ResultScreen({ match, names, animal, animals = [animal, rivalAnimal(realAnimal(animal))], onAgain, onHome }) {
  const kind = match.winner === null ? 'draw' : match.winner === 0 ? 'win' : 'lose'
  const title = { win: '승리!', lose: '아쉬운 패배', draw: '무승부' }[kind]
  // 이긴 라운드 수 (승부차기 포함)
  const wins = [0, 1].map((p) => match.history.filter((h) => h.winner === p).length)
  // 왕관은 머리 꼭대기에 조금 겹치게 얹는다
  // (모자를 썼으면 모자 꼭대기에. 모자가 솟은 만큼 리본과 떨어지게 내린다)
  const bare = HEAD_TOP[Math.max(0, ANIMALS.indexOf(realAnimal(animals[0])))]
  const top = lookTop(animals[0]) ?? bare
  const head = top * (HERO / 32)
  const room = Math.max(0, Math.min(bare, 1) - top) * (HERO / 32)
  return (
    <div className="menu start result" style={BG_STYLE}>
      <div className="card result-card">
        {/* 카드 위에 걸친 픽셀 리본: 승리 금색, 패배 회색, 무승부 황토 */}
        <div className={`ribbon ${kind}`}>
          <i className="ribbon-tail left" />
          <span className="ribbon-main">{title}</span>
          <i className="ribbon-tail right" />
        </div>
        {/* 내 동물 앞모습: 이기면 왕관 + 반짝이, 지면 땀방울 */}
        <div className={`result-hero ${kind}`} style={room ? { marginTop: 34 + room } : undefined}>
          <AnimalFace animal={animals[0]} size={HERO} />
          {kind === 'win' && (
            <>
              <span className="result-crown" style={{ top: head - 22 }}>
                <Crown />
              </span>
              <Sparkle className="s1" />
              <Sparkle className="s2" />
              <Sparkle className="s3" />
              <Sparkle className="s4" />
            </>
          )}
          {kind === 'lose' && (
            <span className="result-sweat" style={{ top: Math.max(head, bare * (HERO / 32)) + 6 }}>
              <SweatDrop />
            </span>
          )}
        </div>
        <div className="result-score">
          <span className="result-name">
            <AnimalFace animal={animals[0]} size={32} />
            {names[0]}
          </span>
          <b>
            {wins[0]} : {wins[1]}
          </b>
          <span className="result-name">
            {names[1]}
            <AnimalFace animal={animals[1]} size={32} />
          </span>
        </div>
        <ol className="rounds">
          {match.history.map(({ round, winner }) => (
            <li key={round}>
              <span>{roundName(round)}</span>
              <span className="round-who">
                {winner !== null && <AnimalFace animal={animals[winner]} size={24} />}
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
