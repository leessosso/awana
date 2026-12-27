import { Club } from '../constants'
import type { TeacherTeam, User } from '../models/User'
import { koreanDateKey } from '../utils/date'
import {
  buildCsv,
  detectHeader,
  mapHeaderRow,
  parseDelimitedText,
  positionalMapping,
  readMappedRow,
  type ColumnField,
  type ColumnMapping,
  type ParsedTable,
} from './tableImport'

export type StudentImportField =
  | 'name'
  | 'club'
  | 'gender'
  | 'birthDate'
  | 'team'
  | 'assignedTeacher'
  | 'parentName'
  | 'parentPhone'
  | 'address'
  | 'specialNote'

export const STUDENT_IMPORT_FIELDS: ColumnField<StudentImportField>[] = [
  { key: 'name', label: '이름', required: true, aliases: ['학생 이름', '성명', '학생명', 'name', 'student name'] },
  { key: 'club', label: '클럽', required: true, aliases: ['클럽명', '소속 클럽', '프로그램', 'club', 'program'] },
  { key: 'gender', label: '성별', required: true, aliases: ['gender', 'sex'] },
  { key: 'birthDate', label: '생년월일', aliases: ['생일', '출생일', 'birth', 'birthday', 'birth date', 'date of birth'] },
  { key: 'team', label: '팀', aliases: ['팀 이름', '소속 팀', 'team'] },
  {
    key: 'assignedTeacher',
    label: '담당 선생님',
    aliases: ['담당선생님', '담당 교사', '담임', '담임 선생님', '선생님', 'teacher', 'assigned teacher'],
  },
  { key: 'parentName', label: '학부모 이름', aliases: ['학부모명', '보호자 이름', '보호자', 'parent name', 'parent'] },
  {
    key: 'parentPhone',
    label: '학부모 연락처',
    aliases: ['학부모 전화번호', '학부모 휴대폰', '보호자 연락처', '보호자 전화번호', '연락처', '전화번호', 'parent phone'],
  },
  { key: 'address', label: '주소', aliases: ['집 주소', 'address'] },
  { key: 'specialNote', label: '특이사항', aliases: ['특이 사항', '참고사항', '메모', '비고', 'note', 'special note'] },
]

/** 단건 학생 추가(StudentFormDialog)와 같은 클럽별 학년 기본값. */
export const CLUB_TO_GRADE_MAP: Record<Club, number> = {
  [Club.SPARKS]: 2,
  [Club.TNT]: 3,
  [Club.TREK]: 4,
}

export const ADDRESS_LIMIT = 300
export const SPECIAL_NOTE_LIMIT = 4000

export interface StudentImportValues {
  name: string
  club: Club
  grade: number
  gender: 'male' | 'female'
  /** YYYY-MM-DD */
  birthDate?: string
  team?: TeacherTeam
  assignedTeacherId?: string
  parentName?: string
  parentPhone?: string
  address?: string
  specialNote?: string
}

export type StudentImportStatus = 'ready' | 'duplicate' | 'error'

export interface StudentImportRow {
  /** 원본 표의 줄 번호(1부터, 머리글 포함) */
  lineNumber: number
  raw: Partial<Record<StudentImportField, string>>
  values?: StudentImportValues
  errors: string[]
  warnings: string[]
  status: StudentImportStatus
  /** 미리보기 체크박스 기본값 */
  defaultIncluded: boolean
  assignedTeacherName?: string
}

export interface StudentImportTable {
  table: ParsedTable
  hasHeader: boolean
  mapping: ColumnMapping<StudentImportField>
}

function compact(value: string): string {
  return value.toLowerCase().replace(/[\s._-]/g, '')
}

const CLUB_ALIASES: Record<string, Club> = {
  sparks: Club.SPARKS,
  spark: Club.SPARKS,
  스팍스: Club.SPARKS,
  스파크스: Club.SPARKS,
  스팍스클럽: Club.SPARKS,
  't&t': Club.TNT,
  tnt: Club.TNT,
  't&t클럽': Club.TNT,
  tandt: Club.TNT,
  티앤티: Club.TNT,
  티엔티: Club.TNT,
  티앤티클럽: Club.TNT,
  trek: Club.TREK,
  treck: Club.TREK,
  트렉: Club.TREK,
  트랙: Club.TREK,
  트레크: Club.TREK,
  트렉클럽: Club.TREK,
}

export function normalizeClub(value: string): Club | undefined {
  const key = compact(value).replace(/클럽$/, (match) => match)
  return CLUB_ALIASES[key] ?? CLUB_ALIASES[key.replace(/클럽$/, '')]
}

