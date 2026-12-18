import { Club } from '../constants'
import type { TeacherTeam } from './User'

export type ParentRelation = 'father' | 'mother' | 'other'
export type SparksAgeBand = 'age7' | 'grade1' | 'grade2'

export interface Student {
  id: string
  name: string
  photoURL?: string
  club: Club
  grade: number // 1-4 (학년)
  gender: 'male' | 'female'
  birthDate?: Date
  createdAt: Date
  createdBy: string
  isActive?: boolean // 활동 여부 (기본값: true)
  assignedTeacherId?: string // 담당 선생님 ID (원래 담당)
  team?: TeacherTeam // 초록·노랑·파랑·빨강 팀
  tempAssignedTeacherId?: string // 임시 담당 선생님 ID
  tempAssignedUntil?: Date // 임시 담당 종료일

  // 추가 정보. 학부모가 학생 문서를 읽으므로 주소·특이사항·심방 메모는
  // students/{id}/private/profile 과 visitRecords 로 옮긴다.
  // 아래 세 필드는 이전 문서에 남아 있을 때만 읽는다.
  parentName?: string // 학부모 이름
  parentPhone?: string // 학부모 연락처
  address?: string
  visitNote?: string
  specialNote?: string

  // 성취기록카드. 없는 필드는 인쇄할 때 기본값이나 빈칸으로 둔다.
  churchName?: string
  postalCode?: string
  parentRelation?: ParentRelation
  email?: string
  homePhone?: string
  studentPhone?: string
  referrer?: string
  futureHope?: string
  clubRegisteredDate?: Date
  sparksAgeBand?: SparksAgeBand
  achievementMarks?: Record<string, string>
}

export interface StudentFormData {
  name: string
  photoURL?: string
  club: Club
  grade: number
  gender: 'male' | 'female'
  birthDate?: Date
  assignedTeacherId?: string
  team?: TeacherTeam
  tempAssignedTeacherId?: string
  tempAssignedUntil?: Date

  // 추가 정보
  parentName?: string
  parentPhone?: string
  address?: string
  visitNote?: string
  specialNote?: string

  churchName?: string
  postalCode?: string
  parentRelation?: ParentRelation
  email?: string
  homePhone?: string
  studentPhone?: string
  referrer?: string
  futureHope?: string
  clubRegisteredDate?: Date
  sparksAgeBand?: SparksAgeBand
  achievementMarks?: Record<string, string>
}
