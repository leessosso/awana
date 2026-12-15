import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams, useParams } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { BoardDetail } from '../../components/board/BoardDetail'
import {
  boardListQuery,
  formatBoardDay,
  neighborPosts,
  wasPostEdited,
} from '../../components/board/boardModel'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import type { NewsItem } from '../../models/NewsItem'
import { deleteNews, getNews, listNews } from '../../services/newsService'
import { useAuthStore } from '../../store/authStore'
import { canManageNewsPost } from '../../utils/permissions'

export default function NewsDetailPage() {
  const { newsId } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const listQuery = boardListQuery(params)
  const user = useAuthStore((state) => state.user)
  const [item, setItem] = useState<NewsItem | null>(null)
  const [items, setItems] = useState<NewsItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)
  const canManage = item ? canManageNewsPost(user, item.createdBy) : false

  useEffect(() => {
    if (!newsId) return
    let cancelled = false
    setIsLoading(true)
    Promise.all([getNews(newsId), listNews()])
      .then(([next, list]) => {
        if (cancelled) return
        if (!next) {
          notifyError('소식을 찾지 못했습니다.')
          navigate(`/news${listQuery}`, { replace: true })
          return
        }
        setItem(next)
        setItems(list)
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
  }, [newsId, navigate, listQuery])

  const handleDelete = async () => {
    if (!item) return
    if (!window.confirm(`"${item.title}" 소식을 삭제할까요?`)) return
    setIsDeleting(true)
    try {
      await deleteNews(item.id)
      notifySuccess('소식을 삭제했습니다.')
      navigate(`/news${listQuery}`, { replace: true })
    } catch (error) {
      notifyError(errorText(error, '소식을 삭제하지 못했습니다.'))
      setIsDeleting(false)
    }
  }

  const listHref = `/news${listQuery}`

  if (isLoading) {
    return <p className="py-6 text-sm text-muted-foreground">불러오는 중...</p>
  }

  if (!item) {
    return (
      <p className="py-6 text-sm text-muted-foreground">
        소식을 불러오지 못했습니다.{' '}
        <Link to={listHref} className="underline">
          목록
        </Link>
      </p>
    )
  }

  const { prev, next } = neighborPosts(items, item.id)

  return (
    <BoardDetail
      title={item.title}
      meta={`${item.authorName || '선생님'} · ${formatBoardDay(item.date || item.createdAt)}`}
      edited={wasPostEdited(item.createdAt, item.updatedAt)}
      body={item.body}
      listHref={listHref}
      prev={prev ? { href: `/news/${prev.id}${listQuery}`, title: prev.title } : null}
      next={next ? { href: `/news/${next.id}${listQuery}`, title: next.title } : null}
      badges={item.pinned ? <Badge variant="secondary">공지</Badge> : undefined}
      actions={
        canManage ? (
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" asChild>
              <Link to={`/news/${item.id}/edit${listQuery}`}>수정</Link>
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? '삭제 중...' : '삭제'}
            </Button>
          </div>
        ) : undefined
      }
    />
  )
}
