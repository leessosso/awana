import { Club } from '../../constants'
import { getTeacherProgramLabel, getTeacherTeamLabel } from '../../constants/teacherAssignment'
import { AttendanceStatus, type Attendance } from '../../models/Attendance'
import type { HandbookProgress } from '../../models/HandbookProgress'
import { formatBoardDay } from '../../components/board/boardModel'
import type { NewsItem } from '../../models/NewsItem'
import { sortNewsItems } from '../../services/newsService'
import type { ParentLink } from '../../models/ParentLink'
import type { StudentHandbookSummary } from '../../models/SparksHandbookProgress'
import type { Student } from '../../models/Student'
import type { TeamActivitySession } from '../../models/TeamActivityScore'
import type { TeacherProgram, TeacherTeam, User } from '../../models/User'
import { canManageNews, canReviewParentLinks } from '../../utils/permissions'
import {
  isAssignedToTeacher,
  resolveStudentTeam,
  studentMatchesTeacherScope,
  type TeacherTeamSource,
} from '../../utils/studentTeam'

/** 최근 모임부터 결석이 이어서 이 횟수 이상이면 챙긴다. */
export const ABSENCE_STREAK = 2
/** 이 일수 동안 새 통과 기록이 없으면 진도가 멈춘 것으로 본다. */
export const HANDBOOK_STALL_DAYS = 21
const WATCH_LIMIT = 8
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const
const TNT_MARK_PREFIXES = ['tnt_discovery_', 'tnt_silver_', 'tnt_gold_']

export interface TeamScoreSnapshot {
  program: TeacherProgram
  session: TeamActivitySession | null
}

export interface TeacherDashboardInput {
  user: User
  students: Student[]
  attendances: Attendance[]
  sparksSummaries: StudentHandbookSummary[]
  handbookProgress: HandbookProgress[]
  news: NewsItem[]
  pendingParentLinks: ParentLink[]
  teamScores: TeamScoreSnapshot[]
  teamScoresLoaded: boolean
  /** 학생 team이 비어 있을 때 담당 선생님 팀으로 실제 팀을 정한다. */
  teachers: readonly TeacherTeamSource[]
  showAll: boolean
  now?: Date
}

export interface DashboardTask {
  id: string
  title: string
  detail: string
  to: string
  action: string
}

export interface WatchStudentRow {
  id: string
  name: string
  meta: string
  reasons: string[]
  to: string
}

export interface AssignedStudentRow {
  id: string
  name: string
  meta: string
  to: string
}

export interface DashboardNewsRow {
  id: string
  date: string
  title: string
  to: string
  pinned: boolean
}

export interface SummaryStat {
  label: string
  value: string
  to?: string
}

export interface TeacherDashboardView {
  greeting: string
  subtitle: string
  canToggleScope: boolean
  summary: SummaryStat[]
  tasks: DashboardTask[]
  meetingTitle: string
  meetingDetail: string
  meetingLinks: { label: string; to: string }[]
  watchNote: string
  watchStudents: WatchStudentRow[]
  watchHiddenCount: number
  assignedStudents: AssignedStudentRow[]
  news: DashboardNewsRow[]
  canWriteNews: boolean
}

export interface MeetingInfo {
  dateKey: string
  isToday: boolean
  weekdayLabel: string
  detail: string
  headline: string
}

export function koreanTodayKey(now = new Date()): string {
  const koreanTime = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  return koreanTime.toISOString().slice(0, 10)
}

export function attendanceDateKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function programsForTeacher(user: User): TeacherProgram[] {
  if (user.program === 'T&T' || user.program === 'Sparks') return [user.program]
  return ['Sparks', 'T&T']
}

