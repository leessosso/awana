import { rgb, type PDFFont, type PDFPage } from 'pdf-lib'

export const CHURCH_NAME = '등촌교회'

export interface PdfCell {
  x: number
  top: number
  bottom: number
  width: number
}

export function cell(
  x: number,
  top: number,
  width: number,
  height: number,
): PdfCell {
  return { x, top, bottom: top + height, width }
}

export function drawFittedText({
  page,
  font,
  text,
  x,
  y,
  size = 8,
  maxWidth,
  color = rgb(0, 0, 0),
}: {
  page: PDFPage
  font: PDFFont
  text: string
  x: number
  y: number
  size?: number
  maxWidth?: number
  color?: ReturnType<typeof rgb>
}) {
  const value = text.trim()
  if (!value) return

  let fontSize = size
  if (maxWidth) {
    while (fontSize > 4.5 && font.widthOfTextAtSize(value, fontSize) > maxWidth) {
      fontSize -= 0.4
    }
  }

  page.drawText(value, {
    x,
    y,
    size: fontSize,
    font,
    color,
  })
}

export function drawInCell({
  page,
  font,
  pageHeight,
  text,
  box,
  size = 7,
  align = 'left',
  vertical = 'middle',
  color = rgb(0, 0, 0),
  padX = 2,
}: {
  page: PDFPage
  font: PDFFont
  pageHeight: number
  text: string
  box: PdfCell
  size?: number
  align?: 'left' | 'center'
  vertical?: 'middle' | 'lower'
  color?: ReturnType<typeof rgb>
  padX?: number
}) {
  const value = text.trim()
  if (!value) return

  const maxWidth = Math.max(box.width - padX * 2, 8)
  let fontSize = size
  while (fontSize > 4 && font.widthOfTextAtSize(value, fontSize) > maxWidth) {
    fontSize -= 0.3
  }

  const textWidth = font.widthOfTextAtSize(value, fontSize)
  const x =
    align === 'center'
      ? box.x + (box.width - textWidth) / 2
      : box.x + padX

  const height = box.bottom - box.top
  const centerFromTop =
    vertical === 'lower' ? box.top + height * 0.72 : (box.top + box.bottom) / 2
  const y = pageHeight - centerFromTop - fontSize * 0.35

  page.drawText(value, { x, y, size: fontSize, font, color })
}

export function drawEllipseAround({
  page,
  pageHeight,
  x,
  top,
  width,
  height,
}: {
  page: PDFPage
  pageHeight: number
  x: number
  top: number
  width: number
  height: number
}) {
  page.drawEllipse({
    x: x + width / 2,
    y: pageHeight - (top + height / 2),
    xScale: width / 2,
    yScale: height / 2,
    borderColor: rgb(0.1, 0.1, 0.1),
    borderWidth: 0.8,
  })
}

export function formatSlashDate(date?: Date) {
  if (!date || Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}/${month}/${day}`
}

export function drawYmd({
  page,
  font,
  pageHeight,
  date,
  year,
  month,
  day,
  yearDigits = 4,
  size = 7,
}: {
  page: PDFPage
  font: PDFFont
  pageHeight: number
  date?: Date
  year: PdfCell
  month: PdfCell
  day: PdfCell
  yearDigits?: 2 | 4
  size?: number
}) {
  if (!date || Number.isNaN(date.getTime())) return
  const fullYear = `${date.getFullYear()}`
  drawInCell({
    page,
    font,
    pageHeight,
    text: yearDigits === 2 ? fullYear.slice(-2) : fullYear,
    box: year,
    size,
    align: 'center',
  })
  drawInCell({
    page,
    font,
    pageHeight,
    text: `${date.getMonth() + 1}`,
    box: month,
    size,
    align: 'center',
  })
  drawInCell({
    page,
    font,
    pageHeight,
    text: `${date.getDate()}`,
    box: day,
    size,
    align: 'center',
  })
}

export function formatMonthDay(date?: Date) {
  if (!date || Number.isNaN(date.getTime())) return ''
  return `${date.getMonth() + 1}/${date.getDate()}`
}

export function parseMarkDate(value?: string) {
  if (!value) return undefined
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!matched) return undefined
  const date = new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]))
  return Number.isNaN(date.getTime()) ? undefined : date
}

export function markText(marks: Record<string, string> | undefined, key: string) {
  return marks?.[key]?.trim() || ''
}

export function markDateText(
  marks: Record<string, string> | undefined,
  key: string,
) {
  return formatMonthDay(parseMarkDate(marks?.[key]))
}

export function pdfBytesToBlob(bytes: Uint8Array) {
  const arrayBuffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(arrayBuffer).set(bytes)
  return new Blob([arrayBuffer], { type: 'application/pdf' })
}

export function downloadPdf(bytes: Uint8Array, filename: string) {
  const url = URL.createObjectURL(pdfBytesToBlob(bytes))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function achievementCardFilename(studentName: string, clubLabel: string) {
  const safeName = studentName.replace(/[\\/:*?"<>|]/g, '_')
  return `${safeName}_${clubLabel}_성취기록카드.pdf`
}
