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
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import type { TeacherPost } from '../../models/TeacherPost'
import {
  listTeacherPosts,
  setTeacherPostPinned,
  sortTeacherPosts,
} from '../../services/teacherBoardService'
import { useAuthStore } from '../../store/authStore'
import { canAccessTeacherBoard } from '../../utils/permissions'

export default function TeacherBoardPage() {
  const user = useAuthStore((state) => state.user)
  const canPin = canAccessTeacherBoard(user)
  const { q, page, listQuery, setQuery, setPage } = useBoardQuery()
  const [posts, setPosts] = useState<TeacherPost[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [pinningId, setPinningId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    listTeacherPosts()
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

  const filtered = useMemo(
    () =>
      filterByKeyword(posts, q, (post) => [post.title, post.body, post.authorName]),
    [posts, q],
  )
  const view = paginateBoard(filtered, page)

  useEffect(() => {
    if (isLoading || page === view.page) return
    setPage(view.page, true)
  }, [isLoading, page, view.page, setPage])

  const rows: BoardListItem[] = [
    ...view.pinned.map((post) => toRow(post, null, canPin, listQuery)),
    ...view.pageItems.map((post, index) =>
      toRow(
        post,
        boardNumber(view.regularCount, view.start, index),
        canPin,
        listQuery,
      ),
    ),
  ]

  const handleTogglePin = async (row: BoardListItem) => {
    const current = posts.find((post) => post.id === row.id)
    if (!current) return
    setPinningId(row.id)
    try {
      await setTeacherPostPinned(current.id, !current.pinned)
      setPosts((prev) =>
        sortTeacherPosts(
          prev.map((post) =>
            post.id === current.id ? { ...post, pinned: !current.pinned } : post,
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
      title="선생님 게시판"
      description="선생님, 임원, 관리자가 함께 보는 게시판입니다. 학부모는 볼 수 없습니다."
      query={q}
      onQueryChange={setQuery}
      searchPlaceholder="제목, 내용, 작성자 검색"
      rows={rows}
      isLoading={isLoading}
      isEmpty={!isLoading && posts.length === 0}
      isNoResult={!isLoading && posts.length > 0 && filtered.length === 0}
      emptyText="아직 게시글이 없습니다."
      noResultText="검색 결과가 없습니다."
      page={view.page}
      pageCount={view.pageCount}
      onPageChange={(next) => setPage(next)}
      totalCount={filtered.length}
      writeHref={`/teachers-board/new${listQuery}`}
      onTogglePin={(row) => void handleTogglePin(row)}
      pinningId={pinningId}
    />
  )
}

function toRow(
  post: TeacherPost,
  number: number | null,
  canPin: boolean,
  listQuery: string,
): BoardListItem {
  return {
    id: post.id,
    pinned: post.pinned,
    number,
    pinLabel: '고정',
    title: post.title,
    href: `/teachers-board/${post.id}${listQuery}`,
    author: post.authorName,
    dateLabel: formatBoardDay(post.createdAt),
    isNew: isRecentPost(post.createdAt),
    canPin,
  }
}
