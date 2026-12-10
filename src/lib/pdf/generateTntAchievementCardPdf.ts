import {
  fillTntAchievementCard,
  type FillTntAchievementCardParams,
} from './fillTntAchievementCard'
import { loadCardTemplateAndFont } from './loadCardAssets'
import { achievementCardFilename } from './pdfDrawing'
import { TNT_TEMPLATE_PATH } from './tntAchievementCardLayout'

export type { FillTntAchievementCardParams }

export async function generateTntAchievementCardPdf(
  params: FillTntAchievementCardParams,
) {
  const [template, fontBytes] = await loadCardTemplateAndFont(
    TNT_TEMPLATE_PATH,
    'T&T 양식',
  )
  return fillTntAchievementCard(template, fontBytes, params)
}

export function createTntAchievementCardFilename(studentName: string) {
  return achievementCardFilename(studentName, 'TNT')
}
