import { SATURDAY_RECORD_LOCK_MESSAGE } from '../../utils/saturdayRecordLock'

export function SaturdayRecordLockNotice({ locked }: { locked: boolean }) {
  if (!locked) return null
  return (
    <p className="text-sm text-muted-foreground break-keep">
      {SATURDAY_RECORD_LOCK_MESSAGE}
    </p>
  )
}
