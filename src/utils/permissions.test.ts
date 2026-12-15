import { OfficerPosition, TeacherPosition, UserRole, type User } from '../models/User'
import {
  PermissionLevel,
  canAccessOfficerBoard,
  canAccessTeacherBoard,
  canChangeUserActive,
  canCreateTeacherAccount,
  canManageChurchData,
  canManageNewsPost,
  canManageOfficerPost,
  canManageStudents,
  canManageTeacherPost,
  canManageUsers,
  canViewReports,
  getPermissionLevel,
  getScopedTeacherId,
  hasPermission,
  isAccountActive,
  isActiveAdmin,
  isAdmin,
  isHeadTeacher,
  isOperationsTeacher,
  isTeacher,
} from './permissions'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const now = new Date('2026-12-15T00:00:00.000Z')

function person(partial: Partial<User> & Pick<User, 'uid' | 'role'>): User {
  return {
    email: `${partial.uid}@example.com`,
    displayName: partial.uid,
    createdAt: now,
    ...partial,
  }
}

const legacyValues = [
  ...Object.values(UserRole),
  ...Object.values(TeacherPosition),
]
assert(!legacyValues.includes('leader' as UserRole), 'leader 역할을 제거한다')
assert(
  !legacyValues.includes('club_leader' as TeacherPosition),
  'club_leader 직책을 제거한다',
)
assert(
  !legacyValues.includes('admin_teacher' as TeacherPosition),
  'admin_teacher 별칭을 제거한다',
)
assert(!('LEADER' in UserRole), 'UserRole.LEADER를 제거한다')
assert(!('CLUB_LEADER' in TeacherPosition), 'TeacherPosition.CLUB_LEADER를 제거한다')

const legacyAdmin = person({
  uid: 'legacy-admin',
  role: 'admin',
  position: TeacherPosition.HEAD_TEACHER,
  team: 'red',
})
assert(isAdmin(legacyAdmin), '이전 role admin은 관리자로 읽는다')
assert(isTeacher(legacyAdmin), '이전 role admin도 선생님 계정이다')
assert(isHeadTeacher(legacyAdmin), '관리자여도 담임 직책은 유지된다')
assert(
  getPermissionLevel(legacyAdmin) === PermissionLevel.HEAD_TEACHER,
  '관리자 플래그가 담임 범위를 운영 범위로 올리지 않는다',
)
assert(!canManageChurchData(legacyAdmin), '담임 관리자는 자기 반 범위를 유지한다')
assert(getScopedTeacherId(legacyAdmin) === 'legacy-admin', '담임은 본인 학생 범위다')

const flaggedAdmin = person({
  uid: 'flag-admin',
  role: UserRole.TEACHER,
  position: TeacherPosition.OPERATIONS_TEACHER,
  isAdmin: true,
})
assert(isAdmin(flaggedAdmin), 'isAdmin 플래그가 관리자다')
assert(isOperationsTeacher(flaggedAdmin), '운영 직책은 관리자 여부와 따로 본다')
assert(canManageChurchData(flaggedAdmin), '운영 선생님은 교회 전체 범위를 본다')
assert(canManageUsers(flaggedAdmin), '관리자는 사용자 관리를 한다')

const assistantAdmin = person({
  uid: 'assistant-admin',
  role: UserRole.TEACHER,
  position: TeacherPosition.ASSISTANT,
  headTeacherId: 'legacy-admin',
  isAdmin: true,
})
assert(
  getScopedTeacherId(assistantAdmin) === 'legacy-admin',
  '보조 관리자는 소속 담임 범위를 유지한다',
)
assert(!canManageChurchData(assistantAdmin), '보조 관리자는 교회 전체 조회를 받지 않는다')

const parentWithFlag = person({
  uid: 'parent-flag',
  role: UserRole.PARENT,
  isAdmin: true,
})
assert(!isAdmin(parentWithFlag), '학부모는 관리자 플래그가 있어도 관리자가 아니다')
assert(!canCreateTeacherAccount(parentWithFlag), '학부모는 선생님 계정을 만들지 못한다')

