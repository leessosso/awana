import koreanFontUrl from '../../assets/fonts/NanumGothic-Regular.ttf?url'

function getAssetUrl(path: string) {
  const baseUrl = import.meta.env.BASE_URL || '/'
  return `${baseUrl}${path}`
}

export async function fetchAssetBytes(url: string, label: string) {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`${label} 파일을 불러오지 못했습니다.`)
  }
  return response.arrayBuffer()
}

export async function loadCardTemplateAndFont(templatePath: string, label: string) {
  return Promise.all([
    fetchAssetBytes(getAssetUrl(templatePath), label),
    fetchAssetBytes(koreanFontUrl, '한글 폰트'),
  ])
}
