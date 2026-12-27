import { OfficerPosition, TeacherPosition, UserRole, type User } from '../models/User'
import { TeacherAttendanceStatus } from '../models/TeacherAttendance'
import {
  PermissionLevel,
  canAccessOfficerBoard,
  canAccessTeacherBoard,
  canChangeUserActive,
  canCreateTeacherAccount,
  canDeleteUser,
  canManageAttendance,
  canManageSemesters,
  canManageTeacherAttendance,
  canReadSemesters,
  canReadTeacherAttendance,
  canManageChurchData,
  canManageHandbook,
  canManageNews,
  canManageNewsPost,
  canManageOfficerPost,
  canManageStudents,
  canManageProfilePhotos,
  canReadStudentPhoto,
  canReadTeacherPhoto,
  canEditVisitRecord,
  canWriteVisitRecord,
  canManageTeacherPost,
  canManageUsers,
  canNarrowToOwnStudents,
  canReviewParentLinks,
  canViewReports,
  canViewAllStudents,
  getPermissionLevel,
  getScopedTeacherId,
  hasPermission,
  isAccountActive,
  isActiveAdmin,
  isAdmin,
  isChurchManager,
  isHeadTeacher,
  isOfficer,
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
assert(!('LATE' in TeacherAttendanceStatus), '선생님 출석에서 지각 상태를 제거한다')
assert(
  Object.values(TeacherAttendanceStatus).every(
    (status) => status === 'present' || status === 'absent',
  ),
  '선생님 출석 상태는 출석과 결석만 허용한다',
)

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
  getPermissionLevel(legacyAdmin) === PermissionLevel.CHURCH_MANAGER,
  '담임 관리자는 직책과 관계없이 가장 높은 권한이다',
)
assert(isChurchManager(legacyAdmin), '담임 관리자는 관리자급이다')
assert(canManageChurchData(legacyAdmin), '담임 관리자는 교회 전체를 본다')
assert(canManageNews(legacyAdmin), '담임 관리자는 소식을 작성한다')
assert(canManageStudents(legacyAdmin), '담임 관리자는 학생 정보를 바꾼다')
assert(canViewReports(legacyAdmin), '담임 관리자는 리포트를 본다')
assert(canManageUsers(legacyAdmin), '담임 관리자는 사용자 관리를 한다')
assert(canCreateTeacherAccount(legacyAdmin), '담임 관리자는 선생님 계정을 만든다')
assert(canAccessOfficerBoard(legacyAdmin), '담임 관리자는 임원 게시판에 들어간다')
assert(
  canManageOfficerPost(legacyAdmin, 'someone-else'),
  '담임 관리자는 다른 임원 글을 관리한다',
)
assert(
  canManageTeacherPost(legacyAdmin, 'someone-else'),
  '담임 관리자는 다른 선생님 글을 관리한다',
)
assert(
  canManageNewsPost(legacyAdmin, 'someone-else'),
  '담임 관리자는 다른 소식을 관리한다',
)
assert(canManageAttendance(legacyAdmin), '담임 관리자는 출석을 관리한다')
assert(canManageSemesters(legacyAdmin), '담임 관리자는 학기를 관리한다')
assert(canReadSemesters(legacyAdmin), '담임 관리자는 학기를 읽는다')
assert(canManageTeacherAttendance(legacyAdmin), '담임 관리자는 선생님 출석을 관리한다')
assert(canReadTeacherAttendance(legacyAdmin), '담임 관리자는 선생님 출석을 읽는다')
assert(canManageHandbook(legacyAdmin), '담임 관리자는 핸드북을 관리한다')
assert(canReviewParentLinks(legacyAdmin), '담임 관리자는 학부모 연결을 승인한다')
assert(canNarrowToOwnStudents(legacyAdmin), '담임 관리자는 내 담당으로 좁힐 수 있다')
assert(getScopedTeacherId(legacyAdmin) === 'legacy-admin', '담임은 본인 학생 범위다')
assert(
  !canChangeUserActive(legacyAdmin, legacyAdmin),
  '관리자도 본인 활성 상태는 바꾸지 못한다',
)

