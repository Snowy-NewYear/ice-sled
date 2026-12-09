// 게임 전체 화면을 고르는 곳 (지금은 바로 "친구와 하기" 게임을 연다)
import GameScreen from './ui/GameScreen.jsx'
import { myName } from './net/nickname.js'

export default function App() {
  return (
    <main className="app">
      <GameScreen mode="friend" names={[myName(), '친구']} />
    </main>
  )
}
