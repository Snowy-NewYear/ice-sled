// 시작 화면: 제목, "친구와 하기" / "컴퓨터와 하기", (마을 안이면) "마을로 돌아가기"
import { isInVillage, exitToVillage } from '../net/village.js'

export default function StartScreen({ onStart }) {
  return (
    <div className="menu">
      <h1 className="plaque">얼음 썰매</h1>
      <p className="menu-text">썰매를 박차서<br />과녁 한가운데에 세워라!</p>
      <button className="btn" onClick={() => onStart('friend')}>친구와 하기</button>
      <button className="btn" onClick={() => onStart('computer')}>컴퓨터와 하기</button>
      {isInVillage() && (
        <button className="btn btn-sub" onClick={() => exitToVillage()}>마을로 돌아가기</button>
      )}
    </div>
  )
}
