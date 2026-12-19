import { Timestamp } from 'firebase/firestore'

/** 출석 기록 날짜를 YYYY-MM-DD로 맞춘다. 기존 Timestamp 저장 방식과 같다. */
export function attendanceDateKey(value: Date | string | Timestamp): string {
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return ''
    return parsed.toISOString().slice(0, 10)
  }
  const date = value instanceof Timestamp ? value.toDate() : value
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}

export function isDateInRange(
  dateKey: string,
  startDate: string,
  endDate: string,
) {
  return dateKey >= startDate && dateKey <= endDate
}

export function dateFromKey(dateKey: string) {
  return new Date(`${dateKey}T00:00:00.000Z`)
}
