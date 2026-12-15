import type { OfficerPosition, UserRoleValue } from './User'

export enum OfficerPostCategory {
  ACCOUNTING = 'accounting',
  MATERIALS = 'materials',
  GENERAL = 'general',
}

export const OFFICER_POST_CATEGORIES: Array<{
  value: OfficerPostCategory
  label: string
}> = [
  { value: OfficerPostCategory.ACCOUNTING, label: '회계' },
  { value: OfficerPostCategory.MATERIALS, label: '자료' },
  { value: OfficerPostCategory.GENERAL, label: '일반' },
]

export function getOfficerPostCategoryLabel(
  category?: OfficerPostCategory | string | null,
): string {
  return (
    OFFICER_POST_CATEGORIES.find((item) => item.value === category)?.label ??
    '일반'
  )
}

export interface OfficerPost {
  id: string
  category: OfficerPostCategory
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

export interface OfficerPostInput {
  category: OfficerPostCategory
  title: string
  body: string
  driveLinks: string[]
  pinned: boolean
}
