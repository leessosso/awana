import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Input } from '../ui/Input'
import type { Student } from '../../models/Student'
import { TNT_BOOKS, countTntSectionMarks, type TntBookId } from '../../lib/pdf/achievementMarks'
import { useStudentStore } from '../../store/studentStore'
import { useAuthStore } from '../../store/authStore'
import { TntSectionGrid } from './TntSectionGrid'
import { errorText, notifyError, notifyQuiet } from '../../lib/notify'
import { koreanDateKey } from '../../utils/date'
import {
  canChangeSaturdayMark,
  canEditSaturdayRecordNow,
} from '../../utils/saturdayRecordLock'
import { isChurchManager } from '../../utils/permissions'
import { SaturdayRecordLockNotice } from '../attendance/SaturdayRecordLockNotice'

export function TntHandbookPanel({ student }: { student: Student }) {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { students, setAchievementMark } = useStudentStore()
  const live = students.find((item) => item.id === student.id) || student
  const marks = live.achievementMarks || {}
  const [book, setBook] = useState<TntBookId>('adventure_1')
  const [stampDate, setStampDate] = useState(koreanDateKey())
  const [error, setError] = useState('')
  const canEditToday = canEditSaturdayRecordNow(user)
  const manager = isChurchManager(user)

  const toggle = (key: string, next: string | null) => {
    if (!canChangeSaturdayMark(user, marks[key], next)) return
    void setAchievementMark(live.id, key, next)
      .then(() => {
        notifyQuiet(next ? '통과일을 저장했습니다.' : '통과일을 지웠습니다.')
      })
      .catch((toggleError: unknown) => {
        const message = errorText(toggleError, '통과일을 저장하지 못했습니다.')
        setError(message)
        notifyError(message)
      })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button variant="outline" onClick={() => navigate('/handbook')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          뒤로
        </Button>
        <h1 className="text-xl font-semibold">{live.name} T&T</h1>
      </div>

      <Card className="space-y-4 p-4">
        <SaturdayRecordLockNotice locked={!canEditToday} />
        <p className="text-sm text-muted-foreground">
          칸을 누르면 아래 날짜로 통과가 기록되고, 다시 누르면 지워집니다. 지금까지 {countTntSectionMarks(marks)}칸입니다.
        </p>
        <label className="block max-w-xs space-y-1 text-sm">
          <span className="font-medium">통과일</span>
          <Input
            type="date"
            value={stampDate}
            disabled={!canEditToday}
            onChange={(event) => {
              const next = event.target.value || koreanDateKey()
              if (!manager && next !== koreanDateKey()) return
              setStampDate(next)
            }}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {TNT_BOOKS.map((item) => (
            <Button
              key={item.id}
              type="button"
              size="lg"
              variant={book === item.id ? 'default' : 'outline'}
              onClick={() => setBook(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <TntSectionGrid
          book={book}
          marks={marks}
          stampDate={stampDate}
          onToggle={toggle}
          canToggle={(key) =>
            canChangeSaturdayMark(user, marks[key], marks[key] ? null : stampDate)
          }
        />
      </Card>
    </div>
  )
}