export function inferMeeting(attendances: Attendance[], now = new Date()): MeetingInfo {
  const today = koreanTodayKey(now)
  const dates = [
    ...new Set(
      attendances
        .map((item) => attendanceDateKey(item.date))
        .filter((key) => key <= today),
    ),
  ].sort()

  if (dates.length === 0) {
    return meetingFrom(today, today, false, '출석이 기록된 수업이 아직 없습니다. 바로가기는 오늘 날짜로 엽니다.')
  }

  const counts = [0, 0, 0, 0, 0, 0, 0]
  dates.forEach((key) => {
    counts[weekdayIndex(key)] += 1
  })
  let best = 0
  for (let index = 1; index < counts.length; index += 1) {
    if (counts[index] > counts[best]) best = index
  }
  const bestCount = counts[best]
  const runnerUp = Math.max(...counts.filter((_, index) => index !== best))
  const reliable = dates.length >= 2 && bestCount >= 2 && bestCount > runnerUp

  if (!reliable) {
    const latest = dates[dates.length - 1]
    const isToday = latest === today
    return meetingFrom(
      isToday ? today : latest,
      today,
      false,
      isToday
        ? '오늘 출석이 기록되어 있습니다. 같은 요일이 반복된 기록은 아직 부족합니다.'
        : `최근 출석 기록은 ${formatKey(latest)}입니다. 반복되는 수업 요일을 정하기에는 기록이 부족합니다.`,
    )
  }

  const delta = (best - weekdayIndex(today) + 7) % 7
  const dateKey = addDays(today, delta)
  return meetingFrom(
    dateKey,
    today,
    true,
    `출석이 기록된 ${dates.length}회 중 ${bestCount}회가 ${WEEKDAYS[best]}요일입니다.`,
  )
}

export function buildTeacherDashboard(input: TeacherDashboardInput): TeacherDashboardView {
  const now = input.now ?? new Date()
  const teachers = teachersForTeam(input.user, input.teachers)
  const meeting = inferMeeting(input.attendances, now)
  const canReview = canReviewParentLinks(input.user)
  const canToggleScope = Boolean(input.user.program || input.user.team)
  const active = input.students.filter(isActiveStudent)
  const scoped = active.filter((student) =>
    inScope(student, input.user, teachers, input.showAll, now),
  )
  const sparksByStudent = new Map(input.sparksSummaries.map((item) => [item.studentId, item]))
  const handbookByStudent = groupBy(input.handbookProgress, (item) => item.studentId)
  const sessionDates = sessionDateKeys(input.attendances, koreanTodayKey(now))
  const attendanceByStudentDate = groupBy(
    input.attendances,
    (item) => `${item.studentId}|${attendanceDateKey(item.date)}`,
  )

  const watch = scoped
    .map((student) =>
      watchStudent(student, {
        sessionDates,
        attendanceByStudentDate,
        sparksByStudent,
        handbookByStudent,
        teachers,
        now,
        today: koreanTodayKey(now),
      }),
    )
    .filter((item): item is WatchStudentRow & { rank: number } => item !== null)
    .sort((left, right) => right.rank - left.rank || left.name.localeCompare(right.name, 'ko'))

  const absentCount = watch.filter((item) => item.reasons.some((reason) => reason.includes('연속 결석'))).length
  const stallCount = watch.filter((item) => item.reasons.some((reason) => reason.includes('통과'))).length
  const presentToday = meeting.isToday
    ? scoped.filter((student) =>
        (attendanceByStudentDate.get(`${student.id}|${meeting.dateKey}`) || []).some(
          (item) => item.status === AttendanceStatus.PRESENT,
        ),
      ).length
    : 0

  const tasks = buildTasks({
    input,
    meeting,
    scoped,
    attendanceByStudentDate,
    canReview,
    presentToday,
    teachers,
    now,
  })

  return {
    greeting: `안녕하세요, ${input.user.displayName || '선생님'}님`,
    subtitle: subtitle(input.user, canToggleScope, input.showAll),
    canToggleScope,
    summary: summaryStats({
      studentCount: scoped.length,
      absentCount,
      stallCount,
      pendingCount: input.pendingParentLinks.length,
      canReview,
      meeting,
      presentToday,
    }),
    tasks,
    meetingTitle: meeting.headline,
    meetingDetail: meeting.detail,
    meetingLinks: meetingShortcutLinks(input.user, meeting),
    watchNote:
      '연속 결석: 출석이 기록된 최근 수업부터 거슬러, 결석이 2회 이상 이어진 아이입니다. 출석 표시가 없는 수업은 결석으로 세지 않고 그 앞에서 멈춥니다. 진도 정체: 최근 21일 동안 새 통과 기록이 없는 아이입니다. Sparks는 세 권을 모두 마친 아이와, 등록한 지 21일이 안 된 아이를 뺍니다. T&T 통과일은 발견·Silver·Gold 칸에 적힌 날짜입니다.',
    watchStudents: watch.slice(0, WATCH_LIMIT),
    watchHiddenCount: Math.max(0, watch.length - WATCH_LIMIT),
    assignedStudents: assignedStudentRows(active, input.user, teachers, now),
    news: sortNewsItems(input.news)
      .slice(0, 3)
      .map((item) => ({
        id: item.id,
        date: formatBoardDay(item.date || item.createdAt),
        title: item.title,
        to: `/news/${item.id}`,
        pinned: item.pinned,
      })),
    canWriteNews: canManageNews(input.user),
  }
}

