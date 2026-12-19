import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle, GraduationCap, Users } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { SemesterSelect } from '../../components/attendance/SemesterSelect'
import { captionClass } from '../../components/ui/typeScale'
import { Club } from '../../constants'
import { useStudentStore } from '../../store/studentStore'
import { useAttendanceStore } from '../../store/attendanceStore'
import { useSparksHandbookStore } from '../../store/sparksHandbookStore'
import { listSemesters } from '../../services/semesterService'
import type { Semester } from '../../models/Semester'
import {
  averageAttendanceRate,
  formatAttendanceRate,
  pickCurrentSemester,
  studentSemesterAttendance,
  uniqueMeetingDates,
} from '../../utils/attendanceRate'
import { koreanDateKey } from '../../utils/date'

function StatCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="mb-1 text-sm text-muted-foreground">{title}</p>
            <h3 className="text-2xl font-bold">{value}</h3>
            {subtitle ? (
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          <div className="text-primary">{icon}</div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function StudentStatisticsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { students } = useStudentStore()
  const { attendanceRecords } = useAttendanceStore()
  const { studentSummaries } = useSparksHandbookStore()
  const [semesters, setSemesters] = useState<Semester[]>([])

  useEffect(() => {
    let cancelled = false
    void listSemesters()
      .then((items) => {
        if (cancelled) return
        setSemesters(items)
      })
      .catch(() => {
        if (!cancelled) setSemesters([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const currentSemester = pickCurrentSemester(semesters, koreanDateKey())
  const requestedSemester = searchParams.get('semester')
  const selectedSemesterId =
    requestedSemester === 'all'
      ? ''
      : requestedSemester || currentSemester?.id || ''
  const selectedSemester =
    semesters.find((semester) => semester.id === selectedSemesterId) || null

  const activeStudents = useMemo(
    () => (students || []).filter((student) => student.isActive !== false),
    [students],
  )

  const meetings = uniqueMeetingDates(
    attendanceRecords || [],
    selectedSemester,
  ).length

  const studentRows = activeStudents.map((student) => ({
    student,
    stats: studentSemesterAttendance(
      student.id,
      attendanceRecords || [],
      selectedSemester,
    ),
  }))

  const averageRate = averageAttendanceRate(
    studentRows.map((row) => row.stats.rate),
  )

  const clubStats = Object.values(Club).map((club) => {
    const clubStudents = studentRows.filter((row) => row.student.club === club)
    return {
      club,
      count: clubStudents.length,
      rate: averageAttendanceRate(clubStudents.map((row) => row.stats.rate)),
    }
  })

  const sparksSummaries = Array.from(studentSummaries.values())
  const totalSparksSections = sparksSummaries.length * 16
  const completedSections = sparksSummaries.reduce((sum, student) => {
    return (
      sum +
      student.hangGliderProgress.redCompleted +
      student.hangGliderProgress.greenCompleted +
      student.wingRunnerProgress.redCompleted +
      student.wingRunnerProgress.greenCompleted +
      student.skyStormerProgress.redCompleted +
      student.skyStormerProgress.greenCompleted
    )
  }, 0)
  const progressRate =
    totalSparksSections > 0
      ? Math.round((completedSections / totalSparksSections) * 100)
      : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="outline" onClick={() => navigate('/reports')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          자료방
        </Button>
        <SemesterSelect
          semesters={semesters}
          value={selectedSemesterId}
          onChange={(semesterId) => {
            const next = new URLSearchParams(searchParams)
            next.set('semester', semesterId || 'all')
            setSearchParams(next, { replace: true })
          }}
        />
      </div>

      {semesters.length === 0 ? (
        <p className={captionClass}>
          등록된 학기가 없어 전체 출석 기록으로 집계합니다. 학기를 추가하면
          학기별로 나눠 볼 수 있습니다.
        </p>
      ) : selectedSemester ? (
        <p className={captionClass}>
          {selectedSemester.name} · {selectedSemester.startDate} ~{' '}
          {selectedSemester.endDate}
        </p>
      ) : (
        <p className={captionClass}>전체 기간의 학생 출석을 집계합니다.</p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="총 학생 수"
          value={activeStudents.length}
          subtitle={`${students?.length || 0}명 등록`}
          icon={<Users className="h-8 w-8" />}
        />
        <StatCard
          title="학기 모임 횟수"
          value={meetings}
          subtitle="출석 기록이 있는 날짜"
          icon={<CheckCircle className="h-8 w-8" />}
        />
        <StatCard
          title="전체 평균 출석률"
          value={formatAttendanceRate(averageRate)}
          subtitle="모임이 없으면 -"
          icon={<CheckCircle className="h-8 w-8" />}
        />
        <StatCard
          title="SPARKS 진도율"
          value={`${progressRate}%`}
          subtitle={`${completedSections}/${totalSparksSections} 섹션 완료`}
          icon={<GraduationCap className="h-8 w-8" />}
        />
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">클럽별 현황</h2>
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">클럽</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">학생 수</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">출석률</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">상태</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {clubStats.map((stat) => (
                    <tr key={stat.club}>
                      <td className="whitespace-nowrap px-3 py-4 sm:px-4">{stat.club}</td>
                      <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">{stat.count}</td>
                      <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">
                        {formatAttendanceRate(stat.rate)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 sm:px-4">
                        {stat.count > 0 ? (
                          <Badge>운영중</Badge>
                        ) : (
                          <Badge variant="outline">미운영</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">학생별 학기 출석</h2>
        <p className={captionClass}>
          출석률은 선택한 기간의 모임 횟수를 분모로 계산합니다.
        </p>
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">학생</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">클럽</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">출석</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">결석</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">출석률</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {studentRows.map(({ student, stats }) => (
                    <tr key={student.id}>
                      <td className="whitespace-nowrap px-3 py-4 sm:px-4">{student.name}</td>
                      <td className="whitespace-nowrap px-3 py-4 sm:px-4">{student.club}</td>
                      <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">{stats.present}</td>
                      <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">{stats.absent}</td>
                      <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">
                        {formatAttendanceRate(stats.rate)}
                      </td>
                    </tr>
                  ))}
                  {studentRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-muted-foreground"
                      >
                        학생 데이터가 없습니다.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">SPARKS 핸드북 진도 현황</h2>
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">학생</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">완료 섹션</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">총 섹션</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">진도율</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">최근 활동</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sparksSummaries.map((student) => {
                    const totalCompleted =
                      student.hangGliderProgress.redCompleted +
                      student.hangGliderProgress.greenCompleted +
                      student.wingRunnerProgress.redCompleted +
                      student.wingRunnerProgress.greenCompleted +
                      student.skyStormerProgress.redCompleted +
                      student.skyStormerProgress.greenCompleted
                    const name =
                      activeStudents.find((item) => item.id === student.studentId)
                        ?.name || student.studentId
                    return (
                      <tr key={student.studentId}>
                        <td className="whitespace-nowrap px-3 py-4 sm:px-4">{name}</td>
                        <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">{totalCompleted}</td>
                        <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">16</td>
                        <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">
                          {Math.round((totalCompleted / 16) * 100)}%
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 sm:px-4">
                          {student.lastCompletedDate
                            ? new Date(
                                student.lastCompletedDate,
                              ).toLocaleDateString('ko-KR')
                            : '-'}
                        </td>
                      </tr>
                    )
                  })}
                  {sparksSummaries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-muted-foreground"
                      >
                        SPARKS 학생 데이터가 없습니다.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
