import {
  User as PersonIcon,
  Users as GroupIcon,
  BarChart3 as BarChartIcon,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { useNavigate } from 'react-router-dom'
import { PageTitle } from '../../components/ui/PageTitle'

interface ReportCard {
  title: string
  description: string
  icon: React.ReactNode
  path: string
}

export default function ReportsPage() {
  const navigate = useNavigate()

  const reportCards: ReportCard[] = [
    {
      title: '성취기록카드',
      description:
        '개별 학생의 핸드북 진도와 출석 현황을 확인할 수 있는 상세 보고서입니다.',
      icon: <PersonIcon />,
      path: '/reports/student-progress',
    },
    {
      title: '학생 통계',
      description:
        '학기별 학생 수, 모임 횟수, 출석률, 클럽별 현황과 핸드북 진도를 봅니다.',
      icon: <BarChartIcon />,
      path: '/reports/student-statistics',
    },
    {
      title: '선생님 통계',
      description:
        '학기별 선생님 수, 모임 횟수, 출석률과 역할·소속별 현황을 봅니다.',
      icon: <GroupIcon />,
      path: '/reports/teacher-statistics',
    },
  ]

  return (
    <div className="space-y-6 py-4">
      <PageTitle>자료방</PageTitle>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {reportCards.map((report) => (
          <Card
            key={report.path}
            className="cursor-pointer transition-all hover:-translate-y-1 hover:shadow-lg"
            onClick={() => navigate(report.path)}
          >
            <CardContent className="flex h-full flex-col p-6">
              <div className="mb-4 flex items-center">
                <div className="mr-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  {report.icon}
                </div>
                <h3 className="text-lg font-semibold">{report.title}</h3>
              </div>
              <p className="flex-grow text-sm text-muted-foreground">
                {report.description}
              </p>
              <div className="mt-4">
                <Button size="sm">보기</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
