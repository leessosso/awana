import type { TeacherTeam } from '../models/User'

/** 학생 팀과 담당 선생님을 계산할 때 필요한 학생 필드만 받는다. */
export interface StudentTeamSource {
  team?: TeacherTeam
  assignedTeacherId?: string
  tempAssignedTeacherId?: string
  tempAssignedUntil?: Date | string
}

export interface TeacherTeamSource {
  uid: string
  team?: TeacherTeam
}

/**
 * 지금 이 학생을 맡은 선생님.
 * 임시 담당이 있고 종료일이 지나지 않았으면 임시 담당이 우선이다.
 * 학생 카드와 출석 화면이 쓰던 기준과 같다.
 */
export function getCurrentTeacherId(
  student: StudentTeamSource,
  now = new Date(),
): string | undefined {
  if (student.tempAssignedTeacherId && student.tempAssignedUntil) {
    const tempUntil =
      student.tempAssignedUntil instanceof Date
        ? student.tempAssignedUntil
        : new Date(student.tempAssignedUntil)
    if (!Number.isNaN(tempUntil.getTime()) && tempUntil >= now) {
      return student.tempAssignedTeacherId
    }
  }
  return student.assignedTeacherId
}

/**
 * 화면에 보여줄 학생의 팀.
 * 학생 문서에 팀이 있으면 그 값을 쓰고, 없으면 현재 담당 선생님의 팀을 쓴다.
 */
export function resolveStudentTeam(
  student: StudentTeamSource,
  teachers: readonly TeacherTeamSource[],
  now = new Date(),
): TeacherTeam | undefined {
  if (student.team) return student.team
  const teacherId = getCurrentTeacherId(student, now)
  if (!teacherId) return undefined
  return teachers.find((teacher) => teacher.uid === teacherId)?.team
}

/**
 * 학생 목록 조회와 같은 임시 담당 기준.
 * 종료일이 없으면 임시 담당이 유효하고, 종료일이 지났거나 날짜가 아니면 끝난다.
 */
export function hasActiveTempAssignment(
  student: StudentTeamSource,
  now = new Date(),
): boolean {
  if (!student.tempAssignedTeacherId) return false
  if (!student.tempAssignedUntil) return true
  const tempUntil =
    student.tempAssignedUntil instanceof Date
      ? student.tempAssignedUntil
      : new Date(student.tempAssignedUntil)
  if (Number.isNaN(tempUntil.getTime())) return false
  return tempUntil >= now
}

/**
 * getStudents(teacherId)가 돌려주는 범위와 같다.
 * 임시 담당이 다른 선생님에게 있으면 원래 담당 목록에서는 빠진다.
 */
export function studentMatchesTeacherScope(
  student: StudentTeamSource,
  teacherId: string,
  now = new Date(),
): boolean {
  if (!teacherId) return false
  const activeTemp = hasActiveTempAssignment(student, now)
  if (activeTemp && student.tempAssignedTeacherId === teacherId) return true
  return (
    student.assignedTeacherId === teacherId &&
    !(activeTemp && student.tempAssignedTeacherId !== teacherId)
  )
}

/** 원래 담당이거나 임시 담당 아이디가 이 선생님이면 담당으로 본다. */
export function isAssignedToTeacher(
  student: Pick<StudentTeamSource, 'assignedTeacherId' | 'tempAssignedTeacherId'>,
  teacherId: string,
): boolean {
  if (!teacherId) return false
  return (
    student.assignedTeacherId === teacherId ||
    student.tempAssignedTeacherId === teacherId
  )
}
