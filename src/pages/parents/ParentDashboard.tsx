import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Club } from '../../constants'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { PageTitle } from '../../components/ui/PageTitle'
import { Input } from '../../components/ui/Input'
import { useAuthStore } from '../../store/authStore'
import { UserRole } from '../../models/User'
import type { ParentLink } from '../../models/ParentLink'
import type { NewsItem } from '../../models/NewsItem'
import type { Student } from '../../models/Student'
import type { Attendance } from '../../models/Attendance'
import { AttendanceStatus } from '../../models/Attendance'
import type { HandbookProgress } from '../../models/HandbookProgress'
import type { StudentHandbookSummary } from '../../models/SparksHandbookProgress'
import { SPARKS_HANDBOOKS } from '../../constants/sparksHandbooks'
import {
  SPARKS_JEWEL_TOTAL,
  SPARKS_RANK_TOTAL,
} from '../../lib/sparks/sparksProgressPlan'
import { getStudent } from '../../services/studentService'
import { getAttendanceByStudent } from '../../services/attendanceService'
import { listSemesters } from '../../services/semesterService'
import type { Semester } from '../../models/Semester'
import {
  formatAttendanceRate,
  pickCurrentSemester,
  studentSemesterAttendance,
} from '../../utils/attendanceRate'
import { koreanDateKey } from '../../utils/date'
import { getHandbookProgressByStudent } from '../../services/handbookService'
import { getStudentHandbookSummary } from '../../services/sparksHandbookService'
import { RecentNewsList } from '../../components/board/RecentNewsList'
import { formatBoardDay } from '../../components/board/boardModel'
import { listNews, sortNewsItems } from '../../services/newsService'
import {
  createParentLink,
  displayNameFromLinks,
  listParentLinksByParent,
} from '../../services/parentLinkService'
import { formatDateShort } from '../../utils/date'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { cn } from '../../lib/utils'
import { ProfileAvatar } from '../../components/photos/ProfileAvatar'

interface ChildRecord {
  link: ParentLink
  student: Student | null
  attendance: Attendance[]
  sparks: StudentHandbookSummary | null
  handbook: HandbookProgress[]
  semester: Semester | null
}

function sparksHasProgress(summary: StudentHandbookSummary | null) {
  if (!summary) return false
  return SPARKS_HANDBOOKS.some((handbook) => {
    const phase = summary.phases[handbook.id]
    return (
      phase.rankCompleted +
        phase.redCompleted +
        phase.greenCompleted +
        phase.reviewCompleted +
        phase.workbookCompleted >
      0
    )
  })
}

function attendanceLabel(status: AttendanceStatus) {
  return status === AttendanceStatus.PRESENT ? '출석' : '결석'
}

