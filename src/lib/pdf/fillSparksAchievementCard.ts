import { PDFDocument } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { drawSparksAchievementCardHeader } from './achievementCardHeader'
import { AttendanceStatus, type Attendance } from '../../models/Attendance'
import type { Student } from '../../models/Student'
import type { JewelSectionProgress } from '../../models/SparksHandbookProgress'
import {
  formatProgressMonthDay,
  isJewelProgress,
  progressDateByMarkKey,
} from '../sparks/sparksProgressPlan'
import type { SparksAgeBand } from './achievementMarks'
import { SPARKS_ENTRANCE_DATE_KEY, sparksTeacherKey } from './achievementMarks'
import { rgb } from 'pdf-lib'
import {
  CHURCH_NAME,
  drawEllipseAround,
  drawInCell,
  drawYmd,
  markDateText,
  markText,
  parseMarkDate,
  type PdfCell,
} from './pdfDrawing'
import {
  SPARKS_PAGE_HEIGHT,
  SPARKS_WEEK_HEIGHT,
  sparksAttendanceBands,
  sparksAttendanceMonths,
  sparksEntranceDateParts,
  sparksGenderMarks,
  sparksHandbookGrids,
  sparksHeaderCells,
  sparksManualFields,
  getSparksJewelCell,
} from './sparksAchievementCardLayout'
import { SparksHandbook } from '../../models/SparksHandbookProgress'

export interface FillSparksAchievementCardParams {
  student: Student
  progress: JewelSectionProgress[]
  attendance: Attendance[]
  teacherName?: string
  ageBand?: SparksAgeBand
}

function attendanceMark(record: Attendance) {
  const notes = record.notes || ''
  if (notes.includes('휴강')) return '휴'
  if (record.status === AttendanceStatus.ABSENT && notes.includes('연락')) return '△'
  return record.status === AttendanceStatus.PRESENT ? 'O' : 'X'
}

function weekOfMonth(date: Date) {
  return Math.min(Math.ceil(date.getDate() / 7), 5)
}

function drawAttendance(
  page: Parameters<typeof drawInCell>[0]['page'],
  font: Parameters<typeof drawInCell>[0]['font'],
  attendance: Attendance[],
  ageBand: SparksAgeBand,
) {
  const band = sparksAttendanceBands[ageBand]

  sparksAttendanceMonths.forEach((month) => {
    const records = attendance
      .filter((record) => month.months.includes(record.date.getMonth() + 1))
      .sort((left, right) => left.date.getTime() - right.date.getTime())

    if (month.months.length > 1) {
      records.slice(0, 5).forEach((record, index) => {
        const box: PdfCell = {
          x: band.x,
          width: band.width,
          top: month.top + index * SPARKS_WEEK_HEIGHT,
          bottom: month.top + (index + 1) * SPARKS_WEEK_HEIGHT,
        }
        drawInCell({
          page,
          font,
          pageHeight: SPARKS_PAGE_HEIGHT,
          text: attendanceMark(record),
          box,
          size: 7,
          align: 'center',
        })
      })
      return
    }

    const latestByWeek = new Map<number, Attendance>()
    records.forEach((record) => {
      const week = weekOfMonth(record.date)
      const existing = latestByWeek.get(week)
      if (!existing || existing.date < record.date) {
        latestByWeek.set(week, record)
      }
    })

    latestByWeek.forEach((record, week) => {
      const box: PdfCell = {
        x: band.x,
        width: band.width,
        top: month.top + (week - 1) * SPARKS_WEEK_HEIGHT,
        bottom: month.top + week * SPARKS_WEEK_HEIGHT,
      }
      drawInCell({
        page,
        font,
        pageHeight: SPARKS_PAGE_HEIGHT,
        text: attendanceMark(record),
        box,
        size: 7,
        align: 'center',
      })
    })
  })
}

