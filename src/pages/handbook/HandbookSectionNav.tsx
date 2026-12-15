import { NavLink, useSearchParams } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { Club } from '../../constants'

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
    <nav aria-label="핸드북" className="flex shrink-0 flex-wrap gap-2">
      {sections.map((section) => (
        <NavLink
          key={section.to}
          to={`${section.to}${suffix}`}
          end={section.end}
          className={({ isActive }) =>
            cn(
              'inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )
          }
        >
          {section.label}
        </NavLink>
      ))}
    </nav>
  )
}