const officer = person({
  uid: 'officer',
  role: UserRole.TEACHER,
  position: TeacherPosition.ASSISTANT,
  officerPosition: OfficerPosition.CLERK,
})
assert(canManageOfficerPost(officer, 'someone-else'), '임원은 다른 임원 글을 관리한다')
assert(canManageTeacherPost(officer, 'someone-else'), '임원은 다른 선생님 글을 관리한다')
assert(canManageNewsPost(officer, 'someone-else'), '임원은 다른 소식을 관리한다')
assert(canAccessOfficerBoard(officer), '임원은 임원 게시판에 들어간다')
assert(canAccessTeacherBoard(officer), '임원은 선생님 게시판에 들어간다')
assert(canManageChurchData(officer), '임원은 운영 수준의 조회 범위를 갖는다')
assert(canViewReports(officer), '임원은 리포트를 본다')
assert(!canManageUsers(officer), '임원 직책만으로는 사용자 관리를 하지 않는다')
assert(canCreateTeacherAccount(officer), '임원은 선생님 계정을 만들 수 있다')

const plainTeacher = person({
  uid: 'teacher',
  role: UserRole.TEACHER,
  position: TeacherPosition.HEAD_TEACHER,
})
assert(
  !canManageOfficerPost(plainTeacher, 'someone-else'),
  '일반 선생님은 다른 임원 글을 고치지 못한다',
)
assert(
  canManageOfficerPost(plainTeacher, 'teacher'),
  '작성자 본인 글은 고칠 수 있다',
)
assert(
  canManageNewsPost(plainTeacher, 'teacher'),
  '작성자 본인 소식은 고칠 수 있다',
)
assert(
  !canManageNewsPost(plainTeacher, 'someone-else'),
  '일반 선생님은 다른 사람 소식을 관리하지 못한다',
)
assert(
  !canCreateTeacherAccount(plainTeacher),
  '직책만 있는 운영 외 선생님은 계정을 만들지 못한다',
)

const operations = person({
  uid: 'ops',
  role: UserRole.TEACHER,
  position: TeacherPosition.OPERATIONS_TEACHER,
})
assert(canManageUsers(operations), '운영 선생님은 사용자 관리를 한다')
assert(
  !canCreateTeacherAccount(operations),
  '임원 직책 없는 운영 선생님은 선생님 계정을 만들지 못한다',
)
assert(
  canChangeUserActive(operations, plainTeacher),
  '운영 선생님은 일반 계정의 활성 상태를 바꾼다',
)
assert(
  !canChangeUserActive(operations, flaggedAdmin),
  '운영 선생님은 관리자 계정의 활성 상태를 바꾸지 못한다',
)
assert(
  !canChangeUserActive(operations, operations),
  '본인 활성 상태는 바꾸지 못한다',
)

const adminTeacher = person({
  uid: 'teacher',
  role: 'admin',
  position: 'admin_teacher' as TeacherPosition,
})
assert(
  !isOperationsTeacher(adminTeacher),
  'admin_teacher 문자열은 운영 선생님으로 치지 않는다',
)
assert(
  getPermissionLevel(adminTeacher) === PermissionLevel.ASSISTANT,
  '알 수 없는 직책은 운영 권한이 아니다',
)

const inactive = person({
  uid: 'inactive',
  role: UserRole.TEACHER,
  position: TeacherPosition.OPERATIONS_TEACHER,
  isAdmin: true,
  officerPosition: OfficerPosition.TREASURER,
  isActive: false,
})
assert(!isAccountActive(inactive), 'isActive false는 비활성이다')
assert(isAdmin(inactive), '비활성이어도 관리자 표시는 남는다')
assert(!isActiveAdmin(inactive), '비활성 관리자는 활성 관리자 수에 넣지 않는다')
assert(!hasPermission(inactive, PermissionLevel.ASSISTANT), '비활성 계정은 권한이 막힌다')
assert(!canManageStudents(inactive), '비활성 계정은 학생 관리를 하지 못한다')
assert(!canAccessTeacherBoard(inactive), '비활성 계정은 게시판에 들어가지 못한다')
assert(!canManageUsers(inactive), '비활성 계정은 사용자 관리를 하지 못한다')
assert(!canCreateTeacherAccount(inactive), '비활성 계정은 선생님 계정을 만들지 못한다')
assert(
  !canManageTeacherPost(inactive, 'inactive'),
  '비활성 작성자도 글을 관리하지 못한다',
)

const missingActive = person({
  uid: 'missing-active',
  role: UserRole.PARENT,
})
assert(isAccountActive(missingActive), 'isActive가 없으면 활성이다')

console.log('permissions ok')
