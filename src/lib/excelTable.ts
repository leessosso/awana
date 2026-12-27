/**
 * 엑셀(.xlsx) 파일 읽기·쓰기.
 * 학생 명단처럼 표 형태의 엑셀 파일을 기존 표 붙여넣기 처리(tableImport)와 같은 구조로 바꾼다.
 * 라이브러리는 파일을 올리거나 양식을 내려받을 때만 불러오도록 동적 import를 쓴다.
 */

import type { ParsedTable } from './tableImport'

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** 엑셀 셀 하나의 값. read-excel-file이 돌려주는 값과 같다. */
export type ExcelCellValue = string | number | boolean | Date | null | undefined

export interface ExcelCell {
  value: ExcelCellValue
  /** 셀 표시 형식. 예: 'yyyy-mm-dd', '000-0000-0000' */
  format?: string
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** 엑셀 날짜 셀을 YYYY-MM-DD로 바꾼다. 라이브러리가 UTC 기준으로 날짜를 돌려주므로 UTC 값을 쓴다. */
export function formatExcelDate(date: Date): string {
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

/** 표시 형식에서 숫자 자리(0) 개수를 센다. 따옴표 안 글자와 [조건]은 빼고 센다. */
function zeroPlaceholders(format: string): number {
  const positive = format.split(';')[0] ?? ''
  const cleaned = positive.replace(/"[^"]*"/g, '').replace(/\\./g, '').replace(/\[[^\]]*\]/g, '')
  if (!/^[0#?\s\-().+]*$/.test(cleaned)) return 0
  return (cleaned.match(/0/g) ?? []).length
}

/**
 * 숫자 셀을 문자열로 바꾼다.
 * 전화번호처럼 앞에 0이 붙는 표시 형식(예: 000-0000-0000)이면 그 자리 수만큼 0을 채운다.
 * 형식이 없어도 휴대전화 번호(10으로 시작하는 10자리)는 앞에 0을 붙인다.
 */
export function formatExcelNumber(value: number, format?: string): string {
  if (!Number.isFinite(value)) return ''
  let text = Number.isInteger(value) ? value.toFixed(0) : String(value)
  if (value < 0 || !Number.isInteger(value)) return text
  const zeros = format ? zeroPlaceholders(format) : 0
  if (zeros > text.length && zeros <= 20) {
    text = text.padStart(zeros, '0')
  } else if (zeros === 0 && /^1[016789]\d{8}$/.test(text)) {
    text = `0${text}`
  }
  return text
}

export function excelCellToString(cell: ExcelCell | undefined): string {
  if (!cell) return ''
  const { value, format } = cell
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return formatExcelDate(value)
  if (typeof value === 'number') return formatExcelNumber(value, format)
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  return String(value).trim()
}

/**
 * 엑셀 행을 ParsedTable로 바꾼다.
 * 빈 행은 버리되, 줄 번호는 엑셀 시트의 실제 행 번호를 유지한다.
 */
export function excelRowsToParsedTable(rows: ExcelCell[][]): ParsedTable {
  const parsedRows: string[][] = []
  const lineNumbers: number[] = []
  rows.forEach((row, index) => {
    const cells = row.map((cell) => excelCellToString(cell))
    if (cells.every((value) => value === '')) return
    parsedRows.push(cells)
    lineNumbers.push(index + 1)
  })
  // 모든 행 끝의 빈 칸 중 어느 행에서도 쓰지 않는 열은 잘라 낸다.
  const width = parsedRows.reduce((max, row) => {
    let last = row.length
    while (last > 0 && row[last - 1] === '') last -= 1
    return Math.max(max, last)
  }, 0)
  return {
    delimiter: '\t',
    rows: parsedRows.map((row) => Array.from({ length: width }, (_, index) => row[index] ?? '')),
    lineNumbers,
  }
}

function escapeDelimitedCell(value: string): string {
  return /["\t\r\n]/.test(value) || value !== value.trim() ? `"${value.replace(/"/g, '""')}"` : value
}

/**
 * ParsedTable을 탭으로 구분한 텍스트로 되돌린다.
 * 붙여넣기 칸에 넣어 기존 텍스트 처리 흐름을 그대로 쓰고, 빈 행 자리를 남겨 줄 번호를 지킨다.
 */
export function parsedTableToDelimitedText(table: ParsedTable): string {
  const lines: string[] = []
  table.rows.forEach((row, index) => {
    const lineNumber = table.lineNumbers[index] ?? lines.length + 1
    while (lines.length < lineNumber - 1) lines.push('')
    lines.push(row.map(escapeDelimitedCell).join('\t'))
  })
  return lines.join('\n')
}

function startsWithBytes(buffer: ArrayBuffer, bytes: number[]): boolean {
  if (buffer.byteLength < bytes.length) return false
  const view = new Uint8Array(buffer, 0, bytes.length)
  return bytes.every((byte, index) => view[index] === byte)
}

/** ZIP 서명(PK)으로 .xlsx 파일인지 본다. 확장자가 달라도 내용으로 판단한다. */
export function isXlsxBuffer(buffer: ArrayBuffer): boolean {
  return startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04]) || startsWithBytes(buffer, [0x50, 0x4b, 0x05, 0x06])
}

/** 예전 엑셀 형식(.xls, OLE 복합 문서)인지 본다. */
export function isLegacyXlsBuffer(buffer: ArrayBuffer): boolean {
  return startsWithBytes(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
}

export class ExcelReadError extends Error {}

/** .xlsx 파일의 첫 번째 시트를 읽는다. */
export async function readExcelTable(buffer: ArrayBuffer): Promise<ParsedTable> {
  const { default: readXlsxFile } = await import('read-excel-file/universal')
  let sheets
  try {
    sheets = await readXlsxFile(buffer, { detailed: true })
  } catch {
    throw new ExcelReadError('엑셀 파일을 읽지 못했습니다. 엑셀(.xlsx) 파일인지 확인해 주세요.')
  }
  const first = sheets[0]
  if (!first) return { delimiter: '\t', rows: [], lineNumbers: [] }
  return excelRowsToParsedTable(first.cells as ExcelCell[][])
}

export interface ExcelSheetRows {
  rows: string[][]
  columnWidths?: number[]
  sheetName?: string
}

/** 문자열 표를 .xlsx 파일(Blob)로 만든다. 모든 셀은 글자로 저장해 앞자리 0이 사라지지 않게 한다. */
export async function buildExcelFile(input: ExcelSheetRows): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file/universal')
  const data = input.rows.map((row, rowIndex) =>
    row.map((value) => ({
      value: value === '' ? undefined : value,
      type: String,
      ...(rowIndex === 0 ? { fontWeight: 'bold' as const } : {}),
    })),
  )
  const columns = input.columnWidths?.map((width) => ({ width }))
  return writeXlsxFile(data, {
    sheet: input.sheetName ?? 'Sheet1',
    ...(columns ? { columns } : {}),
  }).toBlob()
}

export function downloadBlobFile(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
