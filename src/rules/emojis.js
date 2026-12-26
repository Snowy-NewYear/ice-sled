// 온라인 게임 중에 보낼 수 있는 이모지 목록 (서버와 화면이 같이 쓴다. 윷놀이와 같은 이모지)
// id는 그림 파일 이름과 같다: public/emoji/<id>.png. 순서는 고르는 창에 놓이는 순서
export const EMOJIS = [
  { id: 'party', label: '파티' },
  { id: 'heart', label: '하트' },
  { id: 'thumbs-up', label: '최고' },
  { id: 'pleading', label: '글썽글썽' },
  { id: 'please', label: '제발' },
  { id: 'angry', label: '화남' },
]

// 말풍선이 떠 있는 시간, 한 번 보낸 뒤 다시 보낼 수 있을 때까지의 시간 (밀리초)
export const EMOJI_SHOW_MS = 3000
export const EMOJI_COOLDOWN_MS = 2000

// 목록에 있는 이모지인지
export const isEmoji = (id) => EMOJIS.some((e) => e.id === id)