function buildTasks(args: {
  input: TeacherDashboardInput
  meeting: MeetingInfo
  scoped: Student[]
  attendanceByStudentDate: Map<string, Attendance[]>
  canReview: boolean
  presentToday: number
  teachers: readonly TeacherTeamSource[]
  now: Date
}): DashboardTask[] {
  const { input, meeting, scoped, attendanceByStudentDate, canReview, teachers, now } = args
  const tasks: DashboardTask[] = []

  if (canReview) {
    const pending = input.pendingParentLinks
    const names = pending.map((link) => link.requestedChildName).filter(Boolean)
    const nameText =
      names.length === 0
        ? '대기 중인 요청이 없습니다.'
        : `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` 외 ${names.length - 3}명` : ''} 연결을 확인해 주세요.`
    tasks.push({
      id: 'parent-links',
      title: pending.length > 0 ? `학부모 연결 ${pending.length}건` : '학부모 연결 승인',
      detail: nameText,
      to: '/settings#parents',
      action: pending.length > 0 ? '승인하기' : '목록 보기',
    })
  }

  if (meeting.isToday && scoped.length > 0) {
    const missing = scoped.filter(
      (student) => (attendanceByStudentDate.get(`${student.id}|${meeting.dateKey}`) || []).length === 0,
    ).length
    if (missing > 0) {
      tasks.push({
        id: 'attendance',
        title: `오늘 출석이 비어 있는 아이 ${missing}명`,
        detail: `이 범위 학생 ${scoped.length}명 중 ${missing}명은 오늘 출석 표시가 없습니다.`,
        to: `/attendance?date=${meeting.dateKey}`,
        action: '출석 체크',
      })
    }
  }

  if (meeting.isToday && input.teamScoresLoaded) {
    const missingScores = input.teamScores.filter((item) =>
      scoreMissing(item.session, input.user.team),
    )
    if (missingScores.length > 0) {
      const teamLabel = input.user.team ? getTeacherTeamLabel(input.user.team) : ''
      const programLabel = missingScores
        .map((item) => getTeacherProgramLabel(item.program))
        .join(', ')
      tasks.push({
        id: 'scores',
        title: '오늘 팀 점수가 없습니다',
        detail: teamLabel
          ? `${programLabel} ${teamLabel} 점수가 아직 0입니다.`
          : `${programLabel} 점수가 아직 없습니다.`,
        to: `/team-activity-score?date=${meeting.dateKey}&program=${encodeURIComponent(missingScores[0].program)}`,
        action: '점수 입력',
      })
    }
  }

  const unassigned = unassignedStudents(input.students, input.user, teachers, now)
  if (unassigned.length > 0) {
    const clubLabel = input.user.program ? getTeacherProgramLabel(input.user.program) : ''
    tasks.push({
      id: 'unassigned-team',
      title: clubLabel
        ? `${clubLabel}에서 팀이 없는 아이 ${unassigned.length}명`
        : `팀이 없는 아이 ${unassigned.length}명`,
      detail: unassigned
        .slice(0, 3)
        .map((student) => student.name)
        .join(', '),
      to: '/students',
      action: '학생 관리',
    })
  }

  return tasks
}

