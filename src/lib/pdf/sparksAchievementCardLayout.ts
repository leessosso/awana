import { SparksHandbook, JewelType } from '../../models/SparksHandbookProgress'
import type { JewelSection } from '../../models/SparksHandbookProgress'
import {
  sparksAwardKey,
  sparksEntranceKey,
  sparksRankKey,
  sparksReviewKey,
  sparksTeacherKey,
  sparksWorkbookKey,
  SPARKS_ENTRANCE_DATE_KEY,
} from './achievementMarks'
import { cell, type PdfCell } from './pdfDrawing'

export const SPARKS_TEMPLATE_PATH = 'templates/sparks-achievement-card.pdf'
export const SPARKS_PAGE_HEIGHT = 842

export interface LabeledCell {
  key: string
  label: string
  group: string
  box: PdfCell
}

const row = (top: number) => ({ top, height: 17 })

const nameRow = row(60.2)
const addressRow = row(77.2)
const familyRow = row(94.2)
const phoneRow = row(111.2)
const clubRow = row(128.2)

export const sparksHeaderCells = {
  name: cell(136, nameRow.top, 100, nameRow.height),
  birthDate: cell(366, nameRow.top, 76, nameRow.height),
  // 세로선 365.3 다음, 인쇄된 '/' 386.8 앞
  birthYear: cell(366.5, nameRow.top, 19, nameRow.height),
  // '/' 390.5–410.5 사이
  birthMonth: cell(392, nameRow.top, 17, nameRow.height),
  // 둘째 '/' 414.2 다음, 세로선 443.4 앞
  birthDay: cell(416, nameRow.top, 26, nameRow.height),
  church: cell(496, nameRow.top, 66, nameRow.height),
  address: cell(136, addressRow.top, 300, addressRow.height),
  postalCode: cell(496, addressRow.top, 66, addressRow.height),
  father: cell(154, familyRow.top, 24, familyRow.height),
  mother: cell(194, familyRow.top, 28, familyRow.height),
  other: cell(252, familyRow.top, 130, familyRow.height),
  email: cell(448, familyRow.top, 112, familyRow.height),
  homePhone: cell(136, phoneRow.top, 100, phoneRow.height),
  parentPhone: cell(300, phoneRow.top, 125, phoneRow.height),
  studentPhone: cell(454, phoneRow.top, 105, phoneRow.height),
  clubRegisteredDate: cell(136, clubRow.top, 100, clubRow.height),
  // 세로선 132.5 다음, 첫째 '/' 163.9 앞
  clubYear: cell(136, clubRow.top, 26, clubRow.height),
  // '/' 170.4–192.6 사이
  clubMonth: cell(172, clubRow.top, 19, clubRow.height),
  // 둘째 '/' 196.3 다음, '인도자' 249.5 앞
  clubDay: cell(199, clubRow.top, 36, clubRow.height),
  referrer: cell(300, clubRow.top, 100, clubRow.height),
  futureHope: cell(470, clubRow.top, 90, clubRow.height),
}

export const sparksGenderMarks = {
  male: { x: 248, top: 62.4, width: 18, height: 12 },
  female: { x: 270, top: 62.4, width: 18, height: 12 },
}

const entranceTops = 154
const entranceHeight = 18.7
const entranceXs = [206.3, 242.8, 279.2, 315.6, 352.1, 388.6]

export const sparksEntranceCells: LabeledCell[] = entranceXs.map((x, index) => ({
  key: sparksEntranceKey(index + 1),
  label: `입단 ${index + 1}`,
  group: '입단',
  box: cell(x, entranceTops, 34, entranceHeight),
}))

export const sparksEntranceDateCell: LabeledCell = {
  key: SPARKS_ENTRANCE_DATE_KEY,
  label: '입단일',
  group: '입단',
  box: cell(448, entranceTops, 36, entranceHeight),
}

export const sparksEntranceDateParts = {
  // '입단' 450.3 다음, '년' 491.2 앞
  year: cell(458, entranceTops, 31, entranceHeight),
  // '년' 499.6 다음, '월' 521.9 앞
  month: cell(502, entranceTops, 18, entranceHeight),
  // '월' 530.3 다음, '일' 552.5 앞
  day: cell(533, entranceTops, 17, entranceHeight),
}

interface HandbookGrid {
  jewelTop: number[]
  jewelX: Record<JewelType, number[]>
  rankTop: number
  rankX: number[]
  reviewRows: { labels: string[]; xs: number[]; top: number; height: number }[]
  teacher: PdfCell
  workbookTop: [number, number]
  workbookHeight: number
  takeoffX: number[]
  passengerX: number[]
}

const jewelHeight = 18
const rankHeight = 15.1

const standardEight = (start: number) =>
  Array.from({ length: 8 }, (_, index) => start + index * 50.2)

