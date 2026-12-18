import { Link } from 'react-router-dom'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { PageTitle } from '../ui/PageTitle'

export interface BoardListItem {
  id: string
  pinned: boolean
  number: number | null
  pinLabel: string
  title: string
  href: string
  author: string
  dateLabel: string
  isNew: boolean
  badge?: string
  canPin: boolean
}

interface BoardListProps {
  title: string
  description: string
  query: string
  onQueryChange: (value: string) => void
  searchPlaceholder: string
  rows: BoardListItem[]
  isLoading: boolean
  isEmpty: boolean
  isNoResult: boolean
  emptyText: string
  noResultText: string
  page: number
  pageCount: number
  onPageChange: (page: number) => void
  totalCount: number
  writeHref?: string
  writeLabel?: string
  onTogglePin?: (item: BoardListItem) => void
  pinningId?: string | null
  filters?: React.ReactNode
}

function NewMark() {
  return (
    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">
      N
    </span>
  )
}

function PinBadge({ label }: { label: string }) {
  return <Badge variant="secondary">{label}</Badge>
}

function TitleCell({ item }: { item: BoardListItem }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {item.badge ? (
        <Badge variant="outline" className="shrink-0">
          {item.badge}
        </Badge>
      ) : null}
      <Link
        to={item.href}
        title={item.title}
        className="min-w-0 truncate font-medium text-foreground underline-offset-4 hover:underline"
      >
        {item.title}
      </Link>
      {item.isNew ? <NewMark /> : null}
    </div>
  )
}

function PinButton({
  item,
  pending,
  onTogglePin,
}: {
  item: BoardListItem
  pending: boolean
  onTogglePin?: (item: BoardListItem) => void
}) {
  if (!item.canPin || !onTogglePin) return null
  const label = item.pinned ? '해제' : '고정'
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-8 shrink-0 px-2 text-xs"
      disabled={pending}
      aria-label={`${item.pinned ? '상단 고정 해제' : '상단 고정'}: ${item.title}`}
      onClick={() => onTogglePin(item)}
    >
      {pending ? '저장 중' : label}
    </Button>
  )
}

function pageWindow(page: number, pageCount: number) {
  const pages: number[] = []
  const end = Math.min(pageCount, Math.max(page + 2, 5))
  const from = Math.max(1, end - 4)
  const last = Math.min(pageCount, from + 4)
  for (let number = from; number <= last; number += 1) pages.push(number)
  return pages
}

export function BoardList({
  title,
  description,
  query,
  onQueryChange,
  searchPlaceholder,
  rows,
  isLoading,
  isEmpty,
  isNoResult,
  emptyText,
  noResultText,
  page,
  pageCount,
  onPageChange,
  totalCount,
  writeHref,
  writeLabel = '글쓰기',
  onTogglePin,
  pinningId,
  filters,
}: BoardListProps) {
  const showPager = !isLoading && !isEmpty && !isNoResult && pageCount > 1

  return (
    <div className="space-y-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <PageTitle>{title}</PageTitle>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        {writeHref ? (
          <Button asChild className="h-11">
            <Link to={writeHref}>{writeLabel}</Link>
          </Button>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="sm:max-w-md"
        />
        {filters}
        <p className="text-sm text-muted-foreground sm:ml-auto">총 {totalCount}건</p>
      </div>

      {isLoading ? (
        <p className="rounded-lg border px-4 py-16 text-center text-sm text-muted-foreground">
          불러오는 중...
        </p>
      ) : null}

      {!isLoading && isEmpty ? (
        <p className="rounded-lg border px-4 py-16 text-center text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : null}

      {!isLoading && isNoResult ? (
        <p className="rounded-lg border px-4 py-16 text-center text-sm text-muted-foreground">
          {noResultText}
        </p>
      ) : null}

      {!isLoading && !isEmpty && !isNoResult ? (
        <>
          <ul className="divide-y rounded-lg border bg-card md:hidden">
            {rows.map((item) => (
              <li key={item.id} className="px-4 py-3">
                <div className="flex items-center gap-2">
                  {item.pinned ? (
                    <PinBadge label={item.pinLabel} />
                  ) : (
                    <span className="w-6 shrink-0 text-center text-xs text-muted-foreground">
                      {item.number}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <TitleCell item={item} />
                  </div>
                  <PinButton
                    item={item}
                    pending={pinningId === item.id}
                    onTogglePin={onTogglePin}
                  />
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {item.author} · {item.dateLabel}
                </p>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-lg border md:block">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/50 text-left text-muted-foreground">
                <tr>
                  <th scope="col" className="w-20 px-4 py-3 font-medium">
                    번호
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    제목
                  </th>
                  <th scope="col" className="w-40 px-4 py-3 font-medium">
                    작성자
                  </th>
                  <th scope="col" className="w-36 px-4 py-3 font-medium">
                    날짜
                  </th>
                  {onTogglePin ? (
                    <th scope="col" className="w-20 px-4 py-3 font-medium">
                      <span className="sr-only">고정</span>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3 text-center text-muted-foreground">
                      {item.pinned ? (
                        <PinBadge label={item.pinLabel} />
                      ) : (
                        item.number
                      )}
                    </td>
                    <td className="max-w-0 px-4 py-3">
                      <TitleCell item={item} />
                    </td>
                    <td className="truncate px-4 py-3 text-muted-foreground">
                      {item.author}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {item.dateLabel}
                    </td>
                    {onTogglePin ? (
                      <td className="px-2 py-3 text-right">
                        <PinButton
                          item={item}
                          pending={pinningId === item.id}
                          onTogglePin={onTogglePin}
                        />
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {showPager ? (
        <nav aria-label="페이지" className="flex flex-wrap items-center justify-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            이전
          </Button>
          {pageWindow(page, pageCount).map((number) => (
            <Button
              key={number}
              type="button"
              variant={number === page ? 'default' : 'outline'}
              size="sm"
              className="min-w-9"
              aria-current={number === page ? 'page' : undefined}
              onClick={() => onPageChange(number)}
            >
              {number}
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            다음
          </Button>
        </nav>
      ) : null}
    </div>
  )
}
