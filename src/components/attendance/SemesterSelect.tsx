import { Button } from '../ui/Button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import type { Semester } from '../../models/Semester'

const ALL_VALUE = 'all'

export function SemesterSelect({
  semesters,
  value,
  onChange,
  canManage,
  onManage,
}: {
  semesters: Semester[]
  value: string
  onChange: (semesterId: string) => void
  canManage?: boolean
  onManage?: () => void
}) {
  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
      <Select
        value={value || ALL_VALUE}
        onValueChange={(next) => onChange(next === ALL_VALUE ? '' : next)}
      >
        <SelectTrigger className="w-full sm:w-[220px]" aria-label="학기 선택">
          <SelectValue placeholder="학기 선택" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>전체 기간</SelectItem>
          {semesters.map((semester) => (
            <SelectItem key={semester.id} value={semester.id}>
              {semester.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {canManage ? (
        <Button type="button" variant="outline" onClick={onManage}>
          학기 관리
        </Button>
      ) : null}
    </div>
  )
}