function handbookGrid(partial: HandbookGrid): HandbookGrid {
  return partial
}

export const sparksHandbookGrids: Record<SparksHandbook, HandbookGrid> = {
  [SparksHandbook.HANG_GLIDER]: handbookGrid({
    jewelTop: [205.1, 223.1, 241.1, 259.2],
    jewelX: {
      [JewelType.RED]: [167.4, 214.8, 264.8, 315.0],
      [JewelType.GREEN]: [365.2, 415.3, 465.5, 515.6],
    },
    rankTop: 177.1,
    rankX: standardEight(167.4),
    reviewRows: [
      {
        top: 277.2,
        height: 18,
        xs: standardEight(167.4),
        labels: ['승급1', '승급3', '승급4', '승급5', '승급6', '승급7', '빨강 1:2', '빨강 1:3'],
      },
      {
        top: 295.2,
        height: 18.1,
        xs: standardEight(167.4),
        labels: ['빨강 1:4', '초록 1:2', '초록 1:3', '초록 1:4', '빨강 2:2', '빨강 2:3', '빨강 2:4', '초록 2:4'],
      },
      {
        top: 313.3,
        height: 18.9,
        xs: [167.4, 214.8, 264.8, 315.0, 365.2],
        labels: ['초록 3:1', '빨강 4:2', '빨강 4:3', '빨강 4:4', '초록 4:2'],
      },
    ],
    teacher: cell(470, 313.3, 90, 18.9),
    workbookTop: [332.2, 351],
    workbookHeight: 18.8,
    takeoffX: [203.4, 235.8, 268.1, 300.5, 332.8],
    passengerX: [406.8, 438.6, 470.4, 502.2, 534],
  }),
  [SparksHandbook.WING_RUNNER]: handbookGrid({
    jewelTop: [403.6, 421.1, 438.6, 456.1],
    jewelX: {
      [JewelType.RED]: [166.9, 214.2, 264.4, 314.4],
      [JewelType.GREEN]: [364.7, 414.8, 465, 515.2],
    },
    rankTop: 375,
    rankX: standardEight(166.9),
    reviewRows: [
      {
        top: 473.6,
        height: 18,
        xs: [166.9, 204.2, 244.3, 284.4, 324.6, 364.7, 404.9, 445, 485, 525.2],
        labels: ['승급1', '승급2', '승급3', '승급4', '승급5', '승급6', '승급8', '빨강 1:2', '빨강 1:3', '빨강 1:4'],
      },
      {
        top: 491.6,
        height: 18,
        xs: [166.9, 204.2, 244.3, 284.4, 324.6, 364.7, 404.9, 445, 485, 525.2],
        labels: ['초록 1:1', '초록 1:2', '초록 1:3', '초록 1:4', '빨강 2:3', '초록 2:1', '초록 2:2', '초록 2:3', '초록 3:4', '빨강 4:1'],
      },
      {
        top: 509.6,
        height: 19,
        xs: [166.9, 214.2, 264.4, 314.5, 364.7],
        labels: ['빨강 4:2', '빨강 4:3', '빨강 4:4', '초록 4:1', '초록 4:2'],
      },
    ],
    teacher: cell(470, 509.6, 90, 19),
    workbookTop: [528.6, 547.4],
    workbookHeight: 18.8,
    takeoffX: [204.2, 236.3, 268.3, 300.5, 332.5],
    passengerX: [404.9, 436.9, 469.1, 501.1, 533.3],
  }),
  [SparksHandbook.SKY_STORMER]: handbookGrid({
    jewelTop: [599.2, 617, 634.8, 652.7],
    jewelX: {
      [JewelType.RED]: [166.9, 214.2, 264.4, 314.5],
      [JewelType.GREEN]: [364.7, 414.8, 465, 515.2],
    },
    rankTop: 571.3,
    rankX: standardEight(166.9),
    reviewRows: [
      {
        top: 670.6,
        height: 17.8,
        xs: standardEight(166.9),
        labels: ['승급1', '승급2', '승급3', '승급4', '승급5', '승급6', '승급7', '승급8'],
      },
      {
        top: 688.4,
        height: 17.9,
        xs: standardEight(166.9),
        labels: ['빨강 1:2', '빨강 1:3', '빨강 1:4', '초록 1:2', '초록 1:3', '초록 1:4', '빨강 2:2', '빨강 2:3'],
      },
      {
        top: 706.3,
        height: 17.9,
        xs: standardEight(166.9),
        labels: ['빨강 2:4', '초록 2:2', '초록 2:3', '빨강 3:1', '빨강 3:3', '초록 3:1', '초록 3:2', '초록 3:3'],
      },
      {
        top: 724.2,
        height: 17.9,
        xs: [166.9, 207.1, 250.1, 293, 336, 379.1],
        labels: ['빨강 4:1', '빨강 4:2', '빨강 4:3', '빨강 4:4', '초록 4:1', '초록 4:3'],
      },
    ],
    teacher: cell(470, 724.2, 90, 17.9),
    workbookTop: [742.1, 760.9],
    workbookHeight: 18.8,
    takeoffX: [204.2, 236.3, 268.4, 300.5, 332.5],
    passengerX: [406.3, 438.1, 469.9, 501.7, 533.5],
  }),
}

