import {
  fillSparksAchievementCard,
  type FillSparksAchievementCardParams,
} from './fillSparksAchievementCard'
import { loadSparksCardAssets } from './loadCardAssets'
import { achievementCardFilename } from './pdfDrawing'

export type { FillSparksAchievementCardParams }

export async function generateSparksAchievementCardPdf(
  params: FillSparksAchievementCardParams,
) {
  const { template, fontBytes, churchLogoBytes } = await loadSparksCardAssets()
  return fillSparksAchievementCard(template, fontBytes, churchLogoBytes, params)
}

export function createSparksAchievementCardFilename(studentName: string) {
  return achievementCardFilename(studentName, 'Sparks')
}
