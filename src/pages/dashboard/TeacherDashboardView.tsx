import { Link } from 'react-router-dom'
import { RecentNewsList } from '../../components/board/RecentNewsList'
import { Button } from '../../components/ui/Button'
import { PageTitle } from '../../components/ui/PageTitle'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { cn } from '../../lib/utils'
import type { TeacherDashboardView } from './teacherDashboardModel'
import { ProfileAvatar } from '../../components/photos/ProfileAvatar'

interface TeacherDashboardViewProps {
  view: TeacherDashboardView
  showAll: boolean
  onToggleScope: (showAll: boolean) => void
  notices: string[]
}

export function TeacherDashboardView({
  view,
  showAll,
  onToggleScope,
  notices,
}: TeacherDashboardViewProps) {
  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <PageTitle>{view.greeting}</PageTitle>
          <p className="mt-1 text-sm text-muted-foreground">{view.subtitle}</p>
        </div>
        {view.canToggleScope ? (
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <button
              type="button"
              className={scopeButtonClass(!showAll)}
              onClick={() => onToggleScope(false)}
            >
              내 담당
            </button>
            <button
              type="button"
              className={scopeButtonClass(showAll)}
              onClick={() => onToggleScope(true)}
            >
              전체
            </button>
          </div>
        ) : null}
      </div>

      {notices.length > 0 ? (
        <p className="text-sm text-muted-foreground">{notices.join(' ')}</p>
      ) : null}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
        {view.summary.map((item) => (
          <div key={item.label} className="bg-card">
            {item.to ? (
              <Link to={item.to} className="block min-h-11 px-4 py-3 hover:bg-muted">
                <dt className="text-sm text-muted-foreground">{item.label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{item.value}</dd>
              </Link>
            ) : (
              <div className="px-4 py-3">
                <dt className="text-sm text-muted-foreground">{item.label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{item.value}</dd>
              </div>
            )}
          </div>
        ))}
      </dl>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">할 일</h2>
        <Card>
          <CardContent className="p-4 sm:p-6">
            {view.tasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">지금 처리할 일이 없습니다.</p>
            ) : (
              <ul>
                {view.tasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex flex-col gap-2 border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-medium">{task.title}</p>
                      <p className="text-sm text-muted-foreground">{task.detail}</p>
                    </div>
                    <Link
                      to={task.to}
                      className="inline-flex h-11 shrink-0 items-center text-sm font-medium underline-offset-4 hover:underline"
                    >
                      {task.action}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">이번 주 어와나</h2>
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle>{view.meetingTitle}</CardTitle>
            <p className="text-sm text-muted-foreground">{view.meetingDetail}</p>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 p-4 pt-0 sm:grid-cols-3 sm:p-6 sm:pt-0">
            {view.meetingLinks.map((link) => (
              <Button key={link.label} variant="outline" asChild className="h-11">
                <Link to={link.to}>{link.label}</Link>
              </Button>
            ))}
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">내 담당 아이들</h2>
        <p className="text-sm text-muted-foreground">
          나에게 배정된 아이입니다. 전체 보기를 켜도 이 목록은 내 담당만 보여 줍니다.
        </p>
        {view.assignedStudents.length === 0 ? (
          <Card>
            <CardContent className="p-4 text-sm text-muted-foreground sm:p-6">
              담당으로 배정된 아이가 없습니다.
            </CardContent>
          </Card>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {view.assignedStudents.map((student) => (
              <li key={student.id}>
                <Card>
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <ProfileAvatar
                        kind="student"
                        id={student.id}
                        name={student.name}
                      />
                      <Link
                        to={student.to}
                        className="truncate text-base font-medium underline-offset-4 hover:underline"
                      >
                        {student.name}
                      </Link>
                    </div>
                    <span className="shrink-0 text-sm text-muted-foreground">{student.meta}</span>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">챙겨야 할 아이</h2>
        <p className="text-sm text-muted-foreground">{view.watchNote}</p>
        {view.watchStudents.length === 0 ? (
          <Card>
            <CardContent className="p-4 text-sm text-muted-foreground sm:p-6">
              이 기준에 해당하는 아이가 없습니다.
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-3">
            {view.watchStudents.map((student) => (
              <li key={student.id}>
                <Card>
                  <CardContent className="space-y-2 p-4 sm:p-6">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <ProfileAvatar
                          kind="student"
                          id={student.id}
                          name={student.name}
                        />
                        <Link
                          to={student.to}
                          className="truncate text-base font-medium underline-offset-4 hover:underline"
                        >
                          {student.name}
                        </Link>
                      </div>
                      <span className="shrink-0 text-sm text-muted-foreground">{student.meta}</span>
                    </div>
                    <ul className="space-y-1 text-sm">
                      {student.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
        {view.watchHiddenCount > 0 ? (
          <p className="text-sm text-muted-foreground">외 {view.watchHiddenCount}명</p>
        ) : null}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">최근 소식·공지</h2>
          <div className="flex items-center gap-3">
            {view.canWriteNews ? (
              <Button asChild className="h-11">
                <Link to="/news/new">새 소식 쓰기</Link>
              </Button>
            ) : null}
            <Link
              to="/news"
              className="inline-flex h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
            >
              전체 보기
            </Link>
          </div>
        </div>
        <RecentNewsList items={view.news} />
      </section>
    </div>
  )
}

function scopeButtonClass(selected: boolean) {
  return cn(
    'h-11 rounded-md border px-4 text-sm font-medium',
    selected ? 'border-primary bg-primary text-primary-foreground' : 'bg-background',
  )
}
