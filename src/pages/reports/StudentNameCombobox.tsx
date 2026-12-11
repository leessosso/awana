import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Input } from '../../components/ui/Input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import { Club } from '../../constants'
import { cn } from '../../lib/utils'
import { matchesStudentName } from '../../lib/matchStudentName'

export type StudentNameOption = {
  id: string
  name: string
  club: Club
}

type ClubFilter = 'all' | typeof Club.SPARKS | typeof Club.TNT

const CLUB_FILTERS: { id: ClubFilter; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: Club.SPARKS, label: 'Sparks' },
  { id: Club.TNT, label: 'T&T' },
]

function clubLabel(club: Club) {
  if (club === Club.TNT) return 'T&T'
  if (club === Club.SPARKS) return 'Sparks'
  return club
}

function ClubBadge({ club }: { club: Club }) {
  return (
    <Badge
      variant="outline"
      className="shrink-0 px-1.5 py-0 text-[10px] font-medium leading-4"
    >
      {clubLabel(club)}
    </Badge>
  )
}

type StudentNameComboboxProps = {
  students: StudentNameOption[]
  selectedStudentId: string
  onStudentChange: (studentId: string) => void
}

export function StudentNameCombobox({
  students,
  selectedStudentId,
  onStudentChange,
}: StudentNameComboboxProps) {
  const listId = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [clubFilter, setClubFilter] = useState<ClubFilter>('all')
  const [activeIndex, setActiveIndex] = useState(0)

  const selected = students.find((student) => student.id === selectedStudentId)

  const filtered = useMemo(
    () =>
      students.filter((student) => {
        if (clubFilter !== 'all' && student.club !== clubFilter) return false
        return matchesStudentName(student.name, search)
      }),
    [students, clubFilter, search],
  )

  const selectedMatches =
    selected != null && filtered.some((student) => student.id === selected.id)
  const showPinned = selected != null && !selectedMatches

  const navigable = useMemo(() => {
    if (showPinned && selected) return [selected, ...filtered]
    return filtered
  }, [showPinned, selected, filtered])

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => {
      searchRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => {
    if (!open || navigable.length === 0) return
    const filtering = search.trim().length > 0 || clubFilter !== 'all'
    if (filtering) {
      const firstMatch = showPinned ? 1 : 0
      setActiveIndex(firstMatch < navigable.length ? firstMatch : 0)
      return
    }
    const selectedIndex = navigable.findIndex(
      (student) => student.id === selectedStudentId,
    )
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
  }, [search, clubFilter, open, navigable, selectedStudentId, showPinned])

  useEffect(() => {
    const list = listRef.current
    if (!open || !list) return
    const item = list.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
    if (!item) return
    const itemTop = item.offsetTop
    const itemBottom = itemTop + item.offsetHeight
    if (itemTop < list.scrollTop) {
      list.scrollTop = itemTop
    } else if (itemBottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = itemBottom - list.clientHeight
    }
  }, [activeIndex, open, navigable])

  const selectStudent = (studentId: string) => {
    onStudentChange(studentId)
    setOpen(false)
  }

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (navigable.length === 0) return
      setActiveIndex((index) => (index + 1) % navigable.length)
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (navigable.length === 0) return
      setActiveIndex((index) => (index - 1 + navigable.length) % navigable.length)
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      const student = navigable[activeIndex]
      if (student) selectStudent(student.id)
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
    }
  }

  const activeOptionId =
    navigable[activeIndex] != null
      ? `${listId}-option-${navigable[activeIndex].id}`
      : undefined

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setSearch('')
          setClubFilter('all')
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={students.length === 0}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-left text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="flex min-w-0 flex-1 items-center gap-2">
            {selected ? (
              <>
                <span className="truncate">{selected.name}</span>
                <ClubBadge club={selected.club} />
              </>
            ) : (
              <span className="text-muted-foreground">학생 선택</span>
            )}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        collisionPadding={8}
        className="w-[var(--radix-popover-trigger-width)] overflow-hidden p-0"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <div className="shrink-0 space-y-2 border-b p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder="학생 이름으로 검색"
              aria-label="학생 이름으로 검색"
              aria-controls={listId}
              aria-activedescendant={open ? activeOptionId : undefined}
              aria-autocomplete="list"
              autoComplete="off"
              spellCheck={false}
              className="h-9 pl-9 pr-9"
            />
            {search ? (
              <button
                type="button"
                aria-label="검색어 지우기"
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => {
                  setSearch('')
                  searchRef.current?.focus()
                }}
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          <div className="flex gap-1" role="radiogroup" aria-label="클럽">
            {CLUB_FILTERS.map((filter) => {
              const pressed = clubFilter === filter.id
              return (
                <button
                  key={filter.id}
                  type="button"
                  role="radio"
                  aria-checked={pressed}
                  className={cn(
                    'h-7 flex-1 rounded-md px-2 text-xs font-medium',
                    pressed
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:text-foreground',
                  )}
                  onClick={() => setClubFilter(filter.id)}
                >
                  {filter.label}
                </button>
              )
            })}
          </div>
        </div>

        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="학생 목록"
          className="relative max-h-[min(16rem,calc(var(--radix-popover-content-available-height)-6.75rem))] overflow-y-auto overscroll-contain p-1"
        >
          {showPinned && selected ? (
            <div className="pb-1">
              <p className="px-2 py-1 text-xs text-muted-foreground">현재 선택</p>
              <StudentOptionButton
                student={selected}
                selected
                active={activeIndex === 0}
                optionId={`${listId}-option-${selected.id}`}
                index={0}
                onSelect={selectStudent}
                onHighlight={setActiveIndex}
              />
            </div>
          ) : null}

          {filtered.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              일치하는 학생이 없습니다.
            </p>
          ) : (
            filtered.map((student, index) => {
              const optionIndex = showPinned ? index + 1 : index
              return (
                <StudentOptionButton
                  key={student.id}
                  student={student}
                  selected={student.id === selectedStudentId}
                  active={activeIndex === optionIndex}
                  optionId={`${listId}-option-${student.id}`}
                  index={optionIndex}
                  onSelect={selectStudent}
                  onHighlight={setActiveIndex}
                />
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function StudentOptionButton({
  student,
  selected,
  active,
  optionId,
  index,
  onSelect,
  onHighlight,
}: {
  student: StudentNameOption
  selected: boolean
  active: boolean
  optionId: string
  index: number
  onSelect: (studentId: string) => void
  onHighlight: (index: number) => void
}) {
  return (
    <button
      id={optionId}
      type="button"
      role="option"
      aria-selected={selected}
      data-index={index}
      data-active={active ? 'true' : 'false'}
      className={cn(
        'flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm',
        active ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/70',
      )}
      onMouseEnter={() => onHighlight(index)}
      onClick={() => onSelect(student.id)}
    >
      <Check
        className={cn('h-4 w-4 shrink-0', selected ? 'opacity-100' : 'opacity-0')}
      />
      <span className="min-w-0 flex-1 truncate">{student.name}</span>
      <ClubBadge club={student.club} />
    </button>
  )
}
