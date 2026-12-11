import { sparksRankKey, sparksReviewKey, sparksWorkbookKey } from '../pdf/achievementMarks'
import { generateJewelSections } from '../../constants/sparksHandbooks'
import {
  JewelType,
  SparksHandbook,
  type JewelSection,
  type JewelSectionProgress,
  type SparksNextStep,
  type SparksPhaseCounts,
  type SparksProgressKind,
  type SparksProgressWrite,
  type SparksWorkbookTrack,
  type StudentHandbookSummary,
} from '../../models/SparksHandbookProgress'

export const SPARKS_HANDBOOK_ORDER = [
  SparksHandbook.HANG_GLIDER,
  SparksHandbook.WING_RUNNER,
  SparksHandbook.SKY_STORMER,
] as const

export const SPARKS_RANK_TOTAL = 8
export const SPARKS_JEWEL_TOTAL = 32
export const SPARKS_WORKBOOK_STEPS = 5

export const SPARKS_WORKBOOK_TRACKS: {
  id: SparksWorkbookTrack
  label: string
}[] = [
  { id: 'takeoff', label: 'Takeoff' },
  { id: 'passenger', label: 'Passenger List' },
  { id: 'passport', label: 'Passport' },
  { id: 'landing', label: 'Landing Gear' },
]

// 카드 복습 칸 이름. 위쪽 승급 1~8 줄과 다른 칸이다.
export const SPARKS_REVIEW_ROWS: Record<SparksHandbook, readonly (readonly string[])[]> = {
  [SparksHandbook.HANG_GLIDER]: [
    ['승급1', '승급3', '승급4', '승급5', '승급6', '승급7', '빨강 1:2', '빨강 1:3'],
    ['빨강 1:4', '초록 1:2', '초록 1:3', '초록 1:4', '빨강 2:2', '빨강 2:3', '빨강 2:4', '초록 2:4'],
    ['초록 3:1', '빨강 4:2', '빨강 4:3', '빨강 4:4', '초록 4:2'],
  ],
  [SparksHandbook.WING_RUNNER]: [
    ['승급1', '승급2', '승급3', '승급4', '승급5', '승급6', '승급8', '빨강 1:2', '빨강 1:3', '빨강 1:4'],
    ['초록 1:1', '초록 1:2', '초록 1:3', '초록 1:4', '빨강 2:3', '초록 2:1', '초록 2:2', '초록 2:3', '초록 3:4', '빨강 4:1'],
    ['빨강 4:2', '빨강 4:3', '빨강 4:4', '초록 4:1', '초록 4:2'],
  ],
  [SparksHandbook.SKY_STORMER]: [
    ['승급1', '승급2', '승급3', '승급4', '승급5', '승급6', '승급7', '승급8'],
    ['빨강 1:2', '빨강 1:3', '빨강 1:4', '초록 1:2', '초록 1:3', '초록 1:4', '빨강 2:2', '빨강 2:3'],
    ['빨강 2:4', '초록 2:2', '초록 2:3', '빨강 3:1', '빨강 3:3', '초록 3:1', '초록 3:2', '초록 3:3'],
    ['빨강 4:1', '빨강 4:2', '빨강 4:3', '빨강 4:4', '초록 4:1', '초록 4:3'],
  ],
}

const WORKBOOK_TRACK_IDS = new Set<string>(SPARKS_WORKBOOK_TRACKS.map((track) => track.id))

export function sparksReviewLabels(handbook: SparksHandbook) {
  return SPARKS_REVIEW_ROWS[handbook].flat()
}

export function localTodayIso(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function dateToIso(date: Date) {
  return localTodayIso(date)
}

export function isoToLocalDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0)
}

export function isFutureIso(iso: string, now = new Date()) {
  return iso > localTodayIso(now)
}

export function assertNotFuture(date: Date, now = new Date()) {
  const end = new Date(now)
  end.setHours(23, 59, 59, 999)
  if (date.getTime() > end.getTime()) {
    throw new Error('오늘 이후 날짜는 기록할 수 없습니다.')
  }
}

