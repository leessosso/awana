import type { TntBookId, TntTrack } from './achievementMarks'
import { cell, type PdfCell } from './pdfDrawing'

export const TNT_TEMPLATE_PATH = 'templates/tnt-achievement-card.pdf'
export const TNT_PAGE_HEIGHT = 841

const nameRow = 43.5
const addressRow = 62.2
const familyRow = 80.8
const phoneRow = 99.5
const clubRow = 118.2
const rowHeight = 18.7

export const tntHeaderCells = {
  name: cell(128, nameRow, 98, rowHeight),
  birthDate: cell(355, nameRow, 72, rowHeight),
  // 세로선 353 다음, 첫째 '/' 374.6 앞
  birthYear: cell(355, nameRow, 18, rowHeight),
  // '/' 378.0–397.9 사이
  birthMonth: cell(379.5, nameRow, 17, rowHeight),
  // 둘째 '/' 401.2 다음, 세로선 429.8 앞
  birthDay: cell(403, nameRow, 25, rowHeight),
  church: cell(482, nameRow, 64, rowHeight),
  address: cell(128, addressRow, 290, rowHeight),
  postalCode: cell(482, addressRow, 64, rowHeight),
  father: cell(140, familyRow, 30, rowHeight),
  mother: cell(190, familyRow, 30, rowHeight),
  other: cell(248, familyRow, 125, rowHeight),
  email: cell(436, familyRow, 108, rowHeight),
  homePhone: cell(128, phoneRow, 98, rowHeight),
  parentPhone: cell(290, phoneRow, 90, rowHeight),
  studentPhone: cell(440, phoneRow, 105, rowHeight),
  clubRegisteredDate: cell(128, clubRow, 100, rowHeight),
  // 세로선 124 다음, 첫째 '/' 155.5 앞
  clubYear: cell(128, clubRow, 26, rowHeight),
  // '/' 158.8–183.8 사이
  clubMonth: cell(160, clubRow, 22, rowHeight),
  // 둘째 '/' 187.2 다음, '인도자' 238 앞
  clubDay: cell(190, clubRow, 42, rowHeight),
  referrer: cell(290, clubRow, 90, rowHeight),
  futureHope: cell(458, clubRow, 88, rowHeight),
}

export const tntGenderMarks = {
  male: { x: 236, top: 46.5, width: 18, height: 13 },
  female: { x: 260, top: 46.5, width: 18, height: 13 },
}

export const tntStartCells = [131.9, 192.5, 253.2, 313.8, 374.4, 435, 495.7].map(
  (x) => cell(x + 2, 143, 56, 19.9),
)

export interface TntGrid {
  discoveryX: number[]
  discoveryTop: number[]
  discoveryHeight: number
  extraX: { silver: number; gold: number }
  extraWidth: { silver: number; gold: number }
  extraTop: number[]
  extraHeight: number
}

const discoveryX = [83.2, 130.4, 177.5, 224.6, 271.8, 318.9, 366]
const discoveryTop = [208.7, 225.6, 242.6, 259.5, 276.4, 293.3, 310.3, 327.2]
const extraTop = [207.1, 224.2, 241.1, 258.1, 275, 292, 308.9, 325.8]

function shiftGrid(grid: TntGrid, delta: number): TntGrid {
  return {
    ...grid,
    discoveryTop: grid.discoveryTop.map((top) => top + delta),
    extraTop: grid.extraTop.map((top) => top + delta),
  }
}

const bookOneGrid: TntGrid = {
  discoveryX,
  discoveryTop,
  discoveryHeight: 16.9,
  extraX: { silver: 425.8, gold: 505.3 },
  extraWidth: { silver: 79, gold: 38 },
  extraTop,
  extraHeight: 17,
}

const bookTwoDelta = 328

export function tntGridForBook(book: TntBookId): TntGrid {
  if (book === 'adventure_1' || book === 'challenge_1') return bookOneGrid
  return shiftGrid(bookOneGrid, bookTwoDelta)
}

