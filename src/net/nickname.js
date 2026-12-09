// 내 이름 읽기: 마을에서 정한 닉네임을 그대로 쓴다
// 마을은 'nick', 윷놀이는 'yut.name' 키로 이 브라우저 저장소(localStorage)에 이름을 기억한다.
// 같은 사이트 주소라서 썰매 게임도 그 값을 읽을 수 있다.
export function myName(storage = globalThis.localStorage) {
  for (const key of ['nick', 'yut.name']) {
    try {
      const name = storage?.getItem(key)?.trim()
      if (name) return name
    } catch {
      // 저장소를 못 쓰는 브라우저(비공개 모드 등)는 그냥 넘어간다
    }
  }
  return '나'
}
