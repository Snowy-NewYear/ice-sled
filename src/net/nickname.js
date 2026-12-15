// 내 이름 읽기: 마을에서 정한 닉네임을 그대로 쓴다
// 마을은 'nick', 윷놀이는 'yut.name' 키로 이 브라우저 저장소(localStorage)에 이름을 기억한다.
// 같은 사이트 주소라서 썰매 게임도 그 값을 읽을 수 있다.

// 마을에서 정한 닉네임. 없으면 null (온라인에서 서버에 보낼 때 쓴다)
export function villageName(storage = globalThis.localStorage) {
  for (const key of ['nick', 'yut.name']) {
    try {
      const name = storage?.getItem(key)?.trim()
      if (name) return name
    } catch {
      // 저장소를 못 쓰는 브라우저(비공개 모드 등)는 그냥 넘어간다
    }
  }
  return null
}

// 화면에 보일 내 이름: 닉네임이 없으면 '나'
export function myName(storage = globalThis.localStorage) {
  return villageName(storage) ?? '나'
}

// 이름 뒤에 붙일 '이/가': 마지막 글자에 받침이 있으면 '이', 없으면 '가'
// (한글이 아닌 글자로 끝나면 '가')
export function iGa(name) {
  const code = name.charCodeAt(name.length - 1) - 0xac00
  if (code >= 0 && code < 11172 && code % 28 !== 0) return '이'
  return '가'
}