const flaggedAdmin = person({
  uid: 'flag-admin',
  role: UserRole.TEACHER,
  position: TeacherPosition.OPERATIONS_TEACHER,
  isAdmin: true,
})
assert(isAdmin(flaggedAdmin), 'isAdmin 플래그가 관리자다')
assert(isOperationsTeacher(flaggedAdmin), '운영 직책은 관리자 여부와 따로 본다')
assert(canManageChurchData(flaggedAdmin), '관리자인 운영 선생님은 교회 전체 범위를 본다')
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
assert(canManageChurchData(assistantAdmin), '보조 관리자도 교회 전체를 본다')
assert(canNarrowToOwnStudents(assistantAdmin), '보조 관리자는 내 담당으로 좁힐 수 있다')
assert(canAccessOfficerBoard(assistantAdmin), '보조 관리자는 임원 게시판에 들어간다')
assert(
  canManageOfficerPost(assistantAdmin, 'someone-else'),
  '보조 관리자는 다른 사람 글을 관리한다',
)

const parentWithFlag = person({
  uid: 'parent-flag',
  role: UserRole.PARENT,
  isAdmin: true,
})
const linkedParent = person({
  uid: 'parent-linked',
  role: UserRole.PARENT,
  linkedStudentIds: ['student-1'],
})
assert(!isAdmin(parentWithFlag), '학부모는 관리자 플래그가 있어도 관리자가 아니다')
assert(!canCreateTeacherAccount(parentWithFlag), '학부모는 선생님 계정을 만들지 못한다')
assert(!canManageProfilePhotos(parentWithFlag), '학부모는 프로필 사진을 바꾸지 못한다')
assert(!canReadTeacherPhoto(parentWithFlag), '학부모는 선생님 사진을 보지 못한다')
assert(
  !canReadStudentPhoto(parentWithFlag, 'student-1'),
  '연결되지 않은 학부모는 학생 사진을 보지 못한다',
)
assert(
  canReadStudentPhoto(linkedParent, 'student-1'),
  '승인된 학부모는 본인 자녀 사진을 본다',
)
assert(
  !canReadStudentPhoto(linkedParent, 'student-2'),
  '학부모는 다른 학생 사진을 보지 못한다',
)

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
assert(isChurchManager(officer), '임원은 관리자급이다')
assert(canManageChurchData(officer), '임원은 운영 수준의 조회 범위를 갖는다')
assert(canViewReports(officer), '임원은 리포트를 본다')
assert(canManageUsers(officer), '임원은 사용자 목록과 활성 상태를 관리한다')
assert(canCreateTeacherAccount(officer), '임원은 선생님 계정을 만들 수 있다')
assert(canManageNews(officer), '임원은 소식을 작성한다')
assert(canReviewParentLinks(officer), '임원은 학부모 연결을 승인한다')
assert(canManageSemesters(officer), '임원은 학기를 관리한다')
assert(canManageTeacherAttendance(officer), '임원은 선생님 출석을 관리한다')
assert(canManageProfilePhotos(officer), '임원은 프로필 사진을 바꾼다')
assert(
  !canChangeUserActive(officer, flaggedAdmin),
  '임원은 관리자 계정의 활성 상태를 바꾸지 못한다',
)
assert(
  !canChangeUserActive(officer, officer),
  '임원도 본인 활성 상태는 바꾸지 못한다',
)
assert(canNarrowToOwnStudents(officer), '보조 임원은 내 담당으로 좁힐 수 있다')

