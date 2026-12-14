import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Checkbox } from '../../components/ui/checkbox'
import { Input } from '../../components/ui/Input'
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
  OfficerPostCategory,
} from '../../models/OfficerPost'
import {
  createOfficerPost,
  getOfficerPost,
  updateOfficerPost,
} from '../../services/officerBoardService'
import { useAuthStore } from '../../store/authStore'
import { canManageOfficerPost } from '../../utils/permissions'

const textAreaClass =
  'flex min-h-40 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'

export default function OfficerPostFormPage() {
  const { postId } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const isEdit = Boolean(postId)
  const [category, setCategory] = useState<OfficerPostCategory>(
    OfficerPostCategory.GENERAL,
  )
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [links, setLinks] = useState('')
  const [pinned, setPinned] = useState(false)
  const [isLoading, setIsLoading] = useState(isEdit)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!postId) return
    let cancelled = false
    setIsLoading(true)
    getOfficerPost(postId)
      .then((post) => {
        if (cancelled) return
        if (!post) {
          notifyError('글을 찾지 못했습니다.')
          navigate('/officers', { replace: true })
          return
        }
        if (!canManageOfficerPost(user, post.authorId)) {
          notifyError('이 글은 수정할 수 없습니다.')
          navigate(`/officers/${post.id}`, { replace: true })
          return
        }
        setCategory(post.category)
        setTitle(post.title)
        setBody(post.body)
        setLinks(post.driveLinks.join('\n'))
        setPinned(post.pinned)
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
  }, [postId, navigate, user])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!user) {
      notifyError('로그인이 필요합니다.')
      return
    }

    const input = {
      category,
      title,
      body,
      driveLinks: links.split('\n'),
      pinned,
    }
    setIsSaving(true)
    try {
      if (postId) {
        await updateOfficerPost(postId, input)
        notifySuccess('글을 수정했습니다.')
        navigate(`/officers/${postId}`)
      } else {
        const id = await createOfficerPost(input, user)
        notifySuccess('글을 등록했습니다.')
        navigate(`/officers/${id}`)
      }
    } catch (error) {
      notifyError(errorText(error, '글을 저장하지 못했습니다.'))
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <p className="py-6 text-sm text-muted-foreground">불러오는 중...</p>
  }

  return (
    <div className="space-y-6 py-6">
      <Link to={postId ? `/officers/${postId}` : '/officers'} className="text-sm text-muted-foreground hover:text-foreground">
        {postId ? '글 보기' : '목록'}
      </Link>
      <h1 className="text-2xl font-semibold">{isEdit ? '글 수정' : '글쓰기'}</h1>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">분류</span>
          <Select
            value={category}
            onValueChange={(value) => setCategory(value as OfficerPostCategory)}
          >
            <SelectTrigger aria-label="분류">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OFFICER_POST_CATEGORIES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">제목</span>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            required
            placeholder="제목"
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">내용</span>
          <textarea
            className={textAreaClass}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            required
            placeholder="내용을 입력하세요"
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Google Drive 링크</span>
          <textarea
            className={`${textAreaClass} min-h-24`}
            value={links}
            onChange={(event) => setLinks(event.target.value)}
            placeholder={'https://drive.google.com/...\nhttps://docs.google.com/...'}
          />
          <span className="block text-xs text-muted-foreground">
            파일은 올리지 않습니다. 드라이브 주소를 한 줄에 하나씩 넣으세요.
          </span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={pinned}
            onCheckedChange={(value) => setPinned(value === true)}
          />
          목록 위에 고정
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={isSaving}>
            {isSaving ? '저장 중...' : '저장'}
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link to={postId ? `/officers/${postId}` : '/officers'}>취소</Link>
          </Button>
        </div>
      </form>
    </div>
  )
}
