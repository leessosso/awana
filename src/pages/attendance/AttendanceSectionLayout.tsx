import { Outlet, useSearchParams } from 'react-router-dom'
import { PageTitle } from '../../components/ui/PageTitle'
import { SectionTabs } from '../../components/layout/SectionTabs'

export function AttendanceSectionLayout() {
  const [searchParams] = useSearchParams()
  const query = searchParams.toString()
  const suffix = query ? `?${query}` : ''

  return (
    <div className="space-y-6 py-4">
      <PageTitle>출석 체크</PageTitle>
      <SectionTabs
        label="출석 체크"
        items={[
          { to: `/attendance${suffix}`, label: '학생 출석', end: true },
          { to: `/attendance/teachers${suffix}`, label: '선생님 출석' },
        ]}
      />
      <Outlet />
    </div>
  )
}