export async function fillSparksAchievementCard(
  template: ArrayBuffer,
  fontBytes: ArrayBuffer,
  sparksLogoBytes: ArrayBuffer,
  churchLogoBytes: ArrayBuffer,
  {
    student,
    progress,
    attendance,
    teacherName,
    ageBand,
  }: FillSparksAchievementCardParams,
) {
  const pdfDoc = await PDFDocument.load(template)
  pdfDoc.registerFontkit(fontkit)
  const font = await pdfDoc.embedFont(fontBytes)
  const sparksLogo = await pdfDoc.embedPng(sparksLogoBytes)
  const churchLogo = await pdfDoc.embedPng(churchLogoBytes)
  const page = pdfDoc.getPages()[0]
  if (!page) {
    throw new Error('Sparks 성취기록카드 PDF 페이지를 찾을 수 없습니다.')
  }

  drawSparksAchievementCardHeader(page, font, sparksLogo, churchLogo)

  const marks = student.achievementMarks
  const registered = student.clubRegisteredDate || student.createdAt
  const parentName = student.parentName || ''

  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.name,
    box: sparksHeaderCells.name,
    size: 9,
  })

  const gender = student.gender === 'female' ? sparksGenderMarks.female : sparksGenderMarks.male
  drawEllipseAround({ page, pageHeight: SPARKS_PAGE_HEIGHT, ...gender })

  drawYmd({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    date: student.birthDate,
    year: sparksHeaderCells.birthYear,
    month: sparksHeaderCells.birthMonth,
    day: sparksHeaderCells.birthDay,
    size: 7,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.churchName || CHURCH_NAME,
    box: sparksHeaderCells.church,
    size: 8,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.address || '',
    box: sparksHeaderCells.address,
    size: 7,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.postalCode || '',
    box: sparksHeaderCells.postalCode,
    size: 7,
  })

  const relation = student.parentRelation
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: relation === 'father' ? parentName : '',
    box: sparksHeaderCells.father,
    size: 7,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: relation === 'mother' ? parentName : '',
    box: sparksHeaderCells.mother,
    size: 7,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: !relation || relation === 'other' ? parentName : '',
    box: sparksHeaderCells.other,
    size: 7,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.email || '',
    box: sparksHeaderCells.email,
    size: 6,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.homePhone || '',
    box: sparksHeaderCells.homePhone,
    size: 7,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.parentPhone || '',
    box: sparksHeaderCells.parentPhone,
    size: 7,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.studentPhone || '',
    box: sparksHeaderCells.studentPhone,
    size: 7,
  })
  drawYmd({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    date: registered,
    year: sparksHeaderCells.clubYear,
    month: sparksHeaderCells.clubMonth,
    day: sparksHeaderCells.clubDay,
    size: 7,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.referrer || '',
    box: sparksHeaderCells.referrer,
    size: 7,
  })
  drawInCell({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    text: student.futureHope || '',
    box: sparksHeaderCells.futureHope,
    size: 6,
  })

  if (ageBand) {
    drawAttendance(page, font, attendance, ageBand)
  }

  const progressDates = progressDateByMarkKey(progress)

  progress.filter(isJewelProgress).forEach((item) => {
    const box = getSparksJewelCell(item.handbook, item.jewelType, item.section)
    drawInCell({
      page,
      font,
      pageHeight: SPARKS_PAGE_HEIGHT,
      text: formatProgressMonthDay(item.completedDate),
      box,
      size: 6,
      align: 'center',
      vertical: 'lower',
    })
  })

  drawYmd({
    page,
    font,
    pageHeight: SPARKS_PAGE_HEIGHT,
    date: parseMarkDate(marks?.[SPARKS_ENTRANCE_DATE_KEY]),
    year: sparksEntranceDateParts.year,
    month: sparksEntranceDateParts.month,
    day: sparksEntranceDateParts.day,
    size: 6,
  })

  sparksManualFields.forEach((field) => {
    if (field.key === SPARKS_ENTRANCE_DATE_KEY) return
    const isTeacher = field.key.startsWith('sparks_teacher_')
    const progressDate = progressDates.get(field.key)
    const text = isTeacher
      ? markText(marks, field.key) || teacherName || ''
      : progressDate
        ? formatProgressMonthDay(progressDate)
        : markDateText(marks, field.key)
    if (!text) return
    const isReview = field.group.includes('복습')
    drawInCell({
      page,
      font,
      pageHeight: SPARKS_PAGE_HEIGHT,
      text,
      box: field.box,
      size: field.key.includes('workbook') ? 5 : 6,
      align: 'center',
      vertical:
        isReview || field.group.includes('승급') || field.group.includes('워크북')
          ? 'lower'
          : 'middle',
      color: isReview ? rgb(0.75, 0.05, 0.05) : rgb(0, 0, 0),
    })
  })

  ;[
    SparksHandbook.HANG_GLIDER,
    SparksHandbook.WING_RUNNER,
    SparksHandbook.SKY_STORMER,
  ].forEach((handbook) => {
    if (markText(marks, sparksTeacherKey(handbook)) || !teacherName) return
    drawInCell({
      page,
      font,
      pageHeight: SPARKS_PAGE_HEIGHT,
      text: teacherName,
      box: sparksHandbookGrids[handbook].teacher,
      size: 6,
      align: 'center',
    })
  })

  return pdfDoc.save()
}