const handbookLabels: Record<SparksHandbook, string> = {
  [SparksHandbook.HANG_GLIDER]: '행글라이더',
  [SparksHandbook.WING_RUNNER]: '윙러너',
  [SparksHandbook.SKY_STORMER]: '스카이스토머',
}

export function getSparksJewelCell(
  handbook: SparksHandbook,
  jewelType: JewelType,
  section: JewelSection,
) {
  const grid = sparksHandbookGrids[handbook]
  const x = grid.jewelX[jewelType][section.minor - 1]
  const top = grid.jewelTop[section.major - 1]
  return cell(x, top, 47, jewelHeight)
}

export function getSparksManualFields(): LabeledCell[] {
  const fields: LabeledCell[] = [
    ...sparksEntranceCells,
    sparksEntranceDateCell,
  ]

  for (const handbook of [
    SparksHandbook.HANG_GLIDER,
    SparksHandbook.WING_RUNNER,
    SparksHandbook.SKY_STORMER,
  ]) {
    const grid = sparksHandbookGrids[handbook]
    const name = handbookLabels[handbook]
    grid.rankX.forEach((x, index) => {
      fields.push({
        key: sparksRankKey(handbook, index + 1),
        label: `승급 ${index + 1}`,
        group: `${name} 승급`,
        box: cell(x, grid.rankTop, 46, rankHeight),
      })
    })

    let reviewIndex = 0
    grid.reviewRows.forEach((row) => {
      row.labels.forEach((label, index) => {
        reviewIndex += 1
        const width = index + 1 < row.xs.length ? row.xs[index + 1] - row.xs[index] : 40
        fields.push({
          key: sparksReviewKey(handbook, reviewIndex),
          label,
          group: `${name} 복습`,
          box: cell(row.xs[index], row.top, Math.min(width - 1, 46), row.height),
        })
      })
    })

    const tracks = [
      ['takeoff', 'Takeoff', grid.takeoffX, grid.workbookTop[0]],
      ['passenger', 'Passenger', grid.passengerX, grid.workbookTop[0]],
      ['passport', 'Passport', grid.takeoffX, grid.workbookTop[1]],
      ['landing', 'Landing', grid.passengerX, grid.workbookTop[1]],
    ] as const

    tracks.forEach(([track, label, xs, top]) => {
      xs.forEach((x, index) => {
        fields.push({
          key: sparksWorkbookKey(handbook, track, index + 1),
          label: `${label} ${index + 1}`,
          group: `${name} 워크북`,
          box: cell(x - 2, top, 28, grid.workbookHeight),
        })
      })
    })

    fields.push({
      key: sparksTeacherKey(handbook),
      label: '담당교사',
      group: `${name} 담당`,
      box: grid.teacher,
    })
  }

  ;[1, 2, 3, 4].forEach((index) => {
    fields.push({
      key: sparksAwardKey('club', index),
      label: `클럽 출석상 ${index}`,
      group: '출석상',
      box: cell(72, 685.8 + (index - 1) * 13, 54, 12.5),
    })
  })
  ;[1, 2].forEach((index) => {
    fields.push({
      key: sparksAwardKey('sunday', index),
      label: `주일학교 출석상 ${index}`,
      group: '출석상',
      box: cell(72, index === 1 ? 753 : 766.4, 54, 12.5),
    })
  })

  return fields
}

export const sparksManualFields = getSparksManualFields()

export const sparksAttendanceBands = {
  age7: cell(69.7, 0, 19.6, 11.5),
  grade1: cell(89.3, 0, 19.4, 11.5),
  grade2: cell(108.7, 0, 19.5, 11.5),
}

export const sparksAttendanceMonths: { key: string; months: number[]; top: number }[] = [
  { key: '3', months: [3], top: 168.4 },
  { key: '4', months: [4], top: 225.8 },
  { key: '5', months: [5], top: 283.3 },
  { key: '6', months: [6], top: 340.8 },
  { key: '78', months: [7, 8], top: 398.3 },
  { key: '9', months: [9], top: 455.9 },
  { key: '10', months: [10], top: 513.4 },
  { key: '11', months: [11], top: 570.8 },
  { key: '12', months: [12], top: 628.3 },
]

export const SPARKS_WEEK_HEIGHT = 11.5
