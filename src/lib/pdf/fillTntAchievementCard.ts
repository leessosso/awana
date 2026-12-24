import { PDFDocument } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { drawTntAchievementCardHeader } from './achievementCardHeader'
import { AttendanceStatus, type Attendance } from '../../models/Attendance'
import type { Student } from '../../models/Student'
import {
  TNT_BOOKS,
  tntAwardKey,
  tntDiscoveryKey,
  tntExtraKey,
  tntStartKey,
  type TntBookId,
} from './achievementMarks'
import {
  CHURCH_NAME,
  drawEllipseAround,
  drawInCell,
  drawYmd,
  markDateText,
  markText,
  parseMarkDate,
} from './pdfDrawing'
import {
  TNT_PAGE_HEIGHT,
  tntAttendanceBlocks,
  tntAwardPositions,
  tntColumnWidth,
  tntExtraCell,
  tntGenderMarks,
  tntGridForBook,
  tntHeaderCells,
  tntPageIndex,
  tntSectionCell,
  tntStartCells,
} from './tntAchievementCardLayout'

export interface TntYearMap {
  adventure_1?: number
  adventure_2?: number
  challenge_1?: number
  challenge_2?: number
}

export interface FillTntAchievementCardParams {
  student: Student
  attendance: Attendance[]
  years?: TntYearMap
}

function attendanceSymbol(record: Attendance) {
  const notes = record.notes || ''
  if (notes.includes('휴강')) return '휴'
  if (record.status === AttendanceStatus.ABSENT && notes.includes('연락')) return '△'
  return record.status === AttendanceStatus.PRESENT ? 'O' : 'X'
}

function drawHeader(
  page: ReturnType<PDFDocument['getPages']>[number],
  font: Awaited<ReturnType<PDFDocument['embedFont']>>,
  student: Student,
) {
  const registered = student.clubRegisteredDate || student.createdAt
  const parentName = student.parentName || ''
  const relation = student.parentRelation

  const text = (
    value: string,
    box: (typeof tntHeaderCells)[keyof typeof tntHeaderCells],
    size = 7,
  ) =>
    drawInCell({
      page,
      font,
      pageHeight: TNT_PAGE_HEIGHT,
      text: value,
      box,
      size,
    })

  text(student.name, tntHeaderCells.name, 9)
  const gender = student.gender === 'female' ? tntGenderMarks.female : tntGenderMarks.male
  drawEllipseAround({ page, pageHeight: TNT_PAGE_HEIGHT, ...gender })
  drawYmd({
    page,
    font,
    pageHeight: TNT_PAGE_HEIGHT,
    date: student.birthDate,
    year: tntHeaderCells.birthYear,
    month: tntHeaderCells.birthMonth,
    day: tntHeaderCells.birthDay,
    size: 7,
  })
  text(student.churchName || CHURCH_NAME, tntHeaderCells.church, 8)
  text(student.address || '', tntHeaderCells.address)
  text(student.postalCode || '', tntHeaderCells.postalCode)
  text(relation === 'father' ? parentName : '', tntHeaderCells.father)
  text(relation === 'mother' ? parentName : '', tntHeaderCells.mother)
  text(!relation || relation === 'other' ? parentName : '', tntHeaderCells.other)
  text(student.email || '', tntHeaderCells.email, 6)
  text(student.homePhone || '', tntHeaderCells.homePhone)
  text(student.parentPhone || '', tntHeaderCells.parentPhone)
  text(student.studentPhone || '', tntHeaderCells.studentPhone)
  drawYmd({
    page,
    font,
    pageHeight: TNT_PAGE_HEIGHT,
    date: registered,
    year: tntHeaderCells.clubYear,
    month: tntHeaderCells.clubMonth,
    day: tntHeaderCells.clubDay,
    size: 7,
  })
  text(student.referrer || '', tntHeaderCells.referrer)
  text(student.futureHope || '', tntHeaderCells.futureHope, 6)
}

