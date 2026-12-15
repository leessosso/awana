import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BoardList, type BoardListItem } from '../../components/board/BoardList'
import {
  boardNumber,
  filterByKeyword,
  formatBoardDay,
  isRecentPost,
  paginateBoard,
} from '../../components/board/boardModel'
import { useBoardQuery } from '../../components/board/useBoardQuery'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import type { NewsItem } from '../../models/NewsItem'
import { listNews, setNewsPinned, sortNewsItems } from '../../services/newsService'
import { useAuthStore } from '../../store/authStore'
import { canManageNews, canManageNewsPost } from '../../utils/permissions'

export default function NewsListPage() {
  const user = useAuthStore((state) => state.user)
  const canWrite = canManageNews(user)
  const navigate = useNavigate()
  const { hash } = useLocation()
  const { q, page, listQuery, setQuery, setPage } = useBoardQuery()
  const [items, setItems] = useState<NewsItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [pinningId, setPinningId] = useState<string | null>(null)

  useEffect(() => {
    if (hash !== '#compose') return
    navigate(canWrite ? '/news/new' : '/news', { replace: true })
  }, [hash, canWrite, navigate])

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    listNews()
      .then((next) => {
        if (!cancelled) setItems(next)
      })
      .catch((error) => {
        if (!cancelled) notifyError(errorText(error, '소식을 불러오지 못했습니다.'))
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(
    () =>
      filterByKeyword(items, q, (item) => [item.title, item.body, item.authorName]),
    [items, q],
  )
  const view = paginateBoard(filtered, page)

  useEffect(() => {
    if (isLoading || page === view.page) return
    setPage(view.page, true)
  }, [isLoading, page, view.page, setPage])

  const rows: BoardListItem[] = [
    ...view.pinned.map((item) => toRow(item, null, user, listQuery)),
    ...view.pageItems.map((item, index) =>
      toRow(
        item,
        boardNumber(view.regularCount, view.start, index),
        user,
        listQuery,
      ),
    ),
  ]

  const handleTogglePin = async (row: BoardListItem) => {
    const current = items.find((item) => item.id === row.id)
    if (!current) return
    setPinningId(row.id)
    try {
      await setNewsPinned(current.id, !current.pinned)
      setItems((prev) =>
        sortNewsItems(
          prev.map((item) =>
            item.id === current.id ? { ...item, pinned: !current.pinned } : item,
          ),
        ),
      )
      notifySuccess(current.pinned ? '고정을 해제했습니다.' : '글을 상단에 고정했습니다.')
    } catch (error) {
      notifyError(errorText(error, '고정을 바꾸지 못했습니다.'))
    } finally {
      setPinningId(null)
    }
  }

  return (
    <BoardList
      title="소식·공지"
      description="학부모 대시보드에도 최신 소식이 표시됩니다."
      query={q}
      onQueryChange={setQuery}
      searchPlaceholder="제목, 내용, 작성자 검색"
      rows={rows}
      isLoading={isLoading}
      isEmpty={!isLoading && items.length === 0}
      isNoResult={!isLoading && items.length > 0 && filtered.length === 0}
      emptyText="등록된 소식이 없습니다."
      noResultText="검색 결과가 없습니다."
      page={view.page}
      pageCount={view.pageCount}
      onPageChange={(next) => setPage(next)}
      totalCount={filtered.length}
      writeHref={canWrite ? `/news/new${listQuery}` : undefined}
      onTogglePin={canWrite ? (row) => void handleTogglePin(row) : undefined}
      pinningId={pinningId}
    />
  )
}

function toRow(
  item: NewsItem,
  number: number | null,
  user: Parameters<typeof canManageNewsPost>[0],
  listQuery: string,
): BoardListItem {
  return {
    id: item.id,
    pinned: item.pinned,
    number,
    pinLabel: '공지',
    title: item.title,
    href: `/news/${item.id}${listQuery}`,
    author: item.authorName || '선생님',
    dateLabel: formatBoardDay(item.date || item.createdAt),
    isNew: isRecentPost(item.createdAt),
    canPin: canManageNewsPost(user, item.createdBy),
  }
}
