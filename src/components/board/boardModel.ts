export const BOARD_PAGE_SIZE = 10
const DAY_MS = 24 * 60 * 60 * 1000

const dayFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export interface BoardPage<T> {
  pinned: T[]
  pageItems: T[]
  start: number
  regularCount: number
  page: number
  pageCount: number
}

export function parseBoardPage(value: string | null): number {
  const page = Number(value)
  if (!Number.isInteger(page) || page < 1) return 1
  return page
}

export function boardListQuery(params: URLSearchParams): string {
  const q = params.get('q') ?? ''
  const page = parseBoardPage(params.get('page'))
  const next = new URLSearchParams()
  if (q) next.set('q', q)
  if (page > 1) next.set('page', String(page))
  const text = next.toString()
  return text ? `?${text}` : ''
}

export function filterByKeyword<T>(
  items: T[],
  query: string,
  fields: (item: T) => Array<string | undefined>,
): T[] {
  const keyword = query.trim().toLowerCase()
  if (!keyword) return items
  return items.filter((item) =>
    fields(item).some((field) => (field ?? '').toLowerCase().includes(keyword)),
  )
}

export function paginateBoard<T extends { pinned: boolean }>(
  items: T[],
  page: number,
  pageSize = BOARD_PAGE_SIZE,
): BoardPage<T> {
  const pinned: T[] = []
  const regular: T[] = []
  for (const item of items) {
    if (item.pinned) pinned.push(item)
    else regular.push(item)
  }
  const pageCount = Math.max(1, Math.ceil(regular.length / pageSize))
  const current = Math.min(Math.max(page, 1), pageCount)
  const start = (current - 1) * pageSize
  return {
    pinned,
    pageItems: regular.slice(start, start + pageSize),
    start,
    regularCount: regular.length,
    page: current,
    pageCount,
  }
}

export function boardNumber(regularCount: number, start: number, index: number) {
  return regularCount - start - index
}

export function isRecentPost(createdAt: Date, now = new Date()): boolean {
  const created = new Date(createdAt)
  created.setHours(0, 0, 0, 0)
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const days = (today.getTime() - created.getTime()) / DAY_MS
  return days >= 0 && days <= 3
}

export function wasPostEdited(createdAt: Date, updatedAt?: Date | null): boolean {
  if (!updatedAt) return false
  return updatedAt.getTime() - createdAt.getTime() > 1000
}

export function formatBoardDay(value: Date | string): string {
  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
    if (match) return `${match[1]}. ${match[2]}. ${match[3]}.`
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return dayFormatter.format(date)
}

export function confirmDiscard(dirty: boolean) {
  if (!dirty) return true
  return window.confirm('작성 중인 내용이 있습니다. 취소할까요?')
}

export function neighborPosts<T extends { id: string }>(items: T[], id: string) {
  const index = items.findIndex((item) => item.id === id)
  if (index < 0) return { prev: null, next: null }
  return {
    prev: index > 0 ? items[index - 1] : null,
    next: index < items.length - 1 ? items[index + 1] : null,
  }
}
