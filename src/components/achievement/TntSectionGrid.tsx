import type { TntBookId } from '../../lib/pdf/achievementMarks'
import { tntDiscoveryKey, tntExtraKey } from '../../lib/pdf/achievementMarks'

interface TntSectionGridProps {
  book: TntBookId
  marks: Record<string, string>
  onToggle: (key: string, next: string | null) => void
  stampDate: string
  canToggle?: (key: string) => boolean
}

function formatDay(value?: string) {
  if (!value) return ''
  const [, month, day] = value.split('-')
  if (!month || !day) return ''
  return `${Number(month)}/${Number(day)}`
}

function CellButton({
  label,
  value,
  onClick,
  disabled,
}: {
  label: string
  value?: string
  onClick: () => void
  disabled?: boolean
}) {
  const filled = Boolean(value)
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 rounded-md border text-xs font-medium ${
        filled
          ? 'border-primary bg-primary/10 text-foreground'
          : 'border-border bg-background text-muted-foreground'
      }`}
    >
      <span className="block text-[10px] leading-none opacity-70">{label}</span>
      <span className="block">{filled ? formatDay(value) : '통과'}</span>
    </button>
  )
}

export function TntSectionGrid({
  book,
  marks,
  onToggle,
  stampDate,
  canToggle,
}: TntSectionGridProps) {
  const toggle = (key: string) => {
    if (canToggle && !canToggle(key)) return
    onToggle(key, marks[key] ? null : stampDate)
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto overflow-y-hidden">
        <div className="min-w-[640px] space-y-1">
          <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-1 text-center text-[11px] text-muted-foreground">
            <span>단계</span>
            {Array.from({ length: 7 }, (_, index) => (
              <span key={index}>S{index + 1}</span>
            ))}
          </div>
          {Array.from({ length: 8 }, (_, rowIndex) => {
            const row = rowIndex + 1
            return (
              <div
                key={row}
                className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-1"
              >
                <div className="flex items-center justify-center text-sm font-medium">
                  {row}
                </div>
                {Array.from({ length: 7 }, (_, columnIndex) => {
                  const column = columnIndex + 1
                  const key = tntDiscoveryKey(book, row, column)
                  return (
                    <CellButton
                      key={key}
                      label={`${row}-${column}`}
                      value={marks[key]}
                      disabled={canToggle ? !canToggle(key) : false}
                      onClick={() => toggle(key)}
                    />
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(['silver', 'gold'] as const).map((kind) => (
          <div key={kind} className="space-y-1">
            <p className="text-sm font-medium">
              {kind === 'silver' ? 'Silver' : 'Gold'}
            </p>
            <div className="grid grid-cols-4 gap-1">
              {Array.from({ length: 8 }, (_, index) => {
                const row = index + 1
                const key = tntExtraKey(book, kind, row)
                return (
                  <CellButton
                    key={key}
                    label={`${row}`}
                    value={marks[key]}
                    disabled={canToggle ? !canToggle(key) : false}
                    onClick={() => toggle(key)}
                  />
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