const GENDER_ALIASES: Record<string, 'male' | 'female'> = {
  male: 'male',
  m: 'male',
  남: 'male',
  남자: 'male',
  남성: 'male',
  남아: 'male',
  boy: 'male',
  female: 'female',
  f: 'female',
  여: 'female',
  여자: 'female',
  여성: 'female',
  여아: 'female',
  girl: 'female',
}

export function normalizeGender(value: string): 'male' | 'female' | undefined {
  return GENDER_ALIASES[compact(value)]
}

const TEAM_ALIASES: Record<string, TeacherTeam> = {
  red: 'red',
  빨강: 'red',
  빨간색: 'red',
  빨강팀: 'red',
  레드: 'red',
  적색: 'red',
  blue: 'blue',
  파랑: 'blue',
  파란색: 'blue',
  파랑팀: 'blue',
  블루: 'blue',
  청색: 'blue',
  green: 'green',
  초록: 'green',
  초록색: 'green',
  초록팀: 'green',
  녹색: 'green',
  그린: 'green',
  yellow: 'yellow',
  노랑: 'yellow',
  노란색: 'yellow',
  노랑팀: 'yellow',
  옐로우: 'yellow',
  황색: 'yellow',
}

export function normalizeTeam(value: string): TeacherTeam | undefined {
  return TEAM_ALIASES[compact(value)]
}

export type DateNormalization =
  | { ok: true; value?: string }
  | { ok: false; reason: string }

function isRealDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** YYYY-MM-DD, YYYY.MM.DD, YYYY/MM/DD, YYYY년 M월 D일, YYYYMMDD 를 YYYY-MM-DD로 맞춘다. */
export function normalizeBirthDate(value: string): DateNormalization {
  const text = value.trim()
  if (!text) return { ok: true }
  let year: number
  let month: number
  let day: number
  const separated = text.match(/^(\d{4})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})\.?$/)
  const korean = text.match(/^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?$/)
  const digits = text.match(/^(\d{4})(\d{2})(\d{2})$/)
  const match = separated ?? korean ?? digits
  if (match) {
    year = Number(match[1])
    month = Number(match[2])
    day = Number(match[3])
  } else {
    return { ok: false, reason: `생년월일 형식을 알 수 없습니다: ${text}` }
  }
  if (!isRealDate(year, month, day)) {
    return { ok: false, reason: `없는 날짜입니다: ${text}` }
  }
  return { ok: true, value: `${year}-${pad(month)}-${pad(day)}` }
}

/** YYYY-MM-DD를 한국 시간 정오 Date로 바꾼다. 시간대 차이로 하루가 밀리지 않는다. */
export function birthDateToDate(value: string): Date {
  return new Date(`${value}T12:00:00+09:00`)
}

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, '').toLowerCase()
}

export interface TeacherMatch {
  teacherId?: string
  teacherName?: string
  warning?: string
}

/** 같은 클럽의 활성 선생님 중 이름 또는 로그인 아이디가 같은 사람을 찾는다. */
export function matchAssignedTeacher(
  input: string,
  club: Club,
  teachers: User[],
): TeacherMatch {
  const key = normalizeName(input)
  if (!key) return {}
  const active = teachers.filter((teacher) => teacher.isActive !== false)
  const matchesKey = (teacher: User) =>
    normalizeName(teacher.displayName || '') === key ||
    (teacher.loginId ? teacher.loginId.trim().toLowerCase() === input.trim().toLowerCase() : false)
  const sameClub = active.filter((teacher) => teacher.program === club && matchesKey(teacher))
  if (sameClub.length === 1) {
    return { teacherId: sameClub[0].uid, teacherName: sameClub[0].displayName }
  }
  if (sameClub.length > 1) {
    return {
      warning: `담당 선생님 '${input.trim()}' 이름이 같은 클럽에 ${sameClub.length}명 있어 배정하지 않았습니다.`,
    }
  }
  const otherClub = active.filter(matchesKey)
  if (otherClub.length > 0) {
    return {
      warning: `담당 선생님 '${input.trim()}' 은(는) ${club} 클럽 선생님이 아니어서 배정하지 않았습니다.`,
    }
  }
  return { warning: `담당 선생님 '${input.trim()}' 을(를) 찾지 못해 배정하지 않았습니다.` }
}

export interface ExistingStudentKey {
  name: string
  club: string
  birthDate?: Date
}

function existingBirthKey(student: ExistingStudentKey): string | undefined {
  if (!student.birthDate || Number.isNaN(student.birthDate.getTime())) return undefined
  return koreanDateKey(student.birthDate)
}

