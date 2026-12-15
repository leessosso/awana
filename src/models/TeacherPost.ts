import type { OfficerPosition, UserRoleValue } from './User'

export interface TeacherPost {
  id: string
  title: string
  body: string
  driveLinks: string[]
  pinned: boolean
  authorId: string
  authorName: string
  authorRole?: UserRoleValue
  authorOfficerPosition?: OfficerPosition
  createdAt: Date
  updatedAt: Date
}

export interface TeacherPostInput {
  title: string
  body: string
  driveLinks: string[]
  pinned: boolean
}
