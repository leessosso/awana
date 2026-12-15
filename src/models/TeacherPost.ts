import type { OfficerPosition, UserRole } from './User'

export interface TeacherPost {
  id: string
  title: string
  body: string
  driveLinks: string[]
  pinned: boolean
  authorId: string
  authorName: string
  authorRole?: UserRole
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
