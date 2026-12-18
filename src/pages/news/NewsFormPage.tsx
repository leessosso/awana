import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageTitle } from '../../components/ui/PageTitle'
import { Checkbox } from '../../components/ui/checkbox'
import { Input } from '../../components/ui/Input'
import { confirmDiscard } from '../../components/board/boardModel'
import { useBoardQuery } from '../../components/board/useBoardQuery'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { createNews, getNews, updateNews } from '../../services/newsService'
import { useAuthStore } from '../../store/authStore'
import { canManageNews, canManageNewsPost } from '../../utils/permissions'

const textAreaClass =
  'flex min-h-40 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'

interface Draft {
  title: string
  body: string
  date: string
  pinned: boolean
}

function todayIso() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function emptyDraft(): Draft {
  return { title: '', body: '', date: todayIso(), pinned: false }
}

function sameDraft(left: Draft, right: Draft) {
  return (
    left.title === right.title &&
    left.body === right.body &&
    left.date === right.date &&
    left.pinned === right.pinned
  )
}

export default function NewsFormPage() {
  const { newsId } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const { listQuery } = useBoardQuery()
  const isEdit = Boolean(newsId)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [baseline, setBaseline] = useState<Draft>(emptyDraft)
  const [isLoading, setIsLoading] = useState(isEdit)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!newsId) return
    let cancelled = false
    setIsLoading(true)
    getNews(newsId)
      .then((item) => {
        if (cancelled) return
        if (!item) {
          notifyError('소식을 찾지 못했습니다.')
          navigate(`/news${listQuery}`, { replace: true })
          return
        }
        if (!canManageNewsPost(user, item.createdBy)) {
          notifyError('이 소식을 수정할 권한이 없습니다.')
          navigate(`/news/${item.id}${listQuery}`, { replace: true })
          return
        }
        const next = {
          title: item.title,
          body: item.body,
          date: item.date || todayIso(),
          pinned: item.pinned,
        }
        setDraft(next)
        setBaseline(next)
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
  }, [newsId, navigate, listQuery, user])

  if (!canManageNews(user)) {
    return <Navigate to="/news" replace />
  }

  const dirty = !sameDraft(draft, baseline)
  const backTo = newsId ? `/news/${newsId}${listQuery}` : `/news${listQuery}`

  const handleCancel = () => {
    if (!confirmDiscard(dirty)) return
    navigate(backTo)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!user) {
      notifyError('로그인이 필요합니다.')
      return
    }
    const input = {
      title: draft.title,
      body: draft.body,
      date: draft.date,
      pinned: draft.pinned,
      authorName: user.guardianName || user.displayName,
    }
    setIsSaving(true)
    try {
      if (newsId) {
        await updateNews(newsId, input)
        notifySuccess('소식을 수정했습니다.')
        navigate(`/news/${newsId}${listQuery}`)
      } else {
        const id = await createNews(input, user.uid)
        notifySuccess('소식을 등록했습니다.')
        navigate(`/news/${id}${listQuery}`)
      }
    } catch (error) {
      notifyError(errorText(error, '소식을 저장하지 못했습니다.'))
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <p className="py-6 text-sm text-muted-foreground">불러오는 중...</p>
  }

  return (
    <div className="space-y-6 py-4">
      <button
        type="button"
        onClick={handleCancel}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        {newsId ? '글 보기' : '목록'}
      </button>
      <PageTitle>{isEdit ? '소식 수정' : '새 소식'}</PageTitle>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">제목</span>
          <Input
            value={draft.title}
            onChange={(event) =>
              setDraft((current) => ({ ...current, title: event.target.value }))
            }
            required
            autoFocus
            disabled={isSaving}
            placeholder="제목"
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">내용</span>
          <textarea
            className={textAreaClass}
            value={draft.body}
            onChange={(event) =>
              setDraft((current) => ({ ...current, body: event.target.value }))
            }
            required
            disabled={isSaving}
            placeholder="내용"
            aria-label="내용"
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">날짜</span>
          <Input
            type="date"
            value={draft.date}
            onChange={(event) =>
              setDraft((current) => ({ ...current, date: event.target.value }))
            }
            required
            disabled={isSaving}
            aria-label="날짜"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={draft.pinned}
            onCheckedChange={(value) =>
              setDraft((current) => ({ ...current, pinned: value === true }))
            }
            disabled={isSaving}
          />
          상단 고정
        </label>
        <p className="text-xs text-muted-foreground">
          고정된 글은 모든 목록 페이지 맨 위에 표시됩니다.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={isSaving}>
            {isSaving ? '저장 중...' : '저장'}
          </Button>
          <Button type="button" variant="outline" onClick={handleCancel} disabled={isSaving}>
            취소
          </Button>
        </div>
      </form>
    </div>
  )
}
