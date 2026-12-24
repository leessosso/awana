import {
  fillTntAchievementCard,
  type FillTntAchievementCardParams,
} from './fillTntAchievementCard'
import { loadTntCardAssets } from './loadCardAssets'
import { achievementCardFilename } from './pdfDrawing'

export type { FillTntAchievementCardParams }

export async function generateTntAchievementCardPdf(
  params: FillTntAchievementCardParams,
) {
  const { template, fontBytes, tntLogoBytes, churchLogoBytes } =
    await loadTntCardAssets()
  return fillTntAchievementCard(
    template,
    fontBytes,
    tntLogoBytes,
    churchLogoBytes,
    params,
  )
}

export function createTntAchievementCardFilename(studentName: string) {
  return achievementCardFilename(studentName, 'TNT')
}
