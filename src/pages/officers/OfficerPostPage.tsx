import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { getOfficerPostCategoryLabel, type OfficerPost } from '../../models/OfficerPost'
import {
  deleteOfficerPost,
  getOfficerPost,
} from '../../services/officerBoardService'
import { useAuthStore } from '../../store/authStore'
import { canManageOfficerPost } from '../../utils/permissions'
import { DriveLinkChips } from './DriveLinkChips'
import {
  formatOfficerPostDate,
  officerAuthorLabel,
  wasOfficerPostEdited,
} from './officerPostText'

export default function OfficerPostPage() {
  const { postId } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const [post, setPost] = useState<OfficerPost | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    if (!postId) return
    let cancelled = false
    setIsLoading(true)
    getOfficerPost(postId)
      .then((next) => {
        if (cancelled) return
        if (!next) {
          notifyError('글을 찾지 못했습니다.')
          navigate('/officers', { replace: true })
          return
        }
        setPost(next)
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
  }, [postId, navigate])

  const canManage = post ? canManageOfficerPost(user, post.authorId) : false

  const handleDelete = async () => {
    if (!post) return
    if (!window.confirm('이 글을 삭제할까요?')) return
    setIsDeleting(true)
    try {
      await deleteOfficerPost(post.id)
      notifySuccess('글을 삭제했습니다.')
      navigate('/officers', { replace: true })
    } catch (error) {
      notifyError(errorText(error, '글을 삭제하지 못했습니다.'))
      setIsDeleting(false)
    }
  }

  if (isLoading) {
    return <p className="py-6 text-sm text-muted-foreground">불러오는 중...</p>
  }

  if (!post) return null

  const edited = wasOfficerPostEdited(post.createdAt, post.updatedAt)

  return (
    <article className="space-y-6 py-6">
      <Link to="/officers" className="text-sm text-muted-foreground hover:text-foreground">
        목록
      </Link>
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {post.pinned ? <Badge variant="secondary">고정</Badge> : null}
          <Badge variant="outline">{getOfficerPostCategoryLabel(post.category)}</Badge>
        </div>
        <h1 className="text-2xl font-semibold">{post.title}</h1>
        <p className="text-sm text-muted-foreground">
          {officerAuthorLabel(post)}
          <br />
          작성 {formatOfficerPostDate(post.createdAt)}
          {edited ? ` · 수정 ${formatOfficerPostDate(post.updatedAt)}` : ''}
        </p>
      </header>
      <p className="whitespace-pre-wrap text-sm leading-6">{post.body}</p>
      {post.driveLinks.length > 0 ? (
        <div className="space-y-2">
          <h2 className="text-sm font-medium">드라이브 링크</h2>
          <DriveLinkChips links={post.driveLinks} />
        </div>
      ) : null}
      {canManage ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to={`/officers/${post.id}/edit`}>수정</Link>
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? '삭제 중...' : '삭제'}
          </Button>
        </div>
      ) : null}
    </article>
  )
}
