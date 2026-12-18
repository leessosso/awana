import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { controlClass } from '../ui/typeScale'

export type SectionTabItem = {
  to: string
  label: string
  end?: boolean
}

export function SectionTabs({
  label,
  items,
}: {
  label: string
  items: readonly SectionTabItem[]
}) {
  return (
    <nav aria-label={label} className="flex shrink-0 flex-wrap gap-2">
      {items.map((section) => (
        <NavLink
          key={section.label}
          to={section.to}
          end={section.end}
          data-section-tab=""
          className={({ isActive }) =>
            cn(
              controlClass,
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