const pastor = person({
  uid: 'pastor',
  role: UserRole.TEACHER,
  position: TeacherPosition.HEAD_TEACHER,
  officerPosition: OfficerPosition.PASTOR,
})
assert(isOfficer(pastor), '담당목사/전도사는 임원이다')
assert(canAccessOfficerBoard(pastor), '담당목사는 임원 게시판에 들어간다')
assert(canManageChurchData(pastor), '담당목사는 교회 전체를 본다')
assert(canViewReports(pastor), '담당목사는 리포트를 본다')
assert(canCreateTeacherAccount(pastor), '담당목사는 선생님 계정을 만든다')
assert(!isAdmin(pastor), '임원 직책만으로 관리자가 되지는 않는다')
assert(canManageUsers(pastor), '담당목사는 사용자 목록과 활성 상태를 관리한다')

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
  !canManageNewsPost(plainTeacher, 'teacher'),
  '일반 선생님은 본인이 쓴 소식도 고치지 못한다',
)
assert(
  !canManageNewsPost(plainTeacher, 'someone-else'),
  '일반 선생님은 다른 사람 소식을 관리하지 못한다',
)
assert(!canManageNews(plainTeacher), '일반 선생님은 소식을 작성하지 못한다')
assert(!isChurchManager(plainTeacher), '담임 선생님은 관리자급이 아니다')
assert(!canManageStudents(plainTeacher), '일반 선생님은 학생 정보를 바꾸지 못한다')
assert(!canManageProfilePhotos(plainTeacher), '일반 선생님은 프로필 사진을 바꾸지 못한다')
assert(canReadStudentPhoto(plainTeacher, 'student-1'), '일반 선생님은 학생 사진을 본다')
assert(canReadTeacherPhoto(plainTeacher), '일반 선생님은 선생님 사진을 본다')
assert(!canReviewParentLinks(plainTeacher), '일반 선생님은 학부모 연결을 승인하지 못한다')
assert(!canManageUsers(plainTeacher), '일반 선생님은 사용자 관리를 하지 못한다')
assert(!canManageSemesters(plainTeacher), '일반 선생님은 학기를 바꾸지 못한다')
assert(canReadSemesters(plainTeacher), '일반 선생님은 학기를 읽는다')
assert(!canManageTeacherAttendance(plainTeacher), '일반 선생님은 선생님 출석을 바꾸지 못한다')
assert(canReadTeacherAttendance(plainTeacher), '일반 선생님은 선생님 출석을 읽는다')
assert(
  !canCreateTeacherAccount(plainTeacher),
  '직책만 있는 운영 외 선생님은 계정을 만들지 못한다',
)
assert(
  canChangeUserActive(officer, plainTeacher),
  '임원은 일반 계정의 활성 상태를 바꾼다',
)

const operations = person({
  uid: 'ops',
  role: UserRole.TEACHER,
  position: TeacherPosition.OPERATIONS_TEACHER,
})
assert(isOperationsTeacher(operations), '운영 선생님 직책 분류는 유지한다')
assert(!isChurchManager(operations), '운영 선생님은 교회 관리자급이 아니다')
assert(
  getPermissionLevel(operations) === getPermissionLevel(plainTeacher),
  '운영 선생님은 담임 선생님과 같은 권한 수준이다',
)
assert(
  getPermissionLevel(operations) === PermissionLevel.HEAD_TEACHER,
  '운영 선생님은 기본 선생님 수준이다',
)
assert(!canManageChurchData(operations), '운영 선생님은 교회 전체 관리 범위가 아니다')
assert(canViewAllStudents(operations), '담당 반이 없는 운영 선생님도 학생 명단 전체를 본다')
assert(!canViewAllStudents(plainTeacher), '담임 선생님은 담당 학생 범위를 따른다')
assert(canViewAllStudents(officer), '임원은 학생 명단 전체를 본다')
assert(!canManageUsers(operations), '운영 선생님은 사용자 관리를 하지 못한다')
assert(!canManageNews(operations), '운영 선생님은 소식을 작성하지 못한다')
assert(
  !canManageNewsPost(operations, 'someone-else'),
  '운영 선생님은 소식을 관리하지 못한다',
)
assert(!canReviewParentLinks(operations), '운영 선생님은 학부모 연결을 승인하지 못한다')
assert(!canManageStudents(operations), '운영 선생님은 학생 정보를 바꾸지 못한다')
assert(!canManageProfilePhotos(operations), '운영 선생님은 프로필 사진을 바꾸지 못한다')
assert(!canManageSemesters(operations), '운영 선생님은 학기를 관리하지 못한다')
assert(canReadSemesters(operations), '운영 선생님은 학기를 읽는다')
assert(!canManageTeacherAttendance(operations), '운영 선생님은 선생님 출석을 바꾸지 못한다')
assert(canReadTeacherAttendance(operations), '운영 선생님은 선생님 출석을 읽는다')
assert(!canCreateTeacherAccount(operations), '운영 선생님은 선생님 계정을 만들지 못한다')
assert(!canViewReports(operations), '운영 선생님은 관리자급 리포트를 보지 못한다')
assert(canManageAttendance(operations), '운영 선생님은 학생 출석을 기록한다')
assert(canManageHandbook(operations), '운영 선생님은 핸드북을 기록한다')
assert(canWriteVisitRecord(operations), '운영 선생님은 심방 기록을 쓴다')
assert(
  canEditVisitRecord(operations, operations.uid),
  '운영 선생님은 본인 심방 기록을 고친다',
)
assert(
  !canEditVisitRecord(operations, plainTeacher.uid),
  '운영 선생님은 다른 사람 심방 기록을 고치지 못한다',
)
assert(canAccessTeacherBoard(operations), '운영 선생님은 선생님 게시판에 들어간다')
assert(
  canManageTeacherPost(operations, operations.uid),
  '운영 선생님은 본인 선생님 게시판 글을 관리한다',
)
assert(
  !canManageTeacherPost(operations, plainTeacher.uid),
  '운영 선생님은 다른 사람 선생님 게시판 글을 관리하지 못한다',
)
assert(
  !canAccessOfficerBoard(operations),
  '운영 선생님은 임원 직책이나 관리자 권한이 없으면 임원 게시판에 들어가지 못한다',
)
assert(
  !canChangeUserActive(operations, plainTeacher),
  '운영 선생님은 다른 계정의 활성 상태를 바꾸지 못한다',
)
assert(
  !canChangeUserActive(plainTeacher, operations),
  '일반 선생님은 활성 상태를 바꾸지 못한다',
)