export function formatProgressMonthDay(date: Date) {
  return `${date.getMonth() + 1}/${date.getDate()}`
}

function isHandbook(value: string): value is SparksHandbook {
  return (
    value === SparksHandbook.HANG_GLIDER ||
    value === SparksHandbook.WING_RUNNER ||
    value === SparksHandbook.SKY_STORMER
  )
}

export function isJewelProgress(
  progress: JewelSectionProgress,
): progress is JewelSectionProgress & { jewelType: JewelType; section: JewelSection } {
  return progress.kind === 'jewel' && !!progress.jewelType && !!progress.section
}

export function parseSparksProgress(input: {
  id: string
  studentId?: string
  handbook?: string
  kind?: string
  completedDate: Date
  completedBy?: string
  jewelType?: string
  sectionMajor?: number
  sectionMinor?: number
  rankIndex?: number
  reviewIndex?: number
  reviewLabel?: string
  workbookTrack?: string
  workbookIndex?: number
}): JewelSectionProgress | null {
  if (!input.studentId || !input.handbook || !isHandbook(input.handbook)) return null
  const completedBy = input.completedBy || ''
  const base = {
    id: input.id,
    studentId: input.studentId,
    handbook: input.handbook,
    completedDate: input.completedDate,
    completedBy,
  }

  if (input.kind === 'rank') {
    if (!input.rankIndex || input.rankIndex < 1 || input.rankIndex > SPARKS_RANK_TOTAL) return null
    return { ...base, kind: 'rank', rankIndex: input.rankIndex }
  }

  if (input.kind === 'review') {
    const labels = sparksReviewLabels(input.handbook)
    if (!input.reviewIndex || input.reviewIndex < 1 || input.reviewIndex > labels.length) return null
    return {
      ...base,
      kind: 'review',
      reviewIndex: input.reviewIndex,
      reviewLabel: labels[input.reviewIndex - 1],
    }
  }

  if (input.kind === 'workbook') {
    if (
      !input.workbookTrack ||
      !WORKBOOK_TRACK_IDS.has(input.workbookTrack) ||
      !input.workbookIndex ||
      input.workbookIndex < 1 ||
      input.workbookIndex > SPARKS_WORKBOOK_STEPS
    ) {
      return null
    }
    return {
      ...base,
      kind: 'workbook',
      workbookTrack: input.workbookTrack as SparksWorkbookTrack,
      workbookIndex: input.workbookIndex,
    }
  }

  const kind: SparksProgressKind = 'jewel'
  if (
    (input.jewelType !== JewelType.RED && input.jewelType !== JewelType.GREEN) ||
    !input.sectionMajor ||
    !input.sectionMinor ||
    input.sectionMajor < 1 ||
    input.sectionMajor > 4 ||
    input.sectionMinor < 1 ||
    input.sectionMinor > 4
  ) {
    return null
  }
  return {
    ...base,
    kind,
    jewelType: input.jewelType,
    section: { major: input.sectionMajor, minor: input.sectionMinor },
  }
}

function ofBook(records: JewelSectionProgress[], handbook: SparksHandbook) {
  return records.filter((record) => record.handbook === handbook)
}

export function countRanks(records: JewelSectionProgress[], handbook: SparksHandbook) {
  return new Set(
    ofBook(records, handbook)
      .filter((record) => record.kind === 'rank' && record.rankIndex)
      .map((record) => record.rankIndex),
  ).size
}

export function countJewels(records: JewelSectionProgress[], handbook: SparksHandbook, jewelType?: JewelType) {
  return new Set(
    ofBook(records, handbook)
      .filter(isJewelProgress)
      .filter((record) => !jewelType || record.jewelType === jewelType)
      .map((record) => `${record.jewelType}-${record.section.major}-${record.section.minor}`),
  ).size
}

