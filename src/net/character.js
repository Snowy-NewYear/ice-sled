// 마을 캐릭터 읽기: 마을에서 고른 동물(12지신)이 내 썰매에 탄다
// 마을은 이 브라우저 저장소(localStorage)의 'sv_char' 키에 {"animal":"rabbit", ...} 모양으로 기억한다.
// (예전 마을은 'sv_animal' 키를 썼다)

// 마을의 동물 12가지. 순서는 썰매 게임 그림 묶음(public/art/animals.png)의 줄 순서와 같다
export const ANIMALS = [
  'rabbit', 'dog', 'tiger', 'pig', 'cow', 'horse',
  'sheep', 'monkey', 'chicken', 'mouse', 'dragon', 'snake',
]

// 저장값을 읽는다. JSON이면 풀고, 아니면 글자 그대로
function read(storage, key) {
  try {
    const raw = storage?.getItem(key)
    if (raw == null) return null
    try {
      return JSON.parse(raw)
    } catch {
      return raw
    }
  } catch {
    return null // 저장소를 못 쓰는 브라우저
  }
}

// 내 동물. 없거나 모르는 값이면 토끼
export function myAnimal(storage = globalThis.localStorage) {
  const char = read(storage, 'sv_char')
  const candidates = [char && typeof char === 'object' ? char.animal : null, read(storage, 'sv_animal')]
  return candidates.find((a) => ANIMALS.includes(a)) ?? 'rabbit'
}

// 상대(친구·컴퓨터) 동물: 나와 다른 동물 (목록에서 내 다음 동물)
export function rivalAnimal(mine) {
  const i = ANIMALS.indexOf(mine)
  return ANIMALS[(i + 1) % ANIMALS.length]
}
