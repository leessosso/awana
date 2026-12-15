import { Link } from 'react-router-dom'
import { Badge } from '../ui/Badge'
import { Card, CardContent } from '../ui/Card'

export interface RecentNewsItem {
  id: string
  title: string
  date: string
  to: string
  pinned: boolean
}

export function RecentNewsList({ items }: { items: RecentNewsItem[] }) {
  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="p-4 text-sm text-muted-foreground sm:p-6">
          등록된 소식이 없습니다.
        </CardContent>
      </Card>
    )
  }

  return (
    <ul className="divide-y rounded-lg border bg-card">
      {items.map((item) => (
        <li key={item.id} className="px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {item.pinned ? <Badge variant="secondary">공지</Badge> : null}
            <Link
              to={item.to}
              title={item.title}
              className="truncate font-medium underline-offset-4 hover:underline"
            >
              {item.title}
            </Link>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{item.date}</p>
        </li>
      ))}
    </ul>
  )
}