export function countReviews(records: JewelSectionProgress[], handbook: SparksHandbook) {
  return new Set(
    ofBook(records, handbook)
      .filter((record) => record.kind === 'review' && record.reviewIndex)
      .map((record) => record.reviewIndex),
  ).size
}

export function countWorkbooks(records: JewelSectionProgress[], handbook: SparksHandbook) {
  return new Set(
    ofBook(records, handbook)
      .filter((record) => record.kind === 'workbook' && record.workbookTrack && record.workbookIndex)
      .map((record) => `${record.workbookTrack}-${record.workbookIndex}`),
  ).size
}

function phaseCounts(records: JewelSectionProgress[], handbook: SparksHandbook): SparksPhaseCounts {
  return {
    rankCompleted: countRanks(records, handbook),
    redCompleted: countJewels(records, handbook, JewelType.RED),
    greenCompleted: countJewels(records, handbook, JewelType.GREEN),
    reviewCompleted: countReviews(records, handbook),
    reviewTotal: sparksReviewLabels(handbook).length,
    workbookCompleted: countWorkbooks(records, handbook),
    workbookTotal: SPARKS_WORKBOOK_TRACKS.length * SPARKS_WORKBOOK_STEPS,
  }
}

// 보석 기록이 이미 있는 권은 승급으로 잠그지 않는다.
export function jewelLockMessage(records: JewelSectionProgress[], handbook: SparksHandbook) {
  if (countJewels(records, handbook) > 0) return null
  const ranks = countRanks(records, handbook)
  if (ranks >= SPARKS_RANK_TOTAL) return null
  return `승급 ${ranks}/${SPARKS_RANK_TOTAL}을 마치면 보석이 열립니다`
}

export function reviewLockMessage(records: JewelSectionProgress[], handbook: SparksHandbook) {
  const jewels = countJewels(records, handbook)
  if (jewels >= SPARKS_JEWEL_TOTAL) return null
  return `보석 ${jewels}/${SPARKS_JEWEL_TOTAL}을 마치면 복습이 열립니다`
}

export function workbookLockMessage(records: JewelSectionProgress[], handbook: SparksHandbook) {
  const reviewLock = reviewLockMessage(records, handbook)
  if (reviewLock) return `복습이 열려야 워크북을 할 수 있습니다. ${reviewLock}`
  const done = countReviews(records, handbook)
  const total = sparksReviewLabels(handbook).length
  if (done >= total) return null
  return `복습 ${done}/${total}을 마치면 워크북이 열립니다`
}

function hasLegacyJewelStart(records: JewelSectionProgress[], handbook: SparksHandbook) {
  return countJewels(records, handbook) > 0 && countRanks(records, handbook) === 0
}

function firstMissingRank(records: JewelSectionProgress[], handbook: SparksHandbook): SparksNextStep | null {
  const done = new Set(
    ofBook(records, handbook)
      .filter((record) => record.kind === 'rank')
      .map((record) => record.rankIndex),
  )
  for (let index = 1; index <= SPARKS_RANK_TOTAL; index += 1) {
    if (!done.has(index)) {
      return { kind: 'rank', handbook, rankIndex: index, label: `승급 ${index}` }
    }
  }
  return null
}

function firstMissingJewel(records: JewelSectionProgress[], handbook: SparksHandbook): SparksNextStep | null {
  const done = new Set(
    ofBook(records, handbook)
      .filter(isJewelProgress)
      .map((record) => `${record.jewelType}-${record.section.major}-${record.section.minor}`),
  )
  for (let major = 1; major <= 4; major += 1) {
    for (const jewelType of [JewelType.RED, JewelType.GREEN]) {
      for (let minor = 1; minor <= 4; minor += 1) {
        if (done.has(`${jewelType}-${major}-${minor}`)) continue
        const color = jewelType === JewelType.RED ? '빨강' : '초록'
        return {
          kind: 'jewel',
          handbook,
          jewelType,
          section: { major, minor },
          label: `${color} ${major}:${minor}`,
        }
      }
    }
  }
  return null
}

