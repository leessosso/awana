import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuthStore } from '../../store/authStore'
import { canManageNews } from '../../utils/permissions'
import {
  createNews,
  deleteNews,
  listNews,
  updateNews,
} from '../../services/newsService'
import type { NewsItem } from '../../models/NewsItem'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { cn } from '../../lib/utils'

function todayIso() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const fieldClass =
  'flex min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

export default function NewsPage() {
  const user = useAuthStore((state) => state.user)
  const { hash } = useLocation()
  const titleRef = useRef<HTMLInputElement>(null)
  const allowed = canManageNews(user)
  const [items, setItems] = useState<NewsItem[]>([])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [date, setDate] = useState(todayIso)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  const load = async () => {
    setIsLoading(true)
    try {
      setItems(await listNews())
    } catch (error) {
      notifyError(errorText(error, '소식을 불러오지 못했습니다.'))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (!allowed) {
      setIsLoading(false)
      return
    }
    void load()
  }, [allowed])

  useEffect(() => {
    if (hash !== '#compose' || !allowed) return
    document.getElementById('compose')?.scrollIntoView()
    titleRef.current?.focus()
  }, [hash, allowed])

  const resetForm = () => {
    setTitle('')
    setBody('')
    setDate(todayIso())
    setEditingId(null)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!user) return
    setIsSaving(true)
    try {
      const input = {
        title,
        body,
        date,
        authorName: user.guardianName || user.displayName,
      }
      if (editingId) {
        await updateNews(editingId, input)
        notifySuccess('소식을 수정했습니다.')
      } else {
        await createNews(input, user.uid)
        notifySuccess('소식을 등록했습니다.')
      }
      resetForm()
      await load()
    } catch (error) {
      notifyError(errorText(error, '소식을 저장하지 못했습니다.'))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (item: NewsItem) => {
    if (!window.confirm(`"${item.title}" 소식을 삭제할까요?`)) return
    try {
      await deleteNews(item.id)
      if (editingId === item.id) resetForm()
      notifySuccess('소식을 삭제했습니다.')
      await load()
    } catch (error) {
      notifyError(errorText(error, '소식을 삭제하지 못했습니다.'))
    }
  }

  if (!allowed) {
    return (
      <p className="py-6 text-sm text-muted-foreground">
        소식은 선생님이 작성합니다.
      </p>
    )
  }

  return (
    <div className="space-y-6 py-4">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">소식·공지</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          학부모 대시보드에 최신 소식이 표시됩니다.
        </p>
      </div>

      <Card id="compose" className="scroll-mt-20">
        <CardHeader>
          <CardTitle className="text-xl">
            {editingId ? '소식 수정' : '새 소식'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              ref={titleRef}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="제목"
              aria-label="제목"
              required
              disabled={isSaving}
            />
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="내용"
              aria-label="내용"
              required
              disabled={isSaving}
              className={fieldClass}
            />
            <Input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              aria-label="날짜"
              required
              disabled={isSaving}
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit" disabled={isSaving}>
                {isSaving ? '저장 중...' : editingId ? '수정 저장' : '등록'}
              </Button>
              {editingId ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetForm}
                  disabled={isSaving}
                >
                  취소
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      ) : null}

      {!isLoading && items.length === 0 ? (
        <p className="text-sm text-muted-foreground">등록된 소식이 없습니다.</p>
      ) : null}

      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.id} className={cn(editingId === item.id && 'border-primary')}>
            <CardHeader className="p-4 sm:p-6">
              <p className="text-xs text-muted-foreground">
                {item.date} · {item.authorName}
              </p>
              <CardTitle className="text-lg">{item.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
              <p className="whitespace-pre-wrap text-sm">{item.body}</p>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingId(item.id)
                    setTitle(item.title)
                    setBody(item.body)
                    setDate(item.date)
                  }}
                >
                  수정
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleDelete(item)}
                >
                  삭제
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