const operationsOfficer = person({
  uid: 'ops-officer',
  role: UserRole.TEACHER,
  position: TeacherPosition.OPERATIONS_TEACHER,
  officerPosition: OfficerPosition.GENERAL_SECRETARY,
})
assert(isChurchManager(operationsOfficer), '임원 직책을 함께 가진 운영 선생님은 관리자급이다')
assert(canManageStudents(operationsOfficer), '임원 직책을 함께 가진 운영 선생님은 학생 정보를 바꾼다')
assert(canReviewParentLinks(operationsOfficer), '임원 직책을 함께 가진 운영 선생님은 학부모 연결을 승인한다')
assert(canAccessOfficerBoard(operationsOfficer), '임원 직책을 함께 가진 운영 선생님은 임원 게시판에 들어간다')

const operationsAdmin = person({
  uid: 'ops-admin',
  role: UserRole.TEACHER,
  position: TeacherPosition.OPERATIONS_TEACHER,
  isAdmin: true,
})
assert(isChurchManager(operationsAdmin), '관리자 권한을 함께 가진 운영 선생님은 관리자급이다')
assert(
  getPermissionLevel(operationsAdmin) === PermissionLevel.CHURCH_MANAGER,
  '관리자인 운영 선생님은 가장 높은 권한 수준이다',
)
assert(canManageUsers(operationsAdmin), '관리자인 운영 선생님은 사용자 관리를 한다')
assert(
  canEditVisitRecord(operationsAdmin, plainTeacher.uid),
  '관리자인 운영 선생님은 다른 사람 심방 기록을 고친다',
)

const assistant = person({
  uid: 'assistant',
  role: UserRole.TEACHER,
  position: TeacherPosition.ASSISTANT,
  headTeacherId: 'teacher',
})
assert(!isChurchManager(assistant), '보조 선생님은 관리자급이 아니다')
assert(!canManageNews(assistant), '보조 선생님은 소식을 작성하지 못한다')
assert(!canManageStudents(assistant), '보조 선생님은 학생 정보를 바꾸지 못한다')
assert(!canReviewParentLinks(assistant), '보조 선생님은 학부모 연결을 승인하지 못한다')
assert(!canManageUsers(assistant), '보조 선생님은 사용자 관리를 하지 못한다')
assert(!canManageSemesters(assistant), '보조 선생님은 학기를 바꾸지 못한다')
assert(canReadTeacherAttendance(assistant), '보조 선생님은 선생님 출석을 읽는다')
assert(!canManageTeacherAttendance(assistant), '보조 선생님은 선생님 출석을 바꾸지 못한다')
assert(!canCreateTeacherAccount(assistant), '보조 선생님은 선생님 계정을 만들지 못한다')
assert(!canAccessOfficerBoard(assistant), '보조 선생님은 임원 게시판에 들어가지 못한다')
assert(
  !canChangeUserActive(assistant, plainTeacher),
  '보조 선생님은 활성 상태를 바꾸지 못한다',
)

