export enum TeacherAttendanceStatus {
  PRESENT = 'present',
  ABSENT = 'absent',
}

export interface TeacherAttendance {
  id: string
  teacherId: string
  teacherName: string
  date: string
  status: TeacherAttendanceStatus
  notes?: string
  checkedBy: string
  createdAt: Date
  updatedAt?: Date
}

export interface TeacherAttendanceInput {
  teacherId: string
  teacherName: string
  date: string
  status: TeacherAttendanceStatus
  notes?: string
}

export function teacherAttendanceDocId(date: string, teacherId: string) {
  return `${date}_${teacherId}`
}

/** 예전 문서의 late는 출석으로 읽는다. 결석만 결석으로 남긴다. */
export function normalizeTeacherAttendanceStatus(
  status: unknown,
): TeacherAttendanceStatus {
  if (status === TeacherAttendanceStatus.ABSENT) {
    return TeacherAttendanceStatus.ABSENT
  }
  return TeacherAttendanceStatus.PRESENT
}

export function isTeacherAttended(status: unknown) {
  if (status == null || status === '') return false
  return (
    normalizeTeacherAttendanceStatus(status) === TeacherAttendanceStatus.PRESENT
  )
}

export function teacherAttendanceLabel(
  status: TeacherAttendanceStatus | undefined,
) {
  if (status === TeacherAttendanceStatus.PRESENT) return '출석'
  if (status === TeacherAttendanceStatus.ABSENT) return '결석'
  return '미체크'
}
