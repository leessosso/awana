import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select'
import { errorText, notifyError } from '../../lib/notify'
import {
  OFFICER_POST_CATEGORIES,
  getOfficerPostCategoryLabel,
  type OfficerPost,
} from '../../models/OfficerPost'
import { listOfficerPosts } from '../../services/officerBoardService'
import { DriveLinkChips } from './DriveLinkChips'
import {
  formatOfficerPostDate,
  officerAuthorLabel,
  wasOfficerPostEdited,
} from './officerPostText'

const ALL_CATEGORIES = 'all'

export default function OfficerBoardPage() {
  const [posts, setPosts] = useState<OfficerPost[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>(ALL_CATEGORIES)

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
    const query = search.trim().toLowerCase()
    return posts.filter((post) => {
      if (category !== ALL_CATEGORIES && post.category !== category) return false
      if (!query) return true
      return [post.title, post.body, post.authorName].some((value) =>
        value.toLowerCase().includes(query),
      )
    })
  }, [posts, search, category])

  return (
    <div className="space-y-6 py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">임원 게시판</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            임원과 관리자만 회계, 자료, 일반 글을 볼 수 있습니다.
          </p>
        </div>
        <Button asChild>
          <Link to="/officers/new">글쓰기</Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="제목, 내용, 작성자 검색"
          aria-label="게시글 검색"
        />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger aria-label="분류">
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
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      ) : filtered.length === 0 ? (
        <p className="rounded-lg border px-4 py-8 text-center text-sm text-muted-foreground">
          {posts.length === 0
            ? '아직 게시글이 없습니다.'
            : '검색 결과가 없습니다.'}
        </p>
      ) : (
        <div className="space-y-3">
          {filtered.map((post) => {
            const edited = wasOfficerPostEdited(post.createdAt, post.updatedAt)
            return (
              <article key={post.id} className="rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  {post.pinned ? <Badge variant="secondary">고정</Badge> : null}
                  <Badge variant="outline">
                    {getOfficerPostCategoryLabel(post.category)}
                  </Badge>
                </div>
                <h2 className="mt-2 text-lg font-semibold">
                  <Link to={`/officers/${post.id}`} className="hover:underline">
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground">
                  {post.body}
                </p>
                {post.driveLinks.length > 0 ? (
                  <div className="mt-3">
                    <DriveLinkChips links={post.driveLinks} />
                  </div>
                ) : null}
                <p className="mt-3 text-xs text-muted-foreground">
                  {officerAuthorLabel(post)} ·{' '}
                  {edited ? '수정' : '작성'}{' '}
                  {formatOfficerPostDate(edited ? post.updatedAt : post.createdAt)}
                </p>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
