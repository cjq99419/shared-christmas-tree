const wishes=[
  '今晚月色真美。',
  '雪刚落。你那边呢？',
  '想同你走一段没有路灯的路。',
  '那晚的月亮，照片里没有。',
  '橘子很甜。给你留了一个。',
  '明年看雪，还站在你旁边。',
  '走慢一点。那首歌还没唱完。',
  '你笑的那张，我没舍得删。',
  '散场以后，再走一站吧。',
  '树上的灯，一盏一盏点给你。',
  '本来想写封长信。还是想见你。',
  '雪落在袖口，你先看见了。'
]
export function randomWish(previous){
  const choices=wishes.filter(wish=>wish!==previous)
  return choices[Math.floor(Math.random()*choices.length)]
}
