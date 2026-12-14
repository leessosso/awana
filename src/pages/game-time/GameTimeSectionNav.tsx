import { NavLink, useSearchParams } from 'react-router-dom'
import { cn } from '@/lib/utils'

const sections = [
  { to: '/game-time', label: '게임시간', end: true },
  { to: '/team-activity-score', label: '팀활동 점수', end: false },
  { to: '/game-time/reveal', label: '점수 공개', end: false },
] as const

export function GameTimeSectionNav() {
  const [searchParams] = useSearchParams()
  const query = new URLSearchParams()
  const date = searchParams.get('date')
  const program = searchParams.get('program')
  if (date) query.set('date', date)
  if (program) query.set('program', program)
  const search = query.toString()
  const suffix = search ? `?${search}` : ''

  return (
    <nav aria-label="게임시간" className="flex shrink-0 flex-wrap gap-2">
      {sections.map((section) => (
        <NavLink
          key={section.to}
          to={`${section.to}${suffix}`}
          end={section.end}
          className={({ isActive }) =>
            cn(
              'inline-flex h-9 items-center rounded-md px-3 text-sm font-medium',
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