function firstMissingReview(records: JewelSectionProgress[], handbook: SparksHandbook): SparksNextStep | null {
  const labels = sparksReviewLabels(handbook)
  const done = new Set(
    ofBook(records, handbook)
      .filter((record) => record.kind === 'review')
      .map((record) => record.reviewIndex),
  )
  for (let index = 1; index <= labels.length; index += 1) {
    if (!done.has(index)) {
      const reviewLabel = labels[index - 1]
      return {
        kind: 'review',
        handbook,
        reviewIndex: index,
        reviewLabel,
        label: `복습 ${reviewLabel}`,
      }
    }
  }
  return null
}

function firstMissingWorkbook(records: JewelSectionProgress[], handbook: SparksHandbook): SparksNextStep | null {
  const done = new Set(
    ofBook(records, handbook)
      .filter((record) => record.kind === 'workbook')
      .map((record) => `${record.workbookTrack}-${record.workbookIndex}`),
  )
  for (const track of SPARKS_WORKBOOK_TRACKS) {
    for (let index = 1; index <= SPARKS_WORKBOOK_STEPS; index += 1) {
      if (done.has(`${track.id}-${index}`)) continue
      return {
        kind: 'workbook',
        handbook,
        workbookTrack: track.id,
        workbookIndex: index,
        label: `${track.label} ${index}`,
      }
    }
  }
  return null
}

export function nextStepForHandbook(
  records: JewelSectionProgress[],
  handbook: SparksHandbook,
): SparksNextStep | null {
  const legacy = hasLegacyJewelStart(records, handbook)
  if (!legacy) {
    const rank = firstMissingRank(records, handbook)
    if (rank) return rank
  }
  const jewel = firstMissingJewel(records, handbook)
  if (jewel) return jewel
  const review = firstMissingReview(records, handbook)
  if (review) return review
  const workbook = firstMissingWorkbook(records, handbook)
  if (workbook) return workbook
  if (legacy) return firstMissingRank(records, handbook)
  return null
}

export function nextSparksStep(records: JewelSectionProgress[]): SparksNextStep | null {
  for (const handbook of SPARKS_HANDBOOK_ORDER) {
    const step = nextStepForHandbook(records, handbook)
    if (step) return step
  }
  return null
}

export function findMatchingProgress(
  records: JewelSectionProgress[],
  data: SparksProgressWrite,
) {
  return records.find((record) => {
    if (record.studentId !== data.studentId || record.handbook !== data.handbook) return false
    if (record.kind !== data.kind) return false
    if (data.kind === 'rank') return record.rankIndex === data.rankIndex
    if (data.kind === 'jewel') {
      return (
        record.jewelType === data.jewelType &&
        record.section?.major === data.section.major &&
        record.section?.minor === data.section.minor
      )
    }
    if (data.kind === 'review') return record.reviewIndex === data.reviewIndex
    return record.workbookTrack === data.workbookTrack && record.workbookIndex === data.workbookIndex
  })
}

export function progressMarkKey(record: JewelSectionProgress) {
  if (record.kind === 'rank' && record.rankIndex) {
    return sparksRankKey(record.handbook, record.rankIndex)
  }
  if (record.kind === 'review' && record.reviewIndex) {
    return sparksReviewKey(record.handbook, record.reviewIndex)
  }
  if (record.kind === 'workbook' && record.workbookTrack && record.workbookIndex) {
    return sparksWorkbookKey(record.handbook, record.workbookTrack, record.workbookIndex)
  }
  return null
}

export function progressDateByMarkKey(records: JewelSectionProgress[]) {
  const dates = new Map<string, Date>()
  records.forEach((record) => {
    const key = progressMarkKey(record)
    if (!key) return
    const existing = dates.get(key)
    if (!existing || existing < record.completedDate) dates.set(key, record.completedDate)
  })
  return dates
}

