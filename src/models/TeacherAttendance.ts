export enum TeacherAttendanceStatus {
  PRESENT = 'present',
  LATE = 'late',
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

export function isTeacherAttended(status: TeacherAttendanceStatus | undefined) {
  return (
    status === TeacherAttendanceStatus.PRESENT ||
    status === TeacherAttendanceStatus.LATE
  )
}

export function teacherAttendanceLabel(
  status: TeacherAttendanceStatus | undefined,
) {
  if (status === TeacherAttendanceStatus.PRESENT) return '출석'
  if (status === TeacherAttendanceStatus.LATE) return '지각'
  if (status === TeacherAttendanceStatus.ABSENT) return '결석'
  return '미체크'
}
