import koreanFontUrl from '../../assets/fonts/NanumGothic-Regular.ttf?url'
import {
  CHURCH_LOGO_PATH,
  SPARKS_LOGO_PATH,
  TNT_LOGO_PATH,
} from './achievementCardHeader'
import { SPARKS_TEMPLATE_PATH } from './sparksAchievementCardLayout'
import { TNT_TEMPLATE_PATH } from './tntAchievementCardLayout'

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

export async function loadSparksCardAssets() {
  const [template, fontBytes, sparksLogoBytes, churchLogoBytes] = await Promise.all([
    fetchAssetBytes(getAssetUrl(SPARKS_TEMPLATE_PATH), 'Sparks 양식'),
    fetchAssetBytes(koreanFontUrl, '한글 폰트'),
    fetchAssetBytes(getAssetUrl(SPARKS_LOGO_PATH), '스팍스 로고'),
    fetchAssetBytes(getAssetUrl(CHURCH_LOGO_PATH), '등촌교회 로고'),
  ])
  return { template, fontBytes, sparksLogoBytes, churchLogoBytes }
}

export async function loadTntCardAssets() {
  const [template, fontBytes, tntLogoBytes, churchLogoBytes] = await Promise.all([
    fetchAssetBytes(getAssetUrl(TNT_TEMPLATE_PATH), 'T&T 양식'),
    fetchAssetBytes(koreanFontUrl, '한글 폰트'),
    fetchAssetBytes(getAssetUrl(TNT_LOGO_PATH), '티앤티 로고'),
    fetchAssetBytes(getAssetUrl(CHURCH_LOGO_PATH), '등촌교회 로고'),
  ])
  return { template, fontBytes, tntLogoBytes, churchLogoBytes }
}