/** 붙여넣은 표를 읽고 머리글 여부와 열 매핑을 정한다. */
export function readStudentImportTable(text: string): StudentImportTable {
  return readStudentImportParsedTable(parseDelimitedText(text))
}

/** 엑셀 파일처럼 이미 표로 읽은 데이터의 머리글 여부와 열 매핑을 정한다. */
export function readStudentImportParsedTable(table: ParsedTable): StudentImportTable {
  const detected = detectHeader(table.rows, STUDENT_IMPORT_FIELDS)
  return { table, hasHeader: detected.hasHeader, mapping: detected.mapping }
}

export function mappingForHeaderChoice(
  table: ParsedTable,
  hasHeader: boolean,
): ColumnMapping<StudentImportField> {
  if (hasHeader) return mapHeaderRow(table.rows[0] ?? [], STUDENT_IMPORT_FIELDS)
  const columnCount = table.rows.reduce((max, row) => Math.max(max, row.length), 0)
  return positionalMapping(columnCount, STUDENT_IMPORT_FIELDS)
}

export interface BuildRowsInput {
  table: ParsedTable
  hasHeader: boolean
  mapping: ColumnMapping<StudentImportField>
  existingStudents: ExistingStudentKey[]
  teachers: User[]
}

export function buildStudentImportRows(input: BuildRowsInput): StudentImportRow[] {
  const { table, hasHeader, mapping, existingStudents, teachers } = input
  const start = hasHeader ? 1 : 0

  const rows: StudentImportRow[] = table.rows.slice(start).map((cells, offset) => {
    const raw = readMappedRow(cells, mapping)
    const errors: string[] = []
    const warnings: string[] = []
    const lineNumber = table.lineNumbers[start + offset]

    const name = (raw.name ?? '').trim()
    if (!name) errors.push('이름이 비어 있습니다.')

    const clubText = (raw.club ?? '').trim()
    const club = clubText ? normalizeClub(clubText) : undefined
    if (!clubText) errors.push('클럽이 비어 있습니다.')
    else if (!club) errors.push(`클럽을 알 수 없습니다: ${clubText}`)

    const genderText = (raw.gender ?? '').trim()
    const gender = genderText ? normalizeGender(genderText) : undefined
    if (!genderText) errors.push('성별이 비어 있습니다.')
    else if (!gender) errors.push(`성별을 알 수 없습니다: ${genderText}`)

    const birth = normalizeBirthDate(raw.birthDate ?? '')
    if (!birth.ok) errors.push(birth.reason)

    const teamText = (raw.team ?? '').trim()
    const team = teamText ? normalizeTeam(teamText) : undefined
    if (teamText && !team) errors.push(`팀을 알 수 없습니다: ${teamText}`)

    const address = (raw.address ?? '').trim()
    if (address.length > ADDRESS_LIMIT) {
      errors.push(`주소는 ${ADDRESS_LIMIT}자 안으로 적어 주세요. (현재 ${address.length}자)`)
    }
    const specialNote = (raw.specialNote ?? '').trim()
    if (specialNote.length > SPECIAL_NOTE_LIMIT) {
      errors.push(`특이사항은 ${SPECIAL_NOTE_LIMIT}자 안으로 적어 주세요. (현재 ${specialNote.length}자)`)
    }

    let teacherMatch: TeacherMatch = {}
    const teacherText = (raw.assignedTeacher ?? '').trim()
    if (teacherText && club) {
      teacherMatch = matchAssignedTeacher(teacherText, club, teachers)
      if (teacherMatch.warning) warnings.push(teacherMatch.warning)
    } else if (teacherText && !club) {
      warnings.push('클럽을 알 수 없어 담당 선생님을 확인하지 못했습니다.')
    }

    const row: StudentImportRow = {
      lineNumber,
      raw,
      errors,
      warnings,
      status: errors.length > 0 ? 'error' : 'ready',
      defaultIncluded: errors.length === 0,
      assignedTeacherName: teacherMatch.teacherName,
    }

    if (errors.length === 0 && club && gender && birth.ok) {
      const parentName = (raw.parentName ?? '').trim()
      const parentPhone = (raw.parentPhone ?? '').trim()
      row.values = {
        name,
        club,
        grade: CLUB_TO_GRADE_MAP[club],
        gender,
        ...(birth.value ? { birthDate: birth.value } : {}),
        ...(team ? { team } : {}),
        ...(teacherMatch.teacherId ? { assignedTeacherId: teacherMatch.teacherId } : {}),
        ...(parentName ? { parentName } : {}),
        ...(parentPhone ? { parentPhone } : {}),
        ...(address ? { address } : {}),
        ...(specialNote ? { specialNote } : {}),
      }
    }
    return row
  })

  markDuplicates(rows, existingStudents)
  return rows
}

