import { UserRole, type OfficerPosition } from '../../models/User'
import { getOfficerPositionLabel } from '../../constants/officerPositions'

export function formatOfficerPostDate(date: Date) {
  return date.toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function officerAuthorLabel(author: {
  authorName: string
  authorRole?: UserRole
  authorOfficerPosition?: OfficerPosition
}) {
  const position = author.authorOfficerPosition
    ? getOfficerPositionLabel(author.authorOfficerPosition)
    : author.authorRole === UserRole.ADMIN
      ? '관리자'
      : ''
  return position ? `${author.authorName} · ${position}` : author.authorName
}

export function wasOfficerPostEdited(createdAt: Date, updatedAt: Date) {
  return updatedAt.getTime() - createdAt.getTime() > 1000
}
