import { useEffect, useMemo, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { UserRole, type User } from '../../models/User'
import type { NewsItem } from '../../models/NewsItem'
import type { ParentLink } from '../../models/ParentLink'
import type { StudentHandbookSummary } from '../../models/SparksHandbookProgress'
import type { HandbookProgress } from '../../models/HandbookProgress'
import { getStudents } from '../../services/studentService'
import { getTeachers } from '../../services/userService'
import { getAllAttendance } from '../../services/attendanceService'
import { getAllStudentSummaries } from '../../services/sparksHandbookService'
import { getHandbookProgresses } from '../../services/handbookService'
import { listNews } from '../../services/newsService'
import { listPendingParentLinks } from '../../services/parentLinkService'
import { getTeamActivitySessionByDate } from '../../services/teamActivityScoreService'
import { Club } from '../../constants'
import type { TeamActivityProgram } from '../../models/TeamActivityScore'
import { errorText, notifyError } from '../../lib/notify'
import { canReviewParentLinks } from '../../utils/permissions'
import { TeacherDashboardView } from './TeacherDashboardView'
import {
  buildTeacherDashboard,
  inferMeeting,
  programsForTeacher,
  type TeamScoreSnapshot,
} from './teacherDashboardModel'

interface LoadedData {
  students: Awaited<ReturnType<typeof getStudents>>
  attendances: Awaited<ReturnType<typeof getAllAttendance>>
  sparksSummaries: StudentHandbookSummary[]
  handbookProgress: HandbookProgress[]
  news: NewsItem[]
  pendingParentLinks: ParentLink[]
  teamScores: TeamScoreSnapshot[]
  teamScoresLoaded: boolean
  teachers: User[]
}

async function capture<T>(
  load: () => Promise<T>,
  fallback: T,
  message: string,
): Promise<{ value: T; error: string }> {
  try {
    return { value: await load(), error: '' }
  } catch (error) {
    return { value: fallback, error: errorText(error, message) }
  }
}

export default function TeacherDashboard() {
  const user = useAuthStore((state) => state.user)
  const [showAll, setShowAll] = useState(false)
  const [data, setData] = useState<LoadedData | null>(null)
  const [notices, setNotices] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!user || user.role === UserRole.PARENT) return
    const current = user
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setLoadError('')
      const [students, attendances, sparks, handbook, news, links, teachers] = await Promise.all([
        capture(getStudents, null, '학생 목록을 불러오지 못했습니다.'),
        capture(getAllAttendance, null, '출석을 불러오지 못했습니다.'),
        capture(
          getAllStudentSummaries,
          [] as StudentHandbookSummary[],
          'Sparks 진도를 불러오지 못했습니다.',
        ),
        capture(
          getHandbookProgresses,
          [] as HandbookProgress[],
          '핸드북 진도를 불러오지 못했습니다.',
        ),
        capture(listNews, [] as NewsItem[], '소식을 불러오지 못했습니다.'),
        canReviewParentLinks(current)
          ? capture(
              listPendingParentLinks,
              [] as ParentLink[],
              '학부모 승인 대기를 불러오지 못했습니다.',
            )
          : Promise.resolve({ value: [] as ParentLink[], error: '' }),
        capture(getTeachers, [] as User[], '선생님 목록을 불러오지 못했습니다.'),
      ])

      if (cancelled) return
      if (!students.value || !attendances.value) {
        const message =
          students.error || attendances.error || '대시보드를 불러오지 못했습니다.'
        setLoadError(message)
        notifyError(message)
        setIsLoading(false)
        return
      }

      const partial = [sparks.error, handbook.error, news.error, links.error, teachers.error].filter(
        Boolean,
      )
      let teamScores: TeamScoreSnapshot[] = []
      let teamScoresLoaded = false
      const meeting = inferMeeting(attendances.value)
      if (meeting.isToday) {
        try {
          const meetingDate = new Date(`${meeting.dateKey}T00:00:00Z`)
          teamScores = await Promise.all(
            programsForTeacher(current).map(async (program) => ({
              program,
              session: await getTeamActivitySessionByDate(
                meetingDate,
                (program === 'T&T' ? Club.TNT : Club.SPARKS) as TeamActivityProgram,
              ),
            })),
          )
          teamScoresLoaded = true
        } catch (error) {
          partial.push(errorText(error, '팀 점수를 불러오지 못했습니다.'))
        }
      }

      if (cancelled) return
      if (partial.length > 0) notifyError(partial[0])
      setNotices(partial)
      setData({
        students: students.value,
        attendances: attendances.value,
        sparksSummaries: sparks.value,
        handbookProgress: handbook.value,
        news: news.value,
        pendingParentLinks: links.value,
        teamScores,
        teamScoresLoaded,
        teachers: teachers.value,
      })
      setIsLoading(false)
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  const view = useMemo(() => {
    if (!user || !data) return null
    return buildTeacherDashboard({
      user,
      ...data,
      showAll,
    })
  }, [user, data, showAll])

  if (isLoading) {
    return <p className="py-4 text-sm text-muted-foreground">불러오는 중...</p>
  }

  if (loadError || !view) {
    return (
      <p className="py-4 text-sm text-muted-foreground">
        {loadError || '대시보드를 불러오지 못했습니다.'}
      </p>
    )
  }

  return (
    <TeacherDashboardView
      view={view}
      showAll={showAll}
      onToggleScope={setShowAll}
      notices={notices}
    />
  )
}