/**
 * 중복 기준: 생년월일이 있으면 이름+생년월일, 없으면 이름+클럽.
 * 한쪽만 생년월일이 있으면 이름+클럽으로 비교한다.
 */
function markDuplicates(rows: StudentImportRow[], existingStudents: ExistingStudentKey[]) {
  const existing = existingStudents
    .map((student) => ({
      name: normalizeName(student.name || ''),
      club: student.club,
      birth: existingBirthKey(student),
    }))
    .filter((student) => student.name)

  const candidates = rows
    .map((row, index) => ({ row, index }))
    .filter((item) => item.row.values)

  candidates.forEach(({ row, index }) => {
    const values = row.values!
    const name = normalizeName(values.name)
    const birth = values.birthDate
    const reasons: string[] = []

    const existingHit = existing.some((student) => {
      if (student.name !== name) return false
      if (birth && student.birth) return student.birth === birth
      return student.club === values.club
    })
    if (existingHit) {
      reasons.push(
        birth
          ? '이미 등록된 학생과 이름·생년월일(또는 생년월일 없는 같은 이름·클럽)이 같습니다.'
          : '생년월일이 없어 이미 등록된 같은 클럽의 같은 이름 학생과 비교했습니다.',
      )
    }

    const batchHit = candidates.some(({ row: other, index: otherIndex }) => {
      if (otherIndex === index || !other.values) return false
      if (normalizeName(other.values.name) !== name) return false
      if (birth && other.values.birthDate) return other.values.birthDate === birth
      return other.values.club === values.club
    })
    if (batchHit) reasons.push('붙여넣은 목록 안에 같은 학생이 있습니다.')

    if (reasons.length > 0) {
      row.status = 'duplicate'
      row.defaultIncluded = false
      row.warnings.unshift(`중복 의심: ${reasons.join(' ')}`)
    }
  })
}

export interface StudentImportSummary {
  total: number
  planned: number
  duplicateExcluded: number
  errors: number
  excluded: number
}

export function summarizeStudentImport(
  rows: StudentImportRow[],
  included: Set<number>,
): StudentImportSummary {
  let planned = 0
  let duplicateExcluded = 0
  let errors = 0
  let excluded = 0
  rows.forEach((row, index) => {
    if (row.status === 'error') {
      errors += 1
      return
    }
    if (included.has(index)) {
      planned += 1
      return
    }
    if (row.status === 'duplicate') duplicateExcluded += 1
    else excluded += 1
  })
  return { total: rows.length, planned, duplicateExcluded, errors, excluded }
}

export function defaultIncludedRows(rows: StudentImportRow[]): Set<number> {
  const included = new Set<number>()
  rows.forEach((row, index) => {
    if (row.defaultIncluded) included.add(index)
  })
  return included
}

export const STUDENT_IMPORT_TEMPLATE_EXAMPLES: string[][] = [
  ['홍길동', '스팍스', '남', '2018-03-05', '초록', '김선생', '홍부모', '010-1234-5678', '서울시 강서구', ''],
  ['김영희', 'T&T', '여', '2015.07.21', '파랑', '', '', '', '', '땅콩 알레르기'],
]

export function buildStudentImportTemplate(): string {
  return buildCsv([
    STUDENT_IMPORT_FIELDS.map((field) => field.label),
    ...STUDENT_IMPORT_TEMPLATE_EXAMPLES,
  ])
}

/** 엑셀 양식의 열 너비. STUDENT_IMPORT_FIELDS 순서와 같다. */
export const STUDENT_IMPORT_TEMPLATE_COLUMN_WIDTHS = [12, 10, 8, 14, 10, 14, 14, 18, 28, 24]

export function studentImportTemplateRows(): string[][] {
  return [STUDENT_IMPORT_FIELDS.map((field) => field.label), ...STUDENT_IMPORT_TEMPLATE_EXAMPLES]
}

export function studentImportFailureRows(failures: StudentImportFailure[]): string[][] {
  return [
    ['줄 번호', '이름', '실패 사유'],
    ...failures.map((failure) => [String(failure.lineNumber), failure.name, failure.reason]),
  ]
}

export interface StudentImportFailure {
  lineNumber: number
  name: string
  reason: string
}

export function buildStudentImportFailureCsv(failures: StudentImportFailure[]): string {
  return buildCsv([
    ['줄 번호', '이름', '실패 사유'],
    ...failures.map((failure) => [String(failure.lineNumber), failure.name, failure.reason]),
  ])
}

