import { SparksHandbook } from '../../models/SparksHandbookProgress'

export type { ParentRelation, SparksAgeBand } from '../../models/Student'

export type TntBookId =
  | 'adventure_1'
  | 'adventure_2'
  | 'challenge_1'
  | 'challenge_2'

export type TntTrack = 'adventure' | 'challenge'

export const TNT_BOOKS: {
  id: TntBookId
  track: TntTrack
  yearSlot: 1 | 2
  label: string
}[] = [
  { id: 'adventure_1', track: 'adventure', yearSlot: 1, label: '어드벤처 1권' },
  { id: 'adventure_2', track: 'adventure', yearSlot: 2, label: '어드벤처 2권' },
  { id: 'challenge_1', track: 'challenge', yearSlot: 1, label: '챌린지 1권' },
  { id: 'challenge_2', track: 'challenge', yearSlot: 2, label: '챌린지 2권' },
]

export const SPARKS_HANDBOOK_IDS = [
  SparksHandbook.HANG_GLIDER,
  SparksHandbook.WING_RUNNER,
  SparksHandbook.SKY_STORMER,
] as const

export function sparksRankKey(handbook: SparksHandbook, index: number) {
  return `sparks_rank_${handbook}_${index}`
}

export function sparksReviewKey(handbook: SparksHandbook, index: number) {
  return `sparks_review_${handbook}_${index}`
}

export function sparksWorkbookKey(
  handbook: SparksHandbook,
  track: 'takeoff' | 'passenger' | 'passport' | 'landing',
  index: number,
) {
  return `sparks_workbook_${handbook}_${track}_${index}`
}

export function sparksTeacherKey(handbook: SparksHandbook) {
  return `sparks_teacher_${handbook}`
}

export function sparksEntranceKey(index: number) {
  return `sparks_entrance_${index}`
}

export const SPARKS_ENTRANCE_DATE_KEY = 'sparks_entrance_date'

export function sparksAwardKey(kind: 'club' | 'sunday', index: number) {
  return `sparks_award_${kind}_${index}`
}

export function tntDiscoveryKey(book: TntBookId, row: number, column: number) {
  return `tnt_discovery_${book}_${row}_${column}`
}

export function tntExtraKey(
  book: TntBookId,
  kind: 'silver' | 'gold',
  row: number,
) {
  return `tnt_${kind}_${book}_${row}`
}

export function tntStartKey(track: TntTrack, index: number) {
  return `tnt_start_${track}_${index}`
}

export function tntYearKey(book: TntBookId) {
  return `tnt_year_${book}`
}

export function tntAwardKey(
  book: TntBookId,
  kind: 'club' | 'sunday' | 'done',
) {
  return `tnt_award_${book}_${kind}`
}

export function countTntSectionMarks(marks?: Record<string, string>) {
  if (!marks) return 0
  return Object.keys(marks).filter(
    (key) =>
      key.startsWith('tnt_discovery_') ||
      key.startsWith('tnt_silver_') ||
      key.startsWith('tnt_gold_'),
  ).length
}