function watchStudent(
  student: Student,
  context: {
    sessionDates: string[]
    attendanceByStudentDate: Map<string, Attendance[]>
    sparksByStudent: Map<string, StudentHandbookSummary>
    handbookByStudent: Map<string, HandbookProgress[]>
    teachers: readonly TeacherTeamSource[]
    now: Date
    today: string
  },
): (WatchStudentRow & { rank: number }) | null {
  const streak = absenceStreak(student.id, context.sessionDates, context.attendanceByStudentDate)
  const reasons: string[] = []
  let rank = 0
  if (streak >= ABSENCE_STREAK) {
    const dates = context.sessionDates.slice(0, streak).map(formatKey).join(', ')
    reasons.push(`최근 ${streak}회 연속 결석 · ${dates}`)
    rank += 100 + streak
  }

  const summary = context.sparksByStudent.get(student.id)
  const sparksFinished =
    student.club === Club.SPARKS &&
    Boolean(summary?.lastCompletedDate) &&
    summary?.nextStep == null
  if (!sparksFinished) {
    const lastKey = lastProgressKey(student, summary, context.handbookByStudent.get(student.id) || [])
    const anchorKey = lastKey || attendanceDateKey(student.createdAt)
    if (anchorKey && calendarDaysBetween(anchorKey, context.today) >= HANDBOOK_STALL_DAYS) {
      reasons.push(
        lastKey
          ? `마지막 통과 ${formatKey(lastKey)} · ${calendarDaysBetween(lastKey, context.today)}일째 기록 없음`
          : `등록 후 ${calendarDaysBetween(anchorKey, context.today)}일 동안 통과 기록이 없습니다`,
      )
      rank += calendarDaysBetween(anchorKey, context.today)
    }
  }

  if (reasons.length === 0) return null
  const team = resolveStudentTeam(student, context.teachers, context.now)
  const teamLabel = team ? getTeacherTeamLabel(team) : ''
  return {
    id: student.id,
    name: student.name,
    meta: teamLabel ? `${student.club} · ${teamLabel}` : student.club,
    reasons,
    to: `/handbook/${student.id}`,
    rank,
  }
}

function lastProgressKey(
  student: Student,
  summary: StudentHandbookSummary | undefined,
  handbook: HandbookProgress[],
): string | null {
  const keys: string[] = []
  if (student.club === Club.SPARKS && summary?.lastCompletedDate) {
    keys.push(attendanceDateKey(summary.lastCompletedDate))
  }
  if (student.club === Club.TNT) {
    const markKey = latestMarkKey(student.achievementMarks, TNT_MARK_PREFIXES)
    if (markKey) keys.push(markKey)
  }
  handbook.forEach((item) => {
    if (item.completedDate) keys.push(attendanceDateKey(item.completedDate))
  })
  if (keys.length === 0) return null
  return keys.sort().at(-1) || null
}

function latestMarkKey(marks: Record<string, string> | undefined, prefixes: string[]): string | null {
  if (!marks) return null
  let latest: string | null = null
  Object.entries(marks).forEach(([key, value]) => {
    if (!prefixes.some((prefix) => key.startsWith(prefix))) return
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return
    if (!latest || value > latest) latest = value
  })
  return latest
}

function absenceStreak(
  studentId: string,
  sessionDates: string[],
  attendanceByStudentDate: Map<string, Attendance[]>,
): number {
  let streak = 0
  for (const key of sessionDates) {
    const records = attendanceByStudentDate.get(`${studentId}|${key}`) || []
    if (records.length === 0) break
    if (records.some((item) => item.status === AttendanceStatus.PRESENT)) break
    if (!records.some((item) => item.status === AttendanceStatus.ABSENT)) break
    streak += 1
  }
  return streak
}

function sessionDateKeys(attendances: Attendance[], today: string): string[] {
  return [
    ...new Set(
      attendances.map((item) => attendanceDateKey(item.date)).filter((key) => key <= today),
    ),
  ].sort((left, right) => right.localeCompare(left))
}

function unassignedStudents(
  students: Student[],
  user: User,
  teachers: readonly TeacherTeamSource[],
  now: Date,
): Student[] {
  if (user.team && !user.program) return []
  return students.filter((student) => {
    if (!isActiveStudent(student)) return false
    if (resolveStudentTeam(student, teachers, now)) return false
    if (user.program && student.club !== user.program) return false
    return true
  })
}

function assignedStudentRows(
  students: Student[],
  user: User,
  teachers: readonly TeacherTeamSource[],
  now: Date,
): AssignedStudentRow[] {
  if (!user.uid) return []
  return students
    .filter((student) => studentMatchesTeacherScope(student, user.uid, now))
    .sort((left, right) => left.name.localeCompare(right.name, 'ko'))
    .map((student) => {
      const team = resolveStudentTeam(student, teachers, now)
      const teamLabel = team ? getTeacherTeamLabel(team) : ''
      return {
        id: student.id,
        name: student.name,
        meta: teamLabel ? `${student.club} · ${teamLabel}` : student.club,
        to: `/students/${student.id}`,
      }
    })
}

