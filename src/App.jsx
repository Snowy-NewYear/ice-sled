// 게임 전체 화면 흐름
//   친구와 하기: 시작 → 온라인(서버에서 친구와 1대1) → (처음으로) → 시작
//   컴퓨터와 하기: 시작 → 게임 → 결과 → (다시 하기 → 게임 | 처음으로 → 시작)
import { useEffect, useState } from 'react'
import { unlock } from './ui/sound.js'
import StartScreen from './ui/StartScreen.jsx'
import GameScreen from './ui/GameScreen.jsx'
import ResultScreen from './ui/ResultScreen.jsx'
import OnlineScreen from './ui/OnlineScreen.jsx'
import { myName } from './net/nickname.js'
import { myAnimal, rivalAnimal } from './net/character.js'

export default function App() {
  // screen: 'start' | 'online' | 'computer' | 'result'
  const [screen, setScreen] = useState('start')
  const [result, setResult] = useState(null) // 끝난 경기 상태 (컴퓨터와 하기)
  const [gameKey, setGameKey] = useState(0) // 바꾸면 게임을 처음부터 새로 시작한다

  // 화면을 처음 누르면 소리를 켠다 (브라우저는 사람이 누른 뒤에야 소리를 내 준다). 배경음도 이때 나온다
  useEffect(() => {
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  const names = [myName(), '컴퓨터']
  // 썰매에 탈 동물: 나는 마을에서 고른 동물, 컴퓨터는 다른 동물
  const mine = myAnimal()
  const animals = [mine, rivalAnimal(mine)]

  // 컴퓨터와 하기를 처음부터 시작한다
  function startComputer() {
    setGameKey((k) => k + 1)
    setScreen('computer')
  }

  // 시작 화면의 버튼: 'friend' 친구와 하기(온라인) | 'computer' 컴퓨터와 하기
  function start(m) {
    if (m === 'friend') setScreen('online')
    else startComputer()
  }

  return (
    <main className="app">
      {screen === 'start' && <StartScreen animal={mine} onStart={start} />}
      {screen === 'online' && <OnlineScreen onHome={() => setScreen('start')} />}
      {screen === 'computer' && (
        <GameScreen
          key={gameKey}
          mode="computer"
          names={names}
          animals={animals}
          onEnd={(m) => {
            setResult(m)
            setScreen('result')
          }}
        />
      )}
      {screen === 'result' && (
        <ResultScreen match={result} names={names} onAgain={startComputer} onHome={() => setScreen('start')} />
      )}
    </main>
  )
}