function drawBook(
  page: ReturnType<PDFDocument['getPages']>[number],
  font: Awaited<ReturnType<PDFDocument['embedFont']>>,
  student: Student,
  book: TntBookId,
  attendance: Attendance[],
  year?: number,
) {
  const marks = student.achievementMarks
  const meta = TNT_BOOKS.find((item) => item.id === book)
  if (!meta) return

  tntStartCells.forEach((box, index) => {
    if (meta.yearSlot !== 1) return
    drawInCell({
      page,
      font,
      pageHeight: TNT_PAGE_HEIGHT,
      text: markDateText(marks, tntStartKey(meta.track, index + 1)),
      box,
      size: 7,
      align: 'center',
    })
  })

  const grid = tntGridForBook(book)
  for (let row = 1; row <= 8; row += 1) {
    for (let column = 1; column <= 7; column += 1) {
      drawInCell({
        page,
        font,
        pageHeight: TNT_PAGE_HEIGHT,
        text: markDateText(marks, tntDiscoveryKey(book, row, column)),
        box: tntSectionCell(grid, row, column),
        size: 6,
        align: 'center',
      })
    }
    ;(['silver', 'gold'] as const).forEach((kind) => {
      drawInCell({
        page,
        font,
        pageHeight: TNT_PAGE_HEIGHT,
        text: markDateText(marks, tntExtraKey(book, kind, row)),
        box: tntExtraCell(grid, kind, row),
        size: 6,
        align: 'center',
      })
    })
  }

  if (year) {
    const yearText = `${year}`.slice(-2)
    tntAttendanceBlocks(meta.yearSlot).forEach((block) => {
      drawInCell({
        page,
        font,
        pageHeight: TNT_PAGE_HEIGHT,
        text: yearText,
        box: {
          x: block.yearX,
          top: block.yearTop,
          bottom: block.yearTop + 14,
          width: 22,
        },
        size: 8,
        align: 'center',
      })

      const byMonth = new Map<number, Attendance[]>()
      attendance.forEach((record) => {
        if (record.date.getFullYear() !== year) return
        const month = record.date.getMonth() + 1
        const list = byMonth.get(month) || []
        list.push(record)
        byMonth.set(month, list)
      })

      const used = new Map<number, number>()
      block.columns.forEach((column) => {
        const records = (byMonth.get(column.month) || []).sort(
          (left, right) => left.date.getTime() - right.date.getTime(),
        )
        const offset = used.get(column.month) || 0
        const record = records[offset]
        used.set(column.month, offset + 1)
        if (!record) return
        const dateBox = {
          x: column.x,
          top: block.dateTop,
          bottom: block.dateTop + block.rowHeight,
          width: tntColumnWidth,
        }
        const statusBox = {
          x: column.x,
          top: block.statusTop,
          bottom: block.statusTop + block.rowHeight,
          width: tntColumnWidth,
        }
        drawInCell({
          page,
          font,
          pageHeight: TNT_PAGE_HEIGHT,
          text: `${record.date.getDate()}`,
          box: dateBox,
          size: 6,
          align: 'center',
        })
        drawInCell({
          page,
          font,
          pageHeight: TNT_PAGE_HEIGHT,
          text: attendanceSymbol(record),
          box: statusBox,
          size: 7,
          align: 'center',
        })
      })
    })
  }

  const awards = tntAwardPositions(meta.yearSlot)
  if (markText(marks, tntAwardKey(book, 'club')) === '1') {
    drawInCell({
      page,
      font,
      pageHeight: TNT_PAGE_HEIGHT,
      text: 'V',
      box: awards.club,
      size: 9,
      align: 'center',
    })
  }
  if (markText(marks, tntAwardKey(book, 'sunday')) === '1') {
    drawInCell({
      page,
      font,
      pageHeight: TNT_PAGE_HEIGHT,
      text: 'V',
      box: awards.sunday,
      size: 9,
      align: 'center',
    })
  }
  const done = parseMarkDate(marks?.[tntAwardKey(book, 'done')])
  if (done) {
    drawInCell({
      page,
      font,
      pageHeight: TNT_PAGE_HEIGHT,
      text: `${done.getFullYear()}`,
      box: awards.year,
      size: 7,
      align: 'center',
    })
    drawInCell({
      page,
      font,
      pageHeight: TNT_PAGE_HEIGHT,
      text: `${done.getMonth() + 1}`,
      box: awards.month,
      size: 8,
      align: 'center',
    })
    drawInCell({
      page,
      font,
      pageHeight: TNT_PAGE_HEIGHT,
      text: `${done.getDate()}`,
      box: awards.day,
      size: 8,
      align: 'center',
    })
  }
}

export async function fillTntAchievementCard(
  template: ArrayBuffer,
  fontBytes: ArrayBuffer,
  tntLogoBytes: ArrayBuffer,
  churchLogoBytes: ArrayBuffer,
  { student, attendance, years }: FillTntAchievementCardParams,
) {
  const pdfDoc = await PDFDocument.load(template)
  pdfDoc.registerFontkit(fontkit)
  const font = await pdfDoc.embedFont(fontBytes)
  const tntLogo = await pdfDoc.embedPng(tntLogoBytes)
  const churchLogo = await pdfDoc.embedPng(churchLogoBytes)
  const pages = pdfDoc.getPages()

  pages.forEach((page) => {
    drawTntAchievementCardHeader(page, font, tntLogo, churchLogo)
    drawHeader(page, font, student)
  })

  TNT_BOOKS.forEach((book) => {
    const page = pages[tntPageIndex(book.track)]
    if (!page) return
    drawBook(page, font, student, book.id, attendance, years?.[book.id])
  })

  return pdfDoc.save()
}