assert(!isChurchManager(parentWithFlag), '학부모는 관리자 플래그가 있어도 관리자급이 아니다')
assert(!canManageNews(parentWithFlag), '학부모는 소식을 작성하지 못한다')
assert(!canReviewParentLinks(parentWithFlag), '학부모는 학부모 연결을 승인하지 못한다')
assert(!canManageStudents(parentWithFlag), '학부모는 학생 정보를 바꾸지 못한다')
assert(!canManageUsers(parentWithFlag), '학부모는 사용자 관리를 하지 못한다')
assert(!canManageSemesters(parentWithFlag), '학부모는 학기를 바꾸지 못한다')
assert(canReadSemesters(parentWithFlag), '학부모는 자녀 학기 출석률을 위해 학기를 읽는다')
assert(!canReadTeacherAttendance(parentWithFlag), '학부모는 선생님 출석을 읽지 못한다')
assert(!canManageTeacherAttendance(parentWithFlag), '학부모는 선생님 출석을 바꾸지 못한다')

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
  getPermissionLevel(adminTeacher) === PermissionLevel.CHURCH_MANAGER,
  'role admin은 직책 문자열과 관계없이 관리자 권한이다',
)

const unknownPosition = person({
  uid: 'unknown-position',
  role: UserRole.TEACHER,
  position: 'admin_teacher' as TeacherPosition,
})
assert(
  getPermissionLevel(unknownPosition) === PermissionLevel.ASSISTANT,
  '관리자가 아닌 알 수 없는 직책은 운영 권한이 아니다',
)

const inactive = person({
  uid: 'inactive',
  role: UserRole.TEACHER,
  position: TeacherPosition.OPERATIONS_TEACHER,
  isAdmin: true,
  officerPosition: OfficerPosition.TREASURER,
  isActive: false,
})
assert(!isChurchManager(inactive), '비활성 계정은 관리자급이 아니다')
assert(!canManageNews(inactive), '비활성 계정은 소식을 작성하지 못한다')
assert(!canManageStudents(inactive), '비활성 계정은 학생 정보를 바꾸지 못한다')
assert(!isAccountActive(inactive), 'isActive false는 비활성이다')
assert(isAdmin(inactive), '비활성이어도 관리자 표시는 남는다')
assert(!isActiveAdmin(inactive), '비활성 관리자는 활성 관리자 수에 넣지 않는다')
assert(!hasPermission(inactive, PermissionLevel.ASSISTANT), '비활성 계정은 권한이 막힌다')
assert(!canManageStudents(inactive), '비활성 계정은 학생 관리를 하지 못한다')
assert(!canAccessTeacherBoard(inactive), '비활성 계정은 게시판에 들어가지 못한다')
assert(!canManageUsers(inactive), '비활성 계정은 사용자 관리를 하지 못한다')
assert(!canCreateTeacherAccount(inactive), '비활성 계정은 선생님 계정을 만들지 못한다')
assert(!canManageChurchData(inactive), '비활성 관리자는 교회 전체를 보지 못한다')
assert(!canManageSemesters(inactive), '비활성 계정은 학기를 바꾸지 못한다')
assert(!canReadSemesters(inactive), '비활성 계정은 학기를 읽지 못한다')
assert(!canReadTeacherAttendance(inactive), '비활성 계정은 선생님 출석을 읽지 못한다')
assert(!canManageTeacherAttendance(inactive), '비활성 계정은 선생님 출석을 바꾸지 못한다')
assert(!canViewReports(inactive), '비활성 관리자는 리포트를 보지 못한다')
assert(!canAccessOfficerBoard(inactive), '비활성 관리자는 임원 게시판에 들어가지 못한다')
assert(
  !canManageOfficerPost(inactive, 'someone-else'),
  '비활성 관리자는 다른 글을 관리하지 못한다',
)
assert(
  !canManageNewsPost(inactive, 'someone-else'),
  '비활성 관리자는 소식을 관리하지 못한다',
)
assert(!canReviewParentLinks(inactive), '비활성 관리자는 학부모 연결을 승인하지 못한다')
assert(!canNarrowToOwnStudents(inactive), '비활성 관리자는 담당 범위를 고르지 못한다')
assert(
  !canChangeUserActive(inactive, plainTeacher),
  '비활성 관리자는 다른 계정의 활성 상태를 바꾸지 못한다',
)
assert(
  !canManageTeacherPost(inactive, 'inactive'),
  '비활성 작성자도 글을 관리하지 못한다',
)

