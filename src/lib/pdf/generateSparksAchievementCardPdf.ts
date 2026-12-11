import {
  fillSparksAchievementCard,
  type FillSparksAchievementCardParams,
} from './fillSparksAchievementCard'
import { loadCardTemplateAndFont } from './loadCardAssets'
import { achievementCardFilename } from './pdfDrawing'
import { SPARKS_TEMPLATE_PATH } from './sparksAchievementCardLayout'

export type { FillSparksAchievementCardParams }

export async function generateSparksAchievementCardPdf(
  params: FillSparksAchievementCardParams,
) {
  const [template, fontBytes] = await loadCardTemplateAndFont(
    SPARKS_TEMPLATE_PATH,
    'Sparks 양식',
  )
  return fillSparksAchievementCard(template, fontBytes, params)
}

export function createSparksAchievementCardFilename(studentName: string) {
  return achievementCardFilename(studentName, 'Sparks')
}