export function summarizeSparksProgress(
  studentId: string,
  records: JewelSectionProgress[],
): StudentHandbookSummary {
  const phases = {
    [SparksHandbook.HANG_GLIDER]: phaseCounts(records, SparksHandbook.HANG_GLIDER),
    [SparksHandbook.WING_RUNNER]: phaseCounts(records, SparksHandbook.WING_RUNNER),
    [SparksHandbook.SKY_STORMER]: phaseCounts(records, SparksHandbook.SKY_STORMER),
  }
  const nextStep = nextSparksStep(records)
  const jewels = records.filter(isJewelProgress)
  const latest = [...records].sort((left, right) => right.completedDate.getTime() - left.completedDate.getTime())[0]
  const latestJewel = [...jewels].sort(
    (left, right) => right.completedDate.getTime() - left.completedDate.getTime(),
  )[0]

  return {
    studentId,
    currentHandbook: nextStep?.handbook || (records.length > 0 ? SparksHandbook.SKY_STORMER : null),
    currentPhase: nextStep?.kind || null,
    currentJewelType: nextStep?.kind === 'jewel' ? nextStep.jewelType : null,
    lastCompletedSection: latestJewel?.section || null,
    lastCompletedDate: latest?.completedDate || null,
    nextStep,
    phases,
    hangGliderProgress: {
      redCompleted: phases[SparksHandbook.HANG_GLIDER].redCompleted,
      greenCompleted: phases[SparksHandbook.HANG_GLIDER].greenCompleted,
    },
    wingRunnerProgress: {
      redCompleted: phases[SparksHandbook.WING_RUNNER].redCompleted,
      greenCompleted: phases[SparksHandbook.WING_RUNNER].greenCompleted,
    },
    skyStormerProgress: {
      redCompleted: phases[SparksHandbook.SKY_STORMER].redCompleted,
      greenCompleted: phases[SparksHandbook.SKY_STORMER].greenCompleted,
    },
  }
}

export function sparksStepToWrite(studentId: string, step: SparksNextStep, completedDate: Date): SparksProgressWrite {
  if (step.kind === 'rank') {
    return { studentId, handbook: step.handbook, kind: 'rank', rankIndex: step.rankIndex, completedDate }
  }
  if (step.kind === 'jewel') {
    return {
      studentId,
      handbook: step.handbook,
      kind: 'jewel',
      jewelType: step.jewelType,
      section: step.section,
      completedDate,
    }
  }
  if (step.kind === 'review') {
    return {
      studentId,
      handbook: step.handbook,
      kind: 'review',
      reviewIndex: step.reviewIndex,
      completedDate,
    }
  }
  return {
    studentId,
    handbook: step.handbook,
    kind: 'workbook',
    workbookTrack: step.workbookTrack,
    workbookIndex: step.workbookIndex,
    completedDate,
  }
}

export function validateSparksProgressWrite(data: SparksProgressWrite) {
  assertNotFuture(data.completedDate)
  if (data.kind === 'rank' && (data.rankIndex < 1 || data.rankIndex > SPARKS_RANK_TOTAL)) {
    throw new Error('승급 번호가 올바르지 않습니다.')
  }
  if (data.kind === 'review') {
    const total = sparksReviewLabels(data.handbook).length
    if (data.reviewIndex < 1 || data.reviewIndex > total) {
      throw new Error('복습 칸이 올바르지 않습니다.')
    }
  }
  if (
    data.kind === 'workbook' &&
    (data.workbookIndex < 1 || data.workbookIndex > SPARKS_WORKBOOK_STEPS || !WORKBOOK_TRACK_IDS.has(data.workbookTrack))
  ) {
    throw new Error('워크북 칸이 올바르지 않습니다.')
  }
  if (data.kind === 'jewel') {
    const sections = generateJewelSections()
    const known = sections.some(
      (section) => section.major === data.section.major && section.minor === data.section.minor,
    )
    if (!known) throw new Error('보석 칸이 올바르지 않습니다.')
  }
}
