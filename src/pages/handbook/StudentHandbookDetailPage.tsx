import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, FileText } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Alert, AlertDescription } from '../../components/ui/Alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select'
import { useStudentStore } from '../../store/studentStore'
import { useSparksHandbookStore } from '../../store/sparksHandbookStore'
import { SPARKS_HANDBOOKS } from '../../constants/sparksHandbooks'
import { SparksHandbook } from '../../models/SparksHandbookProgress'
import { Club } from '../../constants'
import { AchievementCardDialog } from '../../components/achievement/AchievementCardDialog'
import { TntHandbookPanel } from '../../components/achievement/TntHandbookPanel'
import { SparksProgressBoard } from '../../components/handbook/SparksProgressBoard'

export default function StudentHandbookDetailPage() {
  const navigate = useNavigate()
  const { studentId } = useParams<{ studentId: string }>()

  const { students } = useStudentStore()
  const {
    studentSummaries,
    studentProgresses,
    error,
    createSparksProgress,
    updateSparksProgressDate,
    deleteJewelSectionProgress,
  } = useSparksHandbookStore()

  const [selectedHandbook, setSelectedHandbook] = useState<SparksHandbook | ''>('')
  const [cardOpen, setCardOpen] = useState(false)

  const student = students?.find((item) => item.id === studentId)
  const summary = studentId ? studentSummaries.get(studentId) : undefined
  const records = studentId ? studentProgresses.get(studentId) || [] : []

  useEffect(() => {
    if (summary?.currentHandbook && selectedHandbook === '') {
      setSelectedHandbook(summary.currentHandbook)
    }
  }, [summary, selectedHandbook])

  if (!student) {
    return (
      <div className="text-center py-8">
        <h2 className="text-lg font-semibold">학생을 찾을 수 없습니다.</h2>
        <Button onClick={() => navigate('/handbook')} className="mt-4">
          핸드북 관리로 돌아가기
        </Button>
      </div>
    )
  }

  if (student.club === Club.TNT) {
    return <TntHandbookPanel student={student} />
  }

  if (student.club !== Club.SPARKS) {
    return (
      <div className="space-y-4 py-8 text-center">
        <h2 className="text-lg font-semibold">Trek 성취기록카드는 다음 단계입니다.</h2>
        <Button onClick={() => navigate('/handbook')}>핸드북 관리로 돌아가기</Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="mb-6">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/handbook')}
            className="self-start"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            뒤로
          </Button>
          <Button size="lg" onClick={() => setCardOpen(true)}>
            <FileText className="w-4 h-4 mr-2" />
            성취기록카드 출력
          </Button>
        </div>
      </div>

      <AchievementCardDialog student={student} open={cardOpen} onOpenChange={setCardOpen} />

      {error ? (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Card className="p-4 sm:p-6">
        <h2 className="text-lg sm:text-xl font-semibold mb-1">{student.name}</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          {summary?.nextStep
            ? `다음 칸: ${SPARKS_HANDBOOKS.find((item) => item.id === summary.nextStep?.handbook)?.label} ${summary.nextStep.label}`
            : '세 권을 모두 마쳤습니다.'}
        </p>
        <div className="w-full sm:w-48">
          <label className="text-sm font-medium mb-2 block">핸드북</label>
          <Select
            value={selectedHandbook}
            onValueChange={(value) => setSelectedHandbook(value as SparksHandbook)}
          >
            <SelectTrigger>
              <SelectValue placeholder="핸드북 선택" />
            </SelectTrigger>
            <SelectContent>
              {SPARKS_HANDBOOKS.map((handbook) => (
                <SelectItem key={handbook.id} value={handbook.id}>
                  {handbook.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {selectedHandbook && studentId ? (
        <Card className="p-4 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold sm:text-xl">
            {SPARKS_HANDBOOKS.find((item) => item.id === selectedHandbook)?.label} 진도
          </h2>
          <SparksProgressBoard
            studentId={studentId}
            handbook={selectedHandbook}
            records={records}
            onComplete={createSparksProgress}
            onChangeDate={(progressId, completedDate) =>
              updateSparksProgressDate(progressId, studentId, completedDate)
            }
            onRemove={(progressId) => deleteJewelSectionProgress(progressId, studentId)}
          />
        </Card>
      ) : null}

      {summary ? (
        <Card className="p-4 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold sm:text-xl">진도 요약</h2>
          <div className="flex flex-col gap-2">
            {SPARKS_HANDBOOKS.map((handbook) => {
              const phase = summary.phases[handbook.id]
              return (
                <Badge
                  key={handbook.id}
                  variant={summary.currentHandbook === handbook.id ? 'default' : 'outline'}
                  className="h-auto w-full justify-start whitespace-normal py-1 text-left"
                >
                  {handbook.label}: 승급 {phase.rankCompleted}/8 · 보석 {phase.redCompleted + phase.greenCompleted}/32 · 복습 {phase.reviewCompleted}/{phase.reviewTotal} · 워크북 {phase.workbookCompleted}/{phase.workbookTotal}
                </Badge>
              )
            })}
          </div>
        </Card>
      ) : null}
    </div>
  )
}
