import { cn } from '../../lib/utils'

export type RosterScope = 'all' | 'mine'

export function RosterScopeToggle({
  value,
  onChange,
}: {
  value: RosterScope
  onChange: (value: RosterScope) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex" role="group" aria-label="학생 범위">
      <ScopeButton selected={value === 'all'} onClick={() => onChange('all')}>
        전체
      </ScopeButton>
      <ScopeButton selected={value === 'mine'} onClick={() => onChange('mine')}>
        내 담당
      </ScopeButton>
    </div>
  )
}

function ScopeButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'h-11 rounded-md border px-4 text-sm font-medium',
        selected ? 'border-primary bg-primary text-primary-foreground' : 'bg-background',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