export interface TntAttendanceColumn {
  month: number
  x: number
}

const semesterOne: TntAttendanceColumn[] = [
  ...[51.6, 72.1].map((x) => ({ month: 2, x })),
  ...[92.6, 113.1, 133.5, 154, 174.5].map((x) => ({ month: 3, x })),
  ...[195, 215.4, 235.9, 256.4, 276.9].map((x) => ({ month: 4, x })),
  ...[297.3, 317.8, 338.3, 358.8, 379.2].map((x) => ({ month: 5, x })),
  ...[399.7, 420.3, 440.8, 461.2, 481.7].map((x) => ({ month: 6, x })),
  ...[502.2, 522.7, 543.1].map((x) => ({ month: 7, x })),
]

const semesterTwo: TntAttendanceColumn[] = [
  ...[92.6, 113.1, 133.5, 154, 174.5].map((x) => ({ month: 8, x })),
  ...[195, 215.4, 235.9, 256.4, 276.9].map((x) => ({ month: 9, x })),
  ...[297.3, 317.8, 338.3, 358.8, 379.2].map((x) => ({ month: 10, x })),
  ...[399.7, 420.3, 440.8, 461.2, 481.7].map((x) => ({ month: 11, x })),
  ...[502.2, 522.7, 543.1].map((x) => ({ month: 12, x })),
]

export interface TntAttendanceBlock {
  dateTop: number
  statusTop: number
  rowHeight: number
  columns: TntAttendanceColumn[]
  yearX: number
  yearTop: number
}

const yearOneBlock: TntAttendanceBlock[] = [
  {
    dateTop: 378.2,
    statusTop: 393.9,
    rowHeight: 15.6,
    columns: semesterOne,
    // '20' 182.2 다음, '년' 206.2 앞. 두 자리만 가운데
    yearX: 184,
    yearTop: 347.5,
  },
  {
    dateTop: 423,
    statusTop: 438.6,
    rowHeight: 15.6,
    columns: semesterTwo,
    yearX: 184,
    yearTop: 347.5,
  },
]

const attendanceDelta = 329.6

function shiftBlock(block: TntAttendanceBlock): TntAttendanceBlock {
  return {
    ...block,
    dateTop: block.dateTop + attendanceDelta,
    statusTop: block.statusTop + attendanceDelta,
    yearTop: block.yearTop + attendanceDelta,
  }
}

export function tntAttendanceBlocks(yearSlot: 1 | 2): TntAttendanceBlock[] {
  if (yearSlot === 1) return yearOneBlock
  return yearOneBlock.map(shiftBlock)
}

export const tntColumnWidth = 18

export function tntAwardPositions(yearSlot: 1 | 2) {
  const delta = yearSlot === 1 ? 0 : 329.6
  const boxTop = 477 + delta
  const dateTop = 477.9 + delta
  return {
    club: cell(40, boxTop, 41, 15),
    sunday: cell(261, boxTop, 52, 16),
    // 밑줄 384–464, '년' 466.4 앞
    year: cell(418, dateTop - 1, 44, 14),
    // '년' 477.5 다음, '월' 504.8 앞
    month: cell(480, dateTop - 1, 22, 14),
    // '월' 515.8 다음, '일' 537.8 앞
    day: cell(518, dateTop - 1, 18, 14),
  }
}

export function tntPageIndex(track: TntTrack) {
  return track === 'adventure' ? 0 : 1
}

export function tntSectionCell(grid: TntGrid, row: number, column: number): PdfCell {
  return cell(
    grid.discoveryX[column - 1],
    grid.discoveryTop[row - 1],
    46,
    grid.discoveryHeight,
  )
}

export function tntExtraCell(
  grid: TntGrid,
  kind: 'silver' | 'gold',
  row: number,
): PdfCell {
  return cell(
    grid.extraX[kind],
    grid.extraTop[row - 1],
    grid.extraWidth[kind],
    grid.extraHeight,
  )
}
