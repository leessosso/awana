import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { BoardDetail } from '../../components/board/BoardDetail'
import {
  boardListQuery,
  neighborPosts,
  wasPostEdited,
} from '../../components/board/boardModel'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { getOfficerPostCategoryLabel, type OfficerPost } from '../../models/OfficerPost'
import {
  deleteOfficerPost,
  getOfficerPost,
  listOfficerPosts,
} from '../../services/officerBoardService'
import { useAuthStore } from '../../store/authStore'
import { canManageOfficerPost } from '../../utils/permissions'
import { DriveLinkChips } from './DriveLinkChips'
import { formatOfficerPostDate, officerAuthorLabel } from './officerPostText'

export default function OfficerPostPage() {
  const { postId } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const listQuery = boardListQuery(params)
  const user = useAuthStore((state) => state.user)
  const [post, setPost] = useState<OfficerPost | null>(null)
  const [posts, setPosts] = useState<OfficerPost[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    if (!postId) return
    let cancelled = false
    setIsLoading(true)
    Promise.all([getOfficerPost(postId), listOfficerPosts()])
      .then(([next, list]) => {
        if (cancelled) return
        if (!next) {
          notifyError('글을 찾지 못했습니다.')
          navigate(`/officers${listQuery}`, { replace: true })
          return
        }
        setPost(next)
        setPosts(list)
      })
      .catch((error) => {
        if (!cancelled) notifyError(errorText(error, '글을 불러오지 못했습니다.'))
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [postId, navigate, listQuery])

  const handleDelete = async () => {
    if (!post) return
    if (!window.confirm('이 글을 삭제할까요?')) return
    setIsDeleting(true)
    try {
      await deleteOfficerPost(post.id)
      notifySuccess('글을 삭제했습니다.')
      navigate(`/officers${listQuery}`, { replace: true })
    } catch (error) {
      notifyError(errorText(error, '글을 삭제하지 못했습니다.'))
      setIsDeleting(false)
    }
  }

  const listHref = `/officers${listQuery}`

  if (isLoading) {
    return <p className="py-6 text-sm text-muted-foreground">불러오는 중...</p>
  }

  if (!post) {
    return (
      <p className="py-6 text-sm text-muted-foreground">
        글을 불러오지 못했습니다.{' '}
        <Link to={listHref} className="underline">
          목록
        </Link>
      </p>
    )
  }

  const canManage = canManageOfficerPost(user, post.authorId)
  const { prev, next } = neighborPosts(posts, post.id)
  const edited = wasPostEdited(post.createdAt, post.updatedAt)

  return (
    <BoardDetail
      title={post.title}
      meta={`${officerAuthorLabel(post)} · ${formatOfficerPostDate(post.createdAt)}`}
      edited={edited}
      body={post.body}
      listHref={listHref}
      prev={
        prev ? { href: `/officers/${prev.id}${listQuery}`, title: prev.title } : null
      }
      next={
        next ? { href: `/officers/${next.id}${listQuery}`, title: next.title } : null
      }
      badges={
        <div className="flex flex-wrap items-center gap-2">
          {post.pinned ? <Badge variant="secondary">고정</Badge> : null}
          <Badge variant="outline">{getOfficerPostCategoryLabel(post.category)}</Badge>
        </div>
      }
      extra={
        post.driveLinks.length > 0 ? (
          <div className="space-y-2">
            <h2 className="text-sm font-medium">드라이브 링크</h2>
            <DriveLinkChips links={post.driveLinks} />
          </div>
        ) : null
      }
      actions={
        canManage ? (
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" asChild>
              <Link to={`/officers/${post.id}/edit${listQuery}`}>수정</Link>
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
