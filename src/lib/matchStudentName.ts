const CHOSEONG = [
  'ㄱ',
  'ㄲ',
  'ㄴ',
  'ㄷ',
  'ㄸ',
  'ㄹ',
  'ㅁ',
  'ㅂ',
  'ㅃ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅉ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
] as const

const CHOSEONG_QUERY = /^[ㄱ-ㅎ]+$/

function toChoseong(text: string) {
  let result = ''
  for (const char of text) {
    const code = char.charCodeAt(0)
    if (code >= 0xac00 && code <= 0xd7a3) {
      result += CHOSEONG[Math.floor((code - 0xac00) / 588)]
    }
  }
  return result
}

export function matchesStudentName(name: string, query: string) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true

  if (name.toLowerCase().includes(needle)) return true

  if (!CHOSEONG_QUERY.test(needle)) return false
  return toChoseong(name).includes(needle)
}
