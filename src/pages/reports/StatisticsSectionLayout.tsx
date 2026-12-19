import { Outlet, useSearchParams } from 'react-router-dom'
import { PageTitle } from '../../components/ui/PageTitle'
import { SectionTabs } from '../../components/layout/SectionTabs'

export function StatisticsSectionLayout() {
  const [searchParams] = useSearchParams()
  const query = searchParams.toString()
  const suffix = query ? `?${query}` : ''

  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageTitle>통계</PageTitle>
      </div>
      <SectionTabs
        label="통계"
        items={[
          {
            to: `/reports/student-statistics${suffix}`,
            label: '학생 통계',
          },
          {
            to: `/reports/teacher-statistics${suffix}`,
            label: '선생님 통계',
          },
        ]}
      />
      <Outlet />
    </div>
  )
}
