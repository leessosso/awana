/** 선생님만 보는 학생 메모. students/{id}/private/profile */
export interface StudentPrivateProfile {
  address?: string
  specialNote?: string
}

export interface VisitRecord {
  id: string
  target: string
  date: string
  content: string
  authorUid: string
  authorName: string
  createdAt: Date
  updatedAt: Date
  legacy?: boolean
}

export interface VisitRecordInput {
  target: string
  date: string
  content: string
  authorUid: string
  authorName: string
}
