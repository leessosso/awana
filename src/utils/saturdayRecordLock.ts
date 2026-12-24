import type { User } from '../models/User'
import { koreanDateKey } from './date'
import { isAccountActive, isChurchManager, isTeacher } from './permissions'

/** 화면과 서버 규칙이 같이 쓰는 안내. 한국 시간 토요일 당일만 연다. */
export const SATURDAY_RECORD_LOCK_MESSAGE =
  '한국 시간 토요일 당일에만 수정할 수 있습니다.'

const KST_OFFSET_MS = 9 * 60 * 60 * 1000

/** UTC+9로 옮긴 뒤 UTC 요일을 읽는다. 0=일 … 6=토. */
export function koreanWeekday(now = new Date()): number {
  return new Date(now.getTime() + KST_OFFSET_MS).getUTCDay()
}

export function isKoreanSaturday(now = new Date()): boolean {
  return koreanWeekday(now) === 6
}

/** 기록 시각을 한국 날짜 YYYY-MM-DD로 맞춘다. Timestamp를 Date로 바꾼 값에도 쓴다. */
export function recordKoreanDateKey(value: Date | string): string {
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return ''
    return koreanDateKey(parsed)
  }
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) return ''
  return koreanDateKey(value)
}

/**
 * 토요일 모임 기록을 고칠 수 있는지.
 * 임원·운영 선생님·관리자는 날짜와 관계없이 되고,
 * 일반 선생님은 한국 시간 토요일 당일이면서 기록 날짜가 오늘일 때만 된다.
 */
export function canEditSaturdayRecord(
  user: User | null,
  recordDate: string,
  now = new Date(),
): boolean {
  if (!isAccountActive(user) || !user) return false
  if (isChurchManager(user)) return true
  if (!isTeacher(user)) return false
  return isKoreanSaturday(now) && recordDate === koreanDateKey(now)
}

/** 오늘 새로 쓰는 진도·성취 칸. 기록 날짜를 오늘로 본다. */
export function canEditSaturdayRecordNow(
  user: User | null,
  now = new Date(),
): boolean {
  return canEditSaturdayRecord(user, koreanDateKey(now), now)
}

function isDateMark(value: string | null | undefined): boolean {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

/**
 * 성취기록 칸을 고칠 수 있는지.
 * 지난 날짜가 찍힌 칸은 그대로 두고, 새로 찍는 날짜도 오늘만 허용한다.
 * 교사 이름·연도·출석상처럼 날짜가 아닌 값은 토요일 당일에만 고친다.
 */
export function canChangeSaturdayMark(
  user: User | null,
  previousValue: string | null | undefined,
  nextValue: string | null | undefined,
  now = new Date(),
): boolean {
  if (!isAccountActive(user) || !user) return false
  if (isChurchManager(user)) return true
  if (!isTeacher(user)) return false
  if (!isKoreanSaturday(now)) return false
  const today = koreanDateKey(now)
  if (isDateMark(previousValue) && previousValue !== today) return false
  if (isDateMark(nextValue) && nextValue !== today) return false
  return true
}
