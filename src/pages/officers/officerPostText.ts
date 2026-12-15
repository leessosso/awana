import type { OfficerPosition, UserRoleValue } from '../../models/User'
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
  authorRole?: UserRoleValue
  authorOfficerPosition?: OfficerPosition
}) {
  const position = author.authorOfficerPosition
    ? getOfficerPositionLabel(author.authorOfficerPosition)
    : author.authorRole === 'admin'
      ? '관리자'
      : ''
  return position ? `${author.authorName} · ${position}` : author.authorName
}