export default function ParentDashboard() {
  const user = useAuthStore((state) => state.user)
  const updateUser = useAuthStore((state) => state.updateUser)
  const [links, setLinks] = useState<ParentLink[]>([])
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [news, setNews] = useState<NewsItem[]>([])
  const [activeStudentId, setActiveStudentId] = useState('')
  const [extraChildName, setExtraChildName] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isRequesting, setIsRequesting] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const parentUid = user?.role === UserRole.PARENT ? user.uid : ''

  useEffect(() => {
    if (!parentUid) return
    const parent = useAuthStore.getState().user
    if (!parent || parent.role !== UserRole.PARENT) return
    const parentId = parent.uid
    const guardian = parent.parentGuardian
    const currentName = parent.displayName
    let cancelled = false

    async function load() {
      setIsLoading(true)
      try {
        const [parentLinks, newsItems] = await Promise.all([
          listParentLinksByParent(parentId),
          listNews().catch(() => [] as NewsItem[]),
        ])
        if (cancelled) return
        setLinks(parentLinks)
        setNews(sortNewsItems(newsItems).slice(0, 5))

        if (guardian) {
          const label = displayNameFromLinks(guardian, parentLinks)
          if (label && label !== currentName) {
            updateUser({ displayName: label })
          }
        }

        const approved = parentLinks.filter(
          (link) => link.status === 'approved' && link.studentId,
        )
        const semesters = await listSemesters().catch(() => [] as Semester[])
        const currentSemester = pickCurrentSemester(semesters, koreanDateKey())
        const records = await Promise.all(
          approved.map(async (link) => {
            const studentId = link.studentId || ''
            const [student, attendance, sparks, handbook] = await Promise.all([
              getStudent(studentId).catch(() => null),
              getAttendanceByStudent(studentId).catch(() => [] as Attendance[]),
              getStudentHandbookSummary(studentId).catch(() => null),
              getHandbookProgressByStudent(studentId).catch(
                () => [] as HandbookProgress[],
              ),
            ])
            return {
              link,
              student,
              attendance,
              sparks,
              handbook,
              semester: currentSemester,
            }
          }),
        )
        if (cancelled) return
        setChildren(records)
        setActiveStudentId((current) => {
          if (records.some((record) => record.link.studentId === current)) {
            return current
          }
          return records[0]?.link.studentId || ''
        })
      } catch (error) {
        if (!cancelled) {
          notifyError(errorText(error, '자녀 정보를 불러오지 못했습니다.'))
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [parentUid, reloadKey, updateUser])

  const pending = links.filter((link) => link.status === 'pending')
  const active =
    children.find((record) => record.link.studentId === activeStudentId) ||
    children[0]
  const showSparks =
    active?.student?.club === Club.SPARKS || sparksHasProgress(active?.sparks || null)
  const showHandbook =
    !!active &&
    (active.student?.club !== Club.SPARKS || active.handbook.length > 0)

  const handleRequestChild = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!user?.parentGuardian || !user.phoneNumber) {
      notifyError('학부모 계정 정보가 없어 자녀를 추가할 수 없습니다.')
      return
    }
    setIsRequesting(true)
    try {
      await createParentLink({
        parentUid: user.uid,
        parentName: user.guardianName || user.displayName,
        parentGuardian: user.parentGuardian,
        phoneNumber: user.phoneNumber,
        requestedChildName: extraChildName,
      })
      setExtraChildName('')
      notifySuccess('자녀 연결을 요청했습니다.')
      setReloadKey((current) => current + 1)
    } catch (error) {
      notifyError(errorText(error, '자녀 연결을 요청하지 못했습니다.'))
    } finally {
      setIsRequesting(false)
    }
  }

  return (
    <div className="space-y-6 py-4">
      <div>
        <PageTitle>
          {user?.displayName || '학부모'}
        </PageTitle>
        <p className="mt-1 text-sm text-muted-foreground">
          승인된 자녀의 출석과 핸드북 진도, 교회 소식을 볼 수 있습니다.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      ) : null}

      {!isLoading && children.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">선생님 승인 대기 중</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              선생님이 자녀 이름을 확인하고 연결하면 출석 기록과 핸드북 진도가
              여기에 나타납니다.
            </p>
            {pending.length > 0 ? (
              <ul className="space-y-1">
                {pending.map((link) => (
                  <li key={link.id}>{link.requestedChildName}</li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                대기 중인 연결 요청이 없습니다. 아래에서 자녀를 다시 요청할 수
                있습니다.
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {!isLoading && children.length > 0 && pending.length > 0 ? (
        <Card>
          <CardContent className="space-y-2 p-4 text-sm sm:p-6">
            <p className="font-medium">선생님 승인 대기 중</p>
            <p className="text-muted-foreground">
              {pending.map((link) => link.requestedChildName).join(', ')}{' '}
              연결을 선생님이 확인하는 중입니다.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {children.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {children.map((record) => {
            const studentId = record.link.studentId || record.link.id
            const selected = studentId === (active?.link.studentId || '')
            return (
              <button
                key={record.link.id}
                type="button"
                className={cn(
                  'h-11 shrink-0 rounded-md border px-4 text-sm font-medium',
                  selected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-background',
                )}
                onClick={() => setActiveStudentId(studentId)}
              >
                {record.student?.name || record.link.studentName}
              </button>
            )
          })}
        </div>
      ) : null}

      {active ? (
        <ChildPanels
          record={active}
          showSparks={showSparks}
          showHandbook={showHandbook}
        />
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">소식·공지</h2>
          <Link
            to="/news"
            className="text-sm font-medium underline-offset-4 hover:underline"
          >
            전체 보기
          </Link>
        </div>
        <RecentNewsList
          items={news.map((item) => ({
            id: item.id,
            title: item.title,
            date: formatBoardDay(item.date || item.createdAt),
            to: `/news/${item.id}`,
            pinned: item.pinned,
          }))}
        />
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">다른 자녀 연결</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRequestChild} className="flex flex-col gap-3 sm:flex-row">
            <Input
              value={extraChildName}
              onChange={(event) => setExtraChildName(event.target.value)}
              placeholder="자녀 이름"
              aria-label="추가할 자녀 이름"
              required
              disabled={isRequesting}
            />
            <Button type="submit" disabled={isRequesting} className="sm:w-auto">
              {isRequesting ? '요청 중...' : '승인 요청'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function ChildPanels({
  record,
  showSparks,
  showHandbook,
}: {
  record: ChildRecord
  showSparks: boolean
  showHandbook: boolean
}) {
  const name = record.student?.name || record.link.studentName || '자녀'
  const attendance = record.attendance
    .slice()
    .sort((left, right) => right.date.getTime() - left.date.getTime())
    .slice(0, 12)
  const handbook = record.handbook
    .slice()
    .sort((left, right) => right.completedDate.getTime() - left.completedDate.getTime())

  return (
    <div className="space-y-4">
      <div className="flex min-w-0 items-center gap-3">
        {record.student?.id ? (
          <ProfileAvatar
            kind="student"
            id={record.student.id}
            name={name}
            className="h-12 w-12"
          />
        ) : null}
        <h2 className="text-xl font-semibold">{name}</h2>
      </div>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>출석 기록</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          {record.semester && record.student ? (
            <p className="mb-3 text-sm text-muted-foreground">
              {record.semester.name} 출석률{' '}
              {formatAttendanceRate(
                studentSemesterAttendance(
                  record.student.id,
                  record.attendance,
                  record.semester,
                ).rate,
              )}
            </p>
          ) : null}
          {attendance.length === 0 ? (
            <p className="text-sm text-muted-foreground">아직 출석 기록이 없습니다.</p>
          ) : (
            <ul className="divide-y">
              {attendance.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <span>{formatDateShort(item.date)}</span>
                  <span>{attendanceLabel(item.status)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>핸드북 진도</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4 pt-0 text-sm sm:p-6 sm:pt-0">
          {showSparks ? (
            record.sparks ? (
              <SparksProgress summary={record.sparks} />
            ) : (
              <p className="text-muted-foreground">
                아직 기록된 Sparks 진도가 없습니다.
              </p>
            )
          ) : null}
          {showHandbook ? (
            handbook.length === 0 ? (
              <p className="text-muted-foreground">아직 기록된 진도가 없습니다.</p>
            ) : (
              <ul className="divide-y">
                {handbook.map((item) => (
                  <li key={item.id} className="py-3">
                    <p className="font-medium">{item.unitTitle}</p>
                    <p className="text-muted-foreground">
                      {formatDateShort(item.completedDate)}
                    </p>
                  </li>
                ))}
              </ul>
            )
          ) : null}
          {!showSparks && !showHandbook ? (
            <p className="text-muted-foreground">아직 기록된 진도가 없습니다.</p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}

function SparksProgress({ summary }: { summary: StudentHandbookSummary }) {
  const started = SPARKS_HANDBOOKS.filter((handbook) => {
    const phase = summary.phases[handbook.id]
    return (
      phase.rankCompleted +
        phase.redCompleted +
        phase.greenCompleted +
        phase.reviewCompleted +
        phase.workbookCompleted >
        0 || summary.currentHandbook === handbook.id
    )
  })

  if (started.length === 0 && !summary.nextStep) {
    return <p className="text-muted-foreground">아직 기록된 Sparks 진도가 없습니다.</p>
  }

  return (
    <div className="space-y-3">
      {started.map((handbook) => {
        const phase = summary.phases[handbook.id]
        const jewels = phase.redCompleted + phase.greenCompleted
        return (
          <div key={handbook.id}>
            <p className="font-medium">{handbook.label}</p>
            <p className="text-muted-foreground">
              승급 {phase.rankCompleted}/{SPARKS_RANK_TOTAL} · 보석 {jewels}/
              {SPARKS_JEWEL_TOTAL}
              {phase.reviewTotal > 0
                ? ` · 복습 ${phase.reviewCompleted}/${phase.reviewTotal}`
                : ''}
            </p>
          </div>
        )
      })}
      {summary.nextStep ? <p>다음 진도: {summary.nextStep.label}</p> : null}
    </div>
  )
}
