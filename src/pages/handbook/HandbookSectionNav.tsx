import { useSearchParams } from 'react-router-dom'
import { Club } from '../../constants'
import { SectionTabs } from '../../components/layout/SectionTabs'

const sections = [
  { to: '/handbook', label: '핸드북 검사', end: true },
  { to: '/team-activity-score', label: '팀활동 점수', end: false },
] as const

function scoreProgram(value: string | null | undefined) {
  if (value === Club.SPARKS || value === Club.TNT) return value
  return null
}

export function HandbookSectionNav({
  program,
  date,
}: {
  program?: string
  date?: string
}) {
  const [searchParams] = useSearchParams()
  const query = new URLSearchParams()
  const resolvedDate = date || searchParams.get('date')
  const resolvedProgram = scoreProgram(program || searchParams.get('program'))
  if (resolvedDate) query.set('date', resolvedDate)
  if (resolvedProgram) query.set('program', resolvedProgram)
  const search = query.toString()
  const suffix = search ? `?${search}` : ''

  return (
    <SectionTabs
      label="핸드북"
      items={sections.map((section) => ({
        ...section,
        to: `${section.to}${suffix}`,
      }))}
    />
  )
}