const missingActive = person({
  uid: 'missing-active',
  role: UserRole.PARENT,
})
assert(isAccountActive(missingActive), 'isActive가 없으면 활성이다')

const inactiveTeacher = person({
  uid: 'inactive-teacher',
  role: UserRole.TEACHER,
  position: TeacherPosition.HEAD_TEACHER,
  isActive: false,
})
const inactiveParent = person({
  uid: 'inactive-parent',
  role: UserRole.PARENT,
  isActive: false,
})
assert(
  canDeleteUser(flaggedAdmin, inactiveTeacher),
  '활성 관리자는 비활성 선생님을 삭제할 수 있다',
)
assert(
  canDeleteUser(flaggedAdmin, inactiveParent),
  '활성 관리자는 비활성 학부모를 삭제할 수 있다',
)
assert(
  !canDeleteUser(flaggedAdmin, plainTeacher),
  '활성 계정은 삭제할 수 없다',
)
assert(
  !canDeleteUser(flaggedAdmin, missingActive),
  'isActive가 없는 계정은 활성으로 보고 삭제하지 않는다',
)
assert(
  !canDeleteUser(flaggedAdmin, flaggedAdmin),
  '관리자는 본인 계정을 삭제하지 못한다',
)
assert(
  !canDeleteUser(operations, inactiveTeacher),
  '운영 선생님은 비활성 계정을 삭제하지 못한다',
)
assert(!canViewAllStudents(inactive), '비활성 계정은 학생 명단 전체를 보지 못한다')
assert(
  !canDeleteUser(officer, inactiveTeacher),
  '임원은 비활성 계정을 삭제하지 못한다',
)
assert(
  !canDeleteUser(plainTeacher, inactiveTeacher),
  '일반 선생님은 계정을 삭제하지 못한다',
)
assert(
  !canDeleteUser(parentWithFlag, inactiveTeacher),
  '학부모는 계정을 삭제하지 못한다',
)
assert(
  !canDeleteUser(inactive, inactiveTeacher),
  '비활성 관리자는 계정을 삭제하지 못한다',
)
assert(
  !canDeleteUser(inactive, inactive),
  '비활성 관리자는 본인도 삭제하지 못한다',
)

assert(canWriteVisitRecord(plainTeacher), '담임은 심방 기록을 추가할 수 있다')
assert(canWriteVisitRecord(assistant), '보조 선생님도 심방 기록을 추가할 수 있다')
assert(!canWriteVisitRecord(parentWithFlag), '학부모는 심방 기록을 쓰지 못한다')
assert(!canWriteVisitRecord(inactiveTeacher), '비활성 계정은 심방 기록을 쓰지 못한다')
assert(
  canEditVisitRecord(plainTeacher, plainTeacher.uid),
  '작성자는 자기 심방 기록을 고친다',
)
assert(
  !canEditVisitRecord(plainTeacher, assistant.uid),
  '일반 선생님은 다른 사람 심방 기록을 고치지 못한다',
)
assert(
  !canEditVisitRecord(operations, plainTeacher.uid),
  '운영 선생님은 담임 선생님처럼 다른 사람 심방 기록을 고치지 못한다',
)
assert(
  canEditVisitRecord(officer, plainTeacher.uid),
  '임원은 다른 사람 심방 기록을 고친다',
)

console.log('permissions ok')
