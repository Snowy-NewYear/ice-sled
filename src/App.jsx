// 게임 전체 화면 흐름: 시작 → 게임 → 결과 → (다시 하기 → 게임 | 처음으로 → 시작)
import { useState } from 'react'
import StartScreen from './ui/StartScreen.jsx'
import GameScreen from './ui/GameScreen.jsx'
import ResultScreen from './ui/ResultScreen.jsx'
import { myName } from './net/nickname.js'
import { myAnimal, rivalAnimal } from './net/character.js'

export default function App() {
  // screen: 'start' | 'game' | 'result'
  const [screen, setScreen] = useState('start')
  const [mode, setMode] = useState('friend') // 'friend' 친구와 | 'computer' 컴퓨터와
  const [result, setResult] = useState(null) // 끝난 경기 상태
  const [gameKey, setGameKey] = useState(0) // 바꾸면 게임을 처음부터 새로 시작한다

  const names = [myName(), mode === 'computer' ? '컴퓨터' : '친구']
  // 썰매에 탈 동물: 나는 마을에서 고른 동물, 상대는 다른 동물
  const mine = myAnimal()
  const animals = [mine, rivalAnimal(mine)]

  function start(m) {
    setMode(m)
    setGameKey((k) => k + 1)
    setScreen('game')
  }

  return (
    <main className="app">
      {screen === 'start' && <StartScreen animal={mine} onStart={start} />}
      {screen === 'game' && (
        <GameScreen
          key={gameKey}
          mode={mode}
          names={names}
          animals={animals}
          onEnd={(m) => {
            setResult(m)
            setScreen('result')
          }}
        />
      )}
      {screen === 'result' && (
        <ResultScreen match={result} names={names} onAgain={() => start(mode)} onHome={() => setScreen('start')} />
      )}
    </main>
  )
}