function inScope(
  student: Student,
  user: User,
  teachers: readonly TeacherTeamSource[],
  showAll: boolean,
  now: Date,
): boolean {
  if (showAll || (!user.program && !user.team)) return true
  if (user.uid && isAssignedToTeacher(student, user.uid)) return true
  if (user.program && student.club !== user.program) return false
  if (user.team && resolveStudentTeam(student, teachers, now) !== user.team) return false
  return true
}

function teachersForTeam(
  user: User,
  teachers: readonly TeacherTeamSource[],
): readonly TeacherTeamSource[] {
  if (teachers.some((teacher) => teacher.uid === user.uid)) return teachers
  return [...teachers, user]
}

function isActiveStudent(student: Student): boolean {
  return student.isActive !== false
}

function scoreMissing(session: TeamActivitySession | null, team?: TeacherTeam): boolean {
  if (!session) return true
  if (team) return (session.totalScores?.[team] ?? 0) === 0
  return (['green', 'yellow', 'blue', 'red'] as const).every(
    (key) => (session.totalScores?.[key] ?? 0) === 0,
  )
}

function summaryStats(args: {
  studentCount: number
  absentCount: number
  stallCount: number
  pendingCount: number
  canReview: boolean
  meeting: MeetingInfo
  presentToday: number
}): SummaryStat[] {
  const stats: SummaryStat[] = [
    { label: '학생', value: String(args.studentCount), to: '/students' },
  ]
  if (args.meeting.isToday) {
    stats.push({
      label: '오늘 출석',
      value: `${args.presentToday}/${args.studentCount}`,
    })
  }
  stats.push({ label: '연속 결석', value: String(args.absentCount) })
  if (!args.meeting.isToday || !args.canReview) {
    stats.push({ label: '진도 정체', value: String(args.stallCount) })
  }
  if (args.canReview) {
    stats.push({ label: '승인 대기', value: String(args.pendingCount) })
  }
  return stats.slice(0, 4)
}

function subtitle(user: User, canToggleScope: boolean, showAll: boolean): string {
  if (!canToggleScope) return '담당 클럽·팀이 없어 전체 학생을 봅니다.'
  if (showAll) return '전체 학생을 보고 있습니다.'
  const parts = [
    user.program ? getTeacherProgramLabel(user.program) : '',
    user.team ? getTeacherTeamLabel(user.team) : '',
  ].filter(Boolean)
  return `내 담당 · ${parts.join(' ')}`
}

function meetingShortcutLinks(
  user: User,
  meeting: MeetingInfo,
): { label: string; to: string }[] {
  const program = user.program || 'Sparks'
  const meetingQuery = `date=${meeting.dateKey}&program=${encodeURIComponent(program)}`
  return [
    { label: '핸드북 검사', to: `/handbook?${meetingQuery}` },
    { label: '팀활동 점수', to: `/team-activity-score?${meetingQuery}` },
    { label: '출석 체크', to: `/attendance?date=${meeting.dateKey}` },
  ]
}

function meetingFrom(dateKey: string, today: string, inferred: boolean, detail: string): MeetingInfo {
  const isToday = dateKey === today
  const weekday = weekdayIndex(dateKey)
  const when = isToday
    ? '오늘'
    : inferred
      ? weekday === 6
        ? '다음 토요일'
        : '다음 수업'
      : '최근 기록'
  return {
    dateKey,
    isToday,
    weekdayLabel: WEEKDAYS[weekday],
    detail,
    headline: `${formatKey(dateKey)} ${WEEKDAYS[weekday]}요일 · ${when}`,
  }
}

function formatKey(key: string): string {
  const [year, month, day] = key.split('-')
  return `${year}년 ${Number(month)}월 ${Number(day)}일`
}

function weekdayIndex(key: string): number {
  return new Date(`${key}T00:00:00Z`).getUTCDay()
}

function addDays(key: string, days: number): string {
  const date = new Date(`${key}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function calendarDaysBetween(earlier: string, later: string): number {
  const start = Date.parse(`${earlier}T00:00:00Z`)
  const end = Date.parse(`${later}T00:00:00Z`)
  return Math.round((end - start) / 86_400_000)
}

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const grouped = new Map<string, T[]>()
  items.forEach((item) => {
    const key = keyOf(item)
    const list = grouped.get(key)
    if (list) list.push(item)
    else grouped.set(key, [item])
  })
  return grouped
}
