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
  CHURCH_MANAGER = 3, // 활성 관리자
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
  if (isAdmin(user)) return PermissionLevel.CHURCH_MANAGER

  switch (user?.position) {
    case TeacherPosition.OPERATIONS_TEACHER:
      // 운영 선생님은 직책 분류일 뿐이고, 권한은 담임 선생님과 같다.
      return PermissionLevel.HEAD_TEACHER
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

/**
 * 교회 관리자급.
 * 활성 계정이고, 관리자이거나 임원 직책이 있다.
 * 운영 선생님은 담임 선생님과 같은 권한이라 포함하지 않는다.
 * 다만 운영 선생님이 임원 직책이나 관리자 권한을 함께 가지면 그 권한으로 포함된다.
 * 학부모는 플래그가 있어도 포함하지 않는다.
 */
export function isChurchManager(user: User | null): boolean {
  if (!isAccountActive(user)) return false
  return isAdmin(user) || isOfficer(user)
}

export function canReviewParentLinks(user: User | null): boolean {
  return isChurchManager(user)
}

/** 소식 작성·수정·삭제·고정. 읽기는 활성 계정이면 된다. */
export function canManageNews(user: User | null): boolean {
  return isChurchManager(user)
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

/** 학생 추가·수정·삭제·임시 배정·이동. 조회는 활성 선생님이면 된다. */
export function canManageStudents(user: User | null): boolean {
  return isChurchManager(user)
}

/** 학생·선생님 프로필 사진 업로드·변경·삭제. 일반 선생님과 학부모는 불가. */
export function canManageProfilePhotos(user: User | null): boolean {
  return isChurchManager(user)
}

/** 학생 프로필 사진 조회. 교직원은 전체, 학부모는 승인된 자녀만. */
export function canReadStudentPhoto(
  user: User | null,
  studentId: string,
): boolean {
  if (!isAccountActive(user) || !user || !studentId) return false
  if (isTeacher(user)) return true
  return isParent(user) && (user.linkedStudentIds || []).includes(studentId)
}

/** 선생님 프로필 사진 조회. 활성 교직원만. 학부모는 볼 수 없다. */
export function canReadTeacherPhoto(user: User | null): boolean {
  return isAccountActive(user) && isTeacher(user)
}

/** 심방 기록 추가. 활성 선생님이면 담임·보조도 된다. 학부모는 제외한다. */
export function canWriteVisitRecord(user: User | null): boolean {
  return isAccountActive(user) && isTeacher(user)
}

/** 본인 기록은 작성자가, 다른 사람 기록은 교회 관리자급만 고치거나 지운다. */
export function canEditVisitRecord(user: User | null, authorUid: string): boolean {
  if (!canWriteVisitRecord(user) || !user) return false
  return isChurchManager(user) || user.uid === authorUid
}

export function canManageAttendance(user: User | null): boolean {
  return hasPermission(user, PermissionLevel.HEAD_TEACHER)
}

/** 학기 추가·수정·삭제. 조회는 활성 교사와 승인된 학부모. */
export function canManageSemesters(user: User | null): boolean {
  return isChurchManager(user)
}

export function canReadSemesters(user: User | null): boolean {
  if (!isAccountActive(user) || !user) return false
  return isTeacher(user) || isParent(user)
}

/** 선생님 출석 조회. 활성 교사만. 학부모는 볼 수 없다. */
export function canReadTeacherAttendance(user: User | null): boolean {
  return isAccountActive(user) && isTeacher(user)
}

/** 선생님 출석 체크·수정·삭제. 관리자급만. */
export function canManageTeacherAttendance(user: User | null): boolean {
  return isChurchManager(user)
}

export function canManageHandbook(user: User | null): boolean {
  return hasPermission(user, PermissionLevel.HEAD_TEACHER)
}

/** 교회 전체 관리 범위. 관리자급과 같다. */
export function canManageChurchData(user: User | null): boolean {
  return isChurchManager(user)
}

/**
 * 학생 명단을 담당 학생으로 좁히지 않고 교회 전체로 불러온다.
 * 관리자급과, 담당 반이 없는 운영 선생님이다.
 * 운영 선생님은 담임 선생님과 같은 권한이지만 소속 클럽·팀이 없고
 * 담당 학생도 없어서, 담당 기준으로 좁히면 명단이 비어 버린다.
 */
export function canViewAllStudents(user: User | null): boolean {
  if (!isAccountActive(user) || !user) return false
  return canManageChurchData(user) || isOperationsTeacher(user)
}

/** 전체를 보면서 본인 담당만 골라 볼 수 있는 담임·보조. */
export function canNarrowToOwnStudents(user: User | null): boolean {
  return (
    canManageChurchData(user) &&
    (isHeadTeacher(user) || isAssistantTeacher(user))
  )
}

/** 사용자 목록, 활성 상태, 선생님 추가. 관리자 권한 부여와 계정 삭제는 아니다. */
export function canManageUsers(user: User | null): boolean {
  return isChurchManager(user)
}

export function canCreateTeacherAccount(user: User | null): boolean {
  return isChurchManager(user)
}

export function canViewReports(user: User | null): boolean {
  return isChurchManager(user)
}

export function getScopedTeacherId(user: User | null): string | undefined {
  if (!user?.uid) return undefined
  if (isAssistantTeacher(user) && user.headTeacherId) {
    return user.headTeacherId
  }
  return user.uid
}

/** 임원 게시판. 운영 선생님은 임원 직책이나 관리자 권한이 있을 때만 들어간다. */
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

/** 소식 수정·삭제·고정. 작성자와 관계없이 관리자급만. */
export function canManageNewsPost(
  user: User | null,
  authorId: string,
): boolean {
  void authorId
  return canManageNews(user)
}

export function canAssignAdmin(actor: User | null, target: User): boolean {
  if (!isAccountActive(actor) || !actor || !isAdmin(actor)) return false
  if (actor.uid === target.uid) return false
  if (isParent(target)) return false
  return true
}

export function canChangeUserActive(actor: User | null, target: User): boolean {
  if (!isChurchManager(actor) || !actor) return false
  if (actor.uid === target.uid) return false
  if (isAdmin(actor)) return true
  return !isAdmin(target)
}

/** 비활성 계정 삭제. 활성 관리자만, 본인은 제외, 명시적으로 비활성인 대상만. */
export function canDeleteUser(actor: User | null, target: User): boolean {
  if (!isActiveAdmin(actor) || !actor) return false
  if (actor.uid === target.uid) return false
  return target.isActive === false
}
