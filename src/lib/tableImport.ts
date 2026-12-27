/**
 * 표 붙여넣기·CSV 파일 공통 처리.
 * 학생·선생님 일괄 등록이 함께 쓰도록 특정 도메인(학생 필드 등)은 알지 못한다.
 */

export type TableDelimiter = '\t' | ',' | ';'

export interface ParsedTable {
  delimiter: TableDelimiter
  /** 빈 줄을 뺀 행. 각 행은 셀 문자열 배열이다. */
  rows: string[][]
  /** rows[i]가 원본 텍스트에서 시작한 줄 번호(1부터). 따옴표 안 줄바꿈이 있으면 행 번호와 다르다. */
  lineNumbers: number[]
}

const DELIMITERS: TableDelimiter[] = ['\t', ',', ';']

export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

/** 첫 줄(따옴표 밖)에서 가장 많이 나온 구분자를 고른다. 없으면 쉼표. */
export function detectDelimiter(text: string): TableDelimiter {
  const source = stripBom(text)
  const counts: Record<TableDelimiter, number> = { '\t': 0, ',': 0, ';': 0 }
  let inQuotes = false
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (char === '"') {
      inQuotes = !inQuotes
      continue
    }
    if (!inQuotes && (char === '\n' || char === '\r')) {
      if (counts['\t'] || counts[','] || counts[';']) break
      continue
    }
    if (!inQuotes && (char === '\t' || char === ',' || char === ';')) {
      counts[char] += 1
    }
  }
  let best: TableDelimiter = ','
  for (const delimiter of DELIMITERS) {
    if (counts[delimiter] > counts[best]) best = delimiter
  }
  return best
}

/**
 * RFC 4180 방식으로 구분 텍스트를 읽는다.
 * 따옴표로 감싼 셀 안의 구분자·줄바꿈·"" 이스케이프를 처리하고, 모든 셀이 빈 줄은 버린다.
 */
export function parseDelimitedText(
  text: string,
  delimiter: TableDelimiter = detectDelimiter(text),
): ParsedTable {
  const source = stripBom(text).replace(/\r\n?/g, '\n')
  const rows: string[][] = []
  const lineNumbers: number[] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  let line = 1
  let rowStartLine = 1
  let cellStarted = false

  const endCell = () => {
    row.push(cell)
    cell = ''
    cellStarted = false
  }
  const endRow = () => {
    endCell()
    if (row.some((value) => value.trim() !== '')) {
      rows.push(row.map((value) => value.trim()))
      lineNumbers.push(rowStartLine)
    }
    row = []
  }

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        if (char === '\n') line += 1
        cell += char
      }
      continue
    }
    if (char === '"' && !cellStarted && cell === '') {
      inQuotes = true
      cellStarted = true
      continue
    }
    if (char === delimiter) {
      endCell()
      continue
    }
    if (char === '\n') {
      endRow()
      line += 1
      rowStartLine = line
      continue
    }
    cell += char
    cellStarted = true
  }
  if (cell !== '' || row.length > 0) endRow()

  return { delimiter, rows, lineNumbers }
}

/** 머리글 비교용. 공백·괄호·기호를 빼고 소문자로 맞춘다. */
export function normalizeHeader(value: string): string {
  return stripBom(value)
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[\s_*\-.:：·/]/g, '')
}

export interface ColumnField<K extends string> {
  key: K
  label: string
  required?: boolean
  aliases: string[]
}

/** 열 하나의 매핑. 필드 키, 또는 쓰지 않는 열이면 null. */
export type ColumnMapping<K extends string> = Array<K | null>

export interface HeaderDetection<K extends string> {
  hasHeader: boolean
  mapping: ColumnMapping<K>
}

function aliasIndex<K extends string>(fields: ColumnField<K>[]): Map<string, K> {
  const index = new Map<string, K>()
  fields.forEach((field) => {
    ;[field.label, field.key, ...field.aliases].forEach((alias) => {
      const normalized = normalizeHeader(alias)
      if (normalized && !index.has(normalized)) index.set(normalized, field.key)
    })
  })
  return index
}

/** 한 줄을 머리글로 보고 열마다 필드를 찾는다. 같은 필드가 두 번 나오면 앞 열만 쓴다. */
export function mapHeaderRow<K extends string>(
  headerRow: string[],
  fields: ColumnField<K>[],
): ColumnMapping<K> {
  const index = aliasIndex(fields)
  const used = new Set<K>()
  return headerRow.map((cell) => {
    const key = index.get(normalizeHeader(cell))
    if (!key || used.has(key)) return null
    used.add(key)
    return key
  })
}

/**
 * 첫 줄이 머리글인지 판단한다. 알려진 머리글이 2개 이상이거나,
 * 필수 머리글이 하나라도 있으면 머리글로 본다.
 */
export function detectHeader<K extends string>(
  rows: string[][],
  fields: ColumnField<K>[],
): HeaderDetection<K> {
  const first = rows[0]
  if (!first) return { hasHeader: false, mapping: [] }
  const mapping = mapHeaderRow(first, fields)
  const matched = mapping.filter((key) => key !== null)
  const requiredKeys = fields.filter((field) => field.required).map((field) => field.key)
  const hasRequired = matched.some((key) => requiredKeys.includes(key as K))
  const hasHeader = matched.length >= 2 || hasRequired
  return {
    hasHeader,
    mapping: hasHeader ? mapping : positionalMapping(first.length, fields),
  }
}

/** 머리글이 없을 때 필드 정의 순서대로 열을 맞춘다. */
export function positionalMapping<K extends string>(
  columnCount: number,
  fields: ColumnField<K>[],
): ColumnMapping<K> {
  return Array.from({ length: columnCount }, (_, index) => fields[index]?.key ?? null)
}

/** 한 열을 다른 필드로 바꾸면, 같은 필드를 쓰던 다른 열은 비운다. */
export function setColumnMapping<K extends string>(
  mapping: ColumnMapping<K>,
  columnIndex: number,
  key: K | null,
): ColumnMapping<K> {
  return mapping.map((current, index) => {
    if (index === columnIndex) return key
    if (key !== null && current === key) return null
    return current
  })
}

export function missingRequiredFields<K extends string>(
  mapping: ColumnMapping<K>,
  fields: ColumnField<K>[],
): ColumnField<K>[] {
  return fields.filter((field) => field.required && !mapping.includes(field.key))
}

/** 매핑에 따라 한 행을 필드별 값으로 바꾼다. */
export function readMappedRow<K extends string>(
  row: string[],
  mapping: ColumnMapping<K>,
): Partial<Record<K, string>> {
  const result: Partial<Record<K, string>> = {}
  mapping.forEach((key, index) => {
    if (!key) return
    result[key] = (row[index] ?? '').trim()
  })
  return result
}

function escapeCsvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** 엑셀에서 한글이 깨지지 않도록 UTF-8 BOM을 붙인 CSV를 만든다. */
export function buildCsv(rows: string[][], options: { bom?: boolean } = { bom: true }): string {
  const body = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
  return `${options.bom === false ? '' : '\uFEFF'}${body}\r\n`
}

/** 업로드한 파일을 읽는다. UTF-8로 깨지면 엑셀 한글 CSV(CP949)로 다시 읽는다. */
export function decodeTableFile(buffer: ArrayBuffer): string {
  const utf8 = new TextDecoder('utf-8').decode(buffer)
  if (!utf8.includes('\uFFFD')) return stripBom(utf8)
  try {
    return stripBom(new TextDecoder('euc-kr').decode(buffer))
  } catch {
    return stripBom(utf8)
  }
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
