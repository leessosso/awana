import { useEffect, useMemo, useState } from 'react'
import { BoardList, type BoardListItem } from '../../components/board/BoardList'
import {
  boardNumber,
  filterByKeyword,
  formatBoardDay,
  isRecentPost,
  paginateBoard,
} from '../../components/board/boardModel'
import { useBoardQuery } from '../../components/board/useBoardQuery'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import {
  OFFICER_POST_CATEGORIES,
  getOfficerPostCategoryLabel,
  type OfficerPost,
} from '../../models/OfficerPost'
import {
  listOfficerPosts,
  setOfficerPostPinned,
} from '../../services/officerBoardService'
import type { User } from '../../models/User'
import { useAuthStore } from '../../store/authStore'
import { canManageOfficerPost } from '../../utils/permissions'

const ALL_CATEGORIES = 'all'

export default function OfficerBoardPage() {
  const user = useAuthStore((state) => state.user)
  const { q, page, listQuery, setQuery, setPage } = useBoardQuery()
  const [posts, setPosts] = useState<OfficerPost[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [category, setCategory] = useState(ALL_CATEGORIES)
  const [pinningId, setPinningId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    listOfficerPosts()
      .then((next) => {
        if (!cancelled) setPosts(next)
      })
      .catch((error) => {
        if (!cancelled) notifyError(errorText(error, '게시글을 불러오지 못했습니다.'))
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(() => {
    const byCategory =
      category === ALL_CATEGORIES
        ? posts
        : posts.filter((post) => post.category === category)
    return filterByKeyword(byCategory, q, (post) => [
      post.title,
      post.body,
      post.authorName,
    ])
  }, [posts, q, category])

  const view = paginateBoard(filtered, page)
  const narrowed = q.trim().length > 0 || category !== ALL_CATEGORIES

  useEffect(() => {
    if (isLoading || page === view.page) return
    setPage(view.page, true)
  }, [isLoading, page, view.page, setPage])

  const rows: BoardListItem[] = [
    ...view.pinned.map((post) => toRow(post, null, user, listQuery)),
    ...view.pageItems.map((post, index) =>
      toRow(
        post,
        boardNumber(view.regularCount, view.start, index),
        user,
        listQuery,
      ),
    ),
  ]

  const handleTogglePin = async (row: BoardListItem) => {
    const current = posts.find((post) => post.id === row.id)
    if (!current) return
    setPinningId(row.id)
    try {
      await setOfficerPostPinned(current.id, !current.pinned)
      setPosts((prev) =>
        [...prev]
          .map((post) =>
            post.id === current.id ? { ...post, pinned: !current.pinned } : post,
          )
          .sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
            return b.createdAt.getTime() - a.createdAt.getTime()
          }),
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
      title="임원 게시판"
      description="임원과 관리자만 회계, 자료, 일반 글을 볼 수 있습니다."
      query={q}
      onQueryChange={setQuery}
      searchPlaceholder="제목, 내용, 작성자 검색"
      rows={rows}
      isLoading={isLoading}
      isEmpty={!isLoading && posts.length === 0}
      isNoResult={!isLoading && posts.length > 0 && filtered.length === 0}
      emptyText="아직 게시글이 없습니다."
      noResultText={narrowed ? '검색 결과가 없습니다.' : '아직 게시글이 없습니다.'}
      page={view.page}
      pageCount={view.pageCount}
      onPageChange={(next) => setPage(next)}
      totalCount={filtered.length}
      writeHref={`/officers/new${listQuery}`}
      onTogglePin={(row) => void handleTogglePin(row)}
      pinningId={pinningId}
      filters={
        <Select
          value={category}
          onValueChange={(value) => {
            setCategory(value)
            setPage(1, true)
          }}
        >
          <SelectTrigger aria-label="분류" className="sm:w-44">
            <SelectValue placeholder="분류" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_CATEGORIES}>전체</SelectItem>
            {OFFICER_POST_CATEGORIES.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  )
}

function toRow(
  post: OfficerPost,
  number: number | null,
  user: User | null,
  listQuery: string,
): BoardListItem {
  return {
    id: post.id,
    pinned: post.pinned,
    number,
    pinLabel: '고정',
    title: post.title,
    href: `/officers/${post.id}${listQuery}`,
    author: post.authorName,
    dateLabel: formatBoardDay(post.createdAt),
    isNew: isRecentPost(post.createdAt),
    badge: getOfficerPostCategoryLabel(post.category),
    canPin: canManageOfficerPost(user, post.authorId),
  }
}
