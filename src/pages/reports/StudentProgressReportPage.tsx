import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select'
import { useStudentProgressReport } from './useStudentProgressReport'
import { Club } from '../../constants'
import { AchievementCardDialog } from '../../components/achievement/AchievementCardDialog'
import { FilledAchievementCard } from '../../components/achievement/FilledAchievementCard'

export default function StudentProgressReportPage() {
  const navigate = useNavigate()
  const { student, reportStudents, selectedStudentId, handleStudentChange } =
    useStudentProgressReport()
  const [cardOpen, setCardOpen] = useState(false)
  const previewStudent =
    student?.club === Club.SPARKS || student?.club === Club.TNT ? student : null

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button variant="outline" onClick={() => navigate('/reports')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          뒤로가기
        </Button>

        <div className="w-full sm:w-56">
          <Select
            value={selectedStudentId}
            onValueChange={(nextId) => {
              setCardOpen(false)
              handleStudentChange(nextId)
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="학생 선택" />
            </SelectTrigger>
            <SelectContent>
              {reportStudents.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name} ({item.club === Club.TNT ? 'T&T' : 'Sparks'})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!previewStudent ? (
        <div className="flex min-h-96 items-center justify-center">
          <p className="text-muted-foreground">
            {student
              ? '이 학생의 성취기록카드는 아직 없습니다.'
              : reportStudents.length > 0
                ? '학생을 선택해주세요.'
                : 'Sparks 또는 T&T 학생이 없습니다.'}
          </p>
        </div>
      ) : (
        <>
          <FilledAchievementCard
            student={previewStudent}
            onEdit={() => setCardOpen(true)}
          />
          <AchievementCardDialog
            student={previewStudent}
            open={cardOpen}
            onOpenChange={setCardOpen}
          />
        </>
      )}
    </div>
  )
}
