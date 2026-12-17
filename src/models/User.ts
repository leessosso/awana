import type { Theme } from '../contexts/ThemeContext'

// Re-export theme types for use in other modules
export type { Theme }

export enum UserRole {
  TEACHER = 'teacher', // 선생님 (학생 관리 담당)
  PARENT = 'parent', // 학부모
}

/** 이전 문서에 남아 있을 수 있는 역할. 새로 저장하지 않는다. */
export type LegacyAdminRole = 'admin'

export type UserRoleValue = UserRole | LegacyAdminRole

export type ParentGuardian = 'mother' | 'father'

export enum TeacherPosition {
  HEAD_TEACHER = 'head_teacher', // 담임 선생님
  ASSISTANT = 'assistant', // 보조 선생님
  OPERATIONS_TEACHER = 'operations_teacher', // 운영 선생님
}

export type TeacherProgram = 'Sparks' | 'T&T'
export type TeacherTeam = 'green' | 'yellow' | 'blue' | 'red'

export enum OfficerPosition {
  PASTOR = 'pastor', // 담당목사/전도사
  ELDER = 'elder', // 담당장로
  HEAD_DEACON = 'head_deacon', // 부장집사
  GENERAL_SECRETARY = 'general_secretary', // 총무
  TREASURER = 'treasurer', // 회계
  CLERK = 'clerk', // 서기
}

export interface User {
  uid: string
  email: string
  loginId?: string
  displayName: string
  role: UserRoleValue
  position?: TeacherPosition // 선생님일 경우 직책 (선택적)
  headTeacherId?: string // 보조 선생님의 소속 담임 ID
  program?: TeacherProgram // 선생님 소속 클럽
  team?: TeacherTeam // 선생님 소속 팀
  createdAt: Date

  // 테마 설정
  theme?: Theme // 라이트/다크 모드 설정

  // 개인정보 (선택적)
  phoneNumber?: string // 전화번호
  guardianName?: string // 학부모 본인 이름
  parentGuardian?: ParentGuardian // 엄마/아빠
  linkedStudentIds?: string[] // 승인된 자녀 학생 ID
  address?: string // 집주소
  dateOfBirth?: string // 생년월일 (YYYY-MM-DD)
  emergencyContact?: string // 비상연락처
  emergencyPhone?: string // 비상연락처 전화번호

  officerPosition?: OfficerPosition // 임원 직책. 없으면 임원 게시판에 들어갈 수 없다
  isAdmin?: boolean // 관리자가 설정에서 부여하는 권한. 역할과 별개다.
  isActive?: boolean // 없으면 활성. false면 로그인은 되어도 앱을 쓰지 못한다.
}

export interface UserProfile extends User {
  photoURL?: string
}
