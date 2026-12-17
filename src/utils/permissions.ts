import type { User } from '../models/User'
import { OfficerPosition, UserRole, TeacherPosition } from '../models/User'

/**
 * 직책에 따른 데이터 범위.
 * 활성 관리자는 직책과 관계없이 가장 높은 수준이다.
 */
export enum PermissionLevel {
  NONE = 0,
  ASSISTANT = 1, // 보조 선생님
  HEAD_TEACHER = 2, // 담임 선생님
  OPERATIONS_TEACHER = 3, // 운영 선생님, 활성 관리자
}

const OFFICER_POSITIONS = new Set<string>(Object.values(OfficerPosition))

/** 필드가 없으면 활성이다. */
export function isAccountActive(user: User | null): boolean {
  return !!user && user.isActive !== false
}

/**
 * 관리자 권한. isAdmin 플래그 또는 이전 role 'admin' 문서를 읽는다.
 * 학부모는 플래그가 있어도 관리자가 아니다.
 */
export function isAdmin(user: User | null): boolean {
  if (!user || user.role === UserRole.PARENT) return false
  return user.isAdmin === true || user.role === 'admin'
}

export function isActiveAdmin(user: User | null): boolean {
  return isAdmin(user) && isAccountActive(user)
}

/** 선생님 계정. 이전 role admin 문서도 직책이 있는 선생님으로 본다. */
export function isTeacher(user: User | null): boolean {
  if (!user || user.role === UserRole.PARENT) return false
  return user.role === UserRole.TEACHER || user.role === 'admin'
}

export function isParent(user: User | null): boolean {
  return user?.role === UserRole.PARENT
}

export function isOfficer(user: User | null): boolean {
  return Boolean(
    user &&
      !isParent(user) &&
      user.officerPosition &&
      OFFICER_POSITIONS.has(user.officerPosition),
  )
}

export function getPermissionLevel(user: User | null): PermissionLevel {
  if (!isTeacher(user)) return PermissionLevel.NONE
  if (isAdmin(user)) return PermissionLevel.OPERATIONS_TEACHER

  switch (user?.position) {
    case TeacherPosition.OPERATIONS_TEACHER:
      return PermissionLevel.OPERATIONS_TEACHER
    case TeacherPosition.HEAD_TEACHER:
      return PermissionLevel.HEAD_TEACHER
    case TeacherPosition.ASSISTANT:
      return PermissionLevel.ASSISTANT
    default:
      return PermissionLevel.ASSISTANT
  }
}

export function hasPermission(
  user: User | null,
  requiredLevel: PermissionLevel,
): boolean {
  if (!isAccountActive(user)) return false
  return getPermissionLevel(user) >= requiredLevel
}

export function canReviewParentLinks(user: User | null): boolean {
  return hasPermission(user, PermissionLevel.ASSISTANT)
}

/** 소식 작성. 수정·삭제·고정은 canManageNewsPost. */
export function canManageNews(user: User | null): boolean {
  return canReviewParentLinks(user)
}

export function isHeadTeacher(user: User | null): boolean {
  return isTeacher(user) && user?.position === TeacherPosition.HEAD_TEACHER
}

export function isOperationsTeacher(user: User | null): boolean {
  return (
    isTeacher(user) && user?.position === TeacherPosition.OPERATIONS_TEACHER
  )
}

export function isAssistantTeacher(user: User | null): boolean {
  return isTeacher(user) && user?.position === TeacherPosition.ASSISTANT
}

export function canManageStudents(user: User | null): boolean {
  return hasPermission(user, PermissionLevel.ASSISTANT)
}

export function canManageAttendance(user: User | null): boolean {
  return hasPermission(user, PermissionLevel.HEAD_TEACHER)
}

export function canManageHandbook(user: User | null): boolean {
  return hasPermission(user, PermissionLevel.HEAD_TEACHER)
}

/** 교회 전체 조회. 활성 관리자, 운영 선생님, 임원. */
export function canManageChurchData(user: User | null): boolean {
  if (!isAccountActive(user)) return false
  return isAdmin(user) || isOperationsTeacher(user) || isOfficer(user)
}

/** 전체를 보면서 본인 담당만 골라 볼 수 있는 담임·보조. */
export function canNarrowToOwnStudents(user: User | null): boolean {
  return (
    canManageChurchData(user) &&
    (isHeadTeacher(user) || isAssistantTeacher(user))
  )
}

/** 사용자 목록과 활성 상태. 선생님 추가는 canCreateTeacherAccount. */
export function canManageUsers(user: User | null): boolean {
  if (!isAccountActive(user)) return false
  return isAdmin(user) || isOperationsTeacher(user)
}

export function canCreateTeacherAccount(user: User | null): boolean {
  if (!isAccountActive(user)) return false
  return isAdmin(user) || isOfficer(user)
}

export function canViewReports(user: User | null): boolean {
  if (!isAccountActive(user)) return false
  return isAdmin(user) || isOperationsTeacher(user) || isOfficer(user)
}

export function getScopedTeacherId(user: User | null): string | undefined {
  if (!user?.uid) return undefined
  if (isAssistantTeacher(user) && user.headTeacherId) {
    return user.headTeacherId
  }
  return user.uid
}

export function canAccessOfficerBoard(user: User | null): boolean {
  if (!isAccountActive(user) || !user || isParent(user)) return false
  return isAdmin(user) || isOfficer(user)
}

function canModerateBoards(user: User | null): boolean {
  return isAccountActive(user) && (isAdmin(user) || isOfficer(user))
}

export function canManageOfficerPost(
  user: User | null,
  authorId: string,
): boolean {
  if (!isAccountActive(user) || !user) return false
  return canModerateBoards(user) || user.uid === authorId
}

export function canAccessTeacherBoard(user: User | null): boolean {
  if (!isAccountActive(user) || !user || isParent(user)) return false
  return isAdmin(user) || isTeacher(user) || isOfficer(user)
}

export function canManageTeacherPost(
  user: User | null,
  authorId: string,
): boolean {
  if (!canAccessTeacherBoard(user) || !user) return false
  return canModerateBoards(user) || user.uid === authorId
}

/** 소식 수정·삭제·고정. 작성자와 관리자, 임원. */
export function canManageNewsPost(
  user: User | null,
  authorId: string,
): boolean {
  if (!isAccountActive(user) || !user) return false
  if (!(canModerateBoards(user) || user.uid === authorId)) return false
  return canManageNews(user) || isAdmin(user) || isOfficer(user)
}

export function canAssignAdmin(actor: User | null, target: User): boolean {
  if (!isAccountActive(actor) || !actor || !isAdmin(actor)) return false
  if (actor.uid === target.uid) return false
  if (isParent(target)) return false
  return true
}

export function canChangeUserActive(actor: User | null, target: User): boolean {
  if (!isAccountActive(actor) || !actor) return false
  if (actor.uid === target.uid) return false
  if (isAdmin(actor)) return true
  return isOperationsTeacher(actor) && !isAdmin(target)
}

/** 비활성 계정 삭제. 활성 관리자만, 본인은 제외, 명시적으로 비활성인 대상만. */
export function canDeleteUser(actor: User | null, target: User): boolean {
  if (!isActiveAdmin(actor) || !actor) return false
  if (actor.uid === target.uid) return false
  return target.isActive === false
}
