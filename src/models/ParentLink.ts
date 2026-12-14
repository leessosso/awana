import type { ParentGuardian } from './User'

export type ParentLinkStatus = 'pending' | 'approved' | 'rejected'

export interface ParentLink {
  id: string
  parentUid: string
  parentName: string
  parentGuardian: ParentGuardian
  phoneNumber: string
  requestedChildName: string
  suggestedStudentIds: string[]
  status: ParentLinkStatus
  studentId?: string
  studentName?: string
  createdAt: Date
  reviewedAt?: Date
  reviewedBy?: string
}
