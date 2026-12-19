import { AttendanceStatus, type Attendance } from '../models/Attendance'
import {
  TeacherAttendanceStatus,
  isTeacherAttended,
  type TeacherAttendance,
} from '../models/TeacherAttendance'
import type { Semester } from '../models/Semester'
import { attendanceDateKey, isDateInRange } from './attendanceDate'

export interface SemesterRange {
  startDate: string
  endDate: string
}

export interface StudentSemesterAttendance {
  studentId: string
  present: number
  absent: number
  meetings: number
  rate: number | null
}

export interface TeacherSemesterAttendance {
  teacherId: string
  present: number
  late: number
  absent: number
  attended: number
  meetings: number
  rate: number | null
}

export function formatAttendanceRate(rate: number | null) {
  if (rate === null) return '-'
  return `${Math.round(rate)}%`
}

export function attendanceRateValue(attended: number, meetings: number) {
  if (meetings <= 0) return null
  return (attended / meetings) * 100
}

export function averageAttendanceRate(rates: Array<number | null>) {
  const values = rates.filter((rate): rate is number => rate !== null)
  if (values.length === 0) return null
  return values.reduce((sum, rate) => sum + rate, 0) / values.length
}

export function filterBySemester<T extends { date: Date | string }>(
  records: T[],
  semester: SemesterRange | null,
) {
  if (!semester) return records
  return records.filter((record) =>
    isDateInRange(
      attendanceDateKey(record.date),
      semester.startDate,
      semester.endDate,
    ),
  )
}

export function uniqueMeetingDates(
  records: Array<{ date: Date | string }>,
  semester?: SemesterRange | null,
) {
  const dates = new Set<string>()
  for (const record of records) {
    const key = attendanceDateKey(record.date)
    if (!key) continue
    if (
      semester &&
      !isDateInRange(key, semester.startDate, semester.endDate)
    ) {
      continue
    }
    dates.add(key)
  }
  return [...dates].sort()
}

export function studentSemesterAttendance(
  studentId: string,
  records: Attendance[],
  semester: SemesterRange | null,
): StudentSemesterAttendance {
  const scoped = filterBySemester(records, semester)
  const meetings = uniqueMeetingDates(scoped).length
  const presentDates = new Set<string>()
  const absentDates = new Set<string>()

  for (const record of scoped) {
    if (record.studentId !== studentId) continue
    const key = attendanceDateKey(record.date)
    if (record.status === AttendanceStatus.PRESENT) presentDates.add(key)
    if (record.status === AttendanceStatus.ABSENT) absentDates.add(key)
  }

  const present = presentDates.size
  return {
    studentId,
    present,
    absent: meetings > 0 ? meetings - present : absentDates.size,
    meetings,
    rate: attendanceRateValue(present, meetings),
  }
}

export function teacherSemesterAttendance(
  teacherId: string,
  records: TeacherAttendance[],
  semester: SemesterRange | null,
): TeacherSemesterAttendance {
  const scoped = filterBySemester(records, semester)
  const meetings = uniqueMeetingDates(scoped).length
  let present = 0
  let late = 0
  let absent = 0

  const seen = new Set<string>()
  for (const record of scoped) {
    if (record.teacherId !== teacherId) continue
    const key = `${record.teacherId}:${attendanceDateKey(record.date)}`
    if (seen.has(key)) continue
    seen.add(key)
    if (record.status === TeacherAttendanceStatus.PRESENT) present += 1
    else if (record.status === TeacherAttendanceStatus.LATE) late += 1
    else if (record.status === TeacherAttendanceStatus.ABSENT) absent += 1
  }

  const attended = present + late
  return {
    teacherId,
    present,
    late,
    absent: meetings > 0 ? Math.max(meetings - attended, absent) : absent,
    attended,
    meetings,
    rate: attendanceRateValue(attended, meetings),
  }
}

export function isCurrentSemester(
  semester: Semester,
  today: string,
) {
  return (
    semester.isActive !== false &&
    semester.startDate <= today &&
    today <= semester.endDate
  )
}

export function pickCurrentSemester(semesters: Semester[], today: string) {
  const current = semesters
    .filter((semester) => isCurrentSemester(semester, today))
    .sort((left, right) => right.startDate.localeCompare(left.startDate))
  return current[0] ?? null
}

export function sortSemesters(semesters: Semester[]) {
  return [...semesters].sort((left, right) => {
    if (left.startDate !== right.startDate) {
      return right.startDate.localeCompare(left.startDate)
    }
    return left.name.localeCompare(right.name, 'ko')
  })
}

export { isTeacherAttended }
