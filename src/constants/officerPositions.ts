import { OfficerPosition } from '../models/User'

export interface OfficerPositionInfo {
  value: OfficerPosition
  label: string
}

export const OFFICER_POSITIONS: OfficerPositionInfo[] = [
  { value: OfficerPosition.PASTOR, label: '담당목사/전도사' },
  { value: OfficerPosition.ELDER, label: '담당장로' },
  { value: OfficerPosition.HEAD_DEACON, label: '부장집사' },
  { value: OfficerPosition.GENERAL_SECRETARY, label: '총무' },
  { value: OfficerPosition.TREASURER, label: '회계' },
  { value: OfficerPosition.CLERK, label: '서기' },
]

export const NO_OFFICER_POSITION = 'none'

export function getOfficerPositionLabel(
  position?: OfficerPosition | string | null,
): string {
  return (
    OFFICER_POSITIONS.find((item) => item.value === position)?.label ?? ''
  )
}
