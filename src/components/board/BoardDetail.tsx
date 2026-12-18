import { Link } from 'react-router-dom'
import { Button } from '../ui/Button'
import { PageTitle } from '../ui/PageTitle'
import { PostBody } from './PostBody'

interface Neighbor {
  href: string
  title: string
}

interface BoardDetailProps {
  title: string
  meta: string
  edited: boolean
  body: string
  listHref: string
  prev: Neighbor | null
  next: Neighbor | null
  badges?: React.ReactNode
  extra?: React.ReactNode
  actions?: React.ReactNode
}

function NeighborLink({
  label,
  item,
  align,
}: {
  label: string
  item: Neighbor | null
  align: 'start' | 'end'
}) {
  const alignment = align === 'end' ? 'sm:text-right' : ''
  if (!item) {
    return (
      <p className={`text-sm text-muted-foreground ${alignment}`}>
        {label}이 없습니다.
      </p>
    )
  }
  return (
    <Link to={item.href} className={`block min-w-0 ${alignment}`}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="mt-1 block truncate text-sm font-medium hover:underline">
        {item.title}
      </span>
    </Link>
  )
}

export function BoardDetail({
  title,
  meta,
  edited,
  body,
  listHref,
  prev,
  next,
  badges,
  extra,
  actions,
}: BoardDetailProps) {
  return (
    <article className="space-y-6 py-4">
      <header className="space-y-3">
        {badges}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <PageTitle className="break-words">{title}</PageTitle>
          {actions}
        </div>
        <p className="text-sm text-muted-foreground">
          {meta}
          {edited ? ' · 수정됨' : ''}
        </p>
      </header>
      <PostBody text={body} />
      {extra}
      <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
        <NeighborLink label="이전 글" item={prev} align="start" />
        <NeighborLink label="다음 글" item={next} align="end" />
      </div>
      <div className="flex justify-center">
        <Button variant="outline" asChild>
          <Link to={listHref}>목록</Link>
        </Button>
      </div>
    </article>
  )
}
