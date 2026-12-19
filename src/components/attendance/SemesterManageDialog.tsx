import { useState } from 'react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Checkbox } from '../ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { labelClass } from '../ui/typeScale'
import type { Semester, SemesterInput } from '../../models/Semester'
import {
  createSemester,
  deleteSemester,
  updateSemester,
} from '../../services/semesterService'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'

const emptyDraft: SemesterInput = {
  name: '',
  startDate: '',
  endDate: '',
  isActive: true,
}

export function SemesterManageDialog({
  open,
  onOpenChange,
  semesters,
  createdBy,
  onChanged,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  semesters: Semester[]
  createdBy: string
  onChanged: () => Promise<void> | void
}) {
  const [draft, setDraft] = useState<SemesterInput>(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const resetForm = () => {
    setDraft(emptyDraft)
    setEditingId(null)
  }

  const startEdit = (semester: Semester) => {
    setEditingId(semester.id)
    setDraft({
      name: semester.name,
      startDate: semester.startDate,
      endDate: semester.endDate,
      isActive: semester.isActive,
    })
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      if (editingId) {
        await updateSemester(editingId, draft)
        notifySuccess('학기를 수정했습니다.')
      } else {
        await createSemester(draft, createdBy)
        notifySuccess('학기를 추가했습니다.')
      }
      resetForm()
      await onChanged()
    } catch (error) {
      notifyError(errorText(error, '학기를 저장하지 못했습니다.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (semester: Semester) => {
    if (!window.confirm(`${semester.name} 학기를 삭제할까요?`)) return
    setSaving(true)
    try {
      await deleteSemester(semester.id)
      if (editingId === semester.id) resetForm()
      notifySuccess('학기를 삭제했습니다.')
      await onChanged()
    } catch (error) {
      notifyError(errorText(error, '학기를 삭제하지 못했습니다.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm()
        onOpenChange(next)
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>학기 관리</DialogTitle>
          <DialogDescription>
            학기 이름과 기간을 정해 두면 출석률을 학기별로 볼 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block space-y-1">
            <span className={labelClass}>학기 이름</span>
            <Input
              value={draft.name}
              onChange={(event) =>
                setDraft((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="예: 2026 상반기"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className={labelClass}>시작일</span>
              <Input
                type="date"
                value={draft.startDate}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    startDate: event.target.value,
                  }))
                }
              />
            </label>
            <label className="block space-y-1">
              <span className={labelClass}>종료일</span>
              <Input
                type="date"
                value={draft.endDate}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    endDate: event.target.value,
                  }))
                }
              />
            </label>
          </div>
          <label className="flex h-11 items-center gap-3 text-sm">
            <Checkbox
              checked={draft.isActive !== false}
              onCheckedChange={(checked) =>
                setDraft((current) => ({
                  ...current,
                  isActive: checked === true,
                }))
              }
            />
            사용 중인 학기
          </label>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {editingId ? (
            <Button type="button" variant="outline" onClick={resetForm}>
              새로 입력
            </Button>
          ) : (
            <span />
          )}
          <Button type="button" onClick={() => void handleSave()} disabled={saving}>
            {editingId ? '학기 수정' : '학기 추가'}
          </Button>
        </DialogFooter>

        <div className="space-y-2">
          {semesters.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              아직 등록된 학기가 없습니다.
            </p>
          ) : (
            semesters.map((semester) => (
              <div
                key={semester.id}
                className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium">{semester.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {semester.startDate} ~ {semester.endDate}
                    {semester.isActive ? '' : ' · 사용 안 함'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => startEdit(semester)}
                  >
                    수정
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleDelete(semester)}
                    disabled={saving}
                  >
                    삭제
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
