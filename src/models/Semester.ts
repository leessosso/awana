export interface Semester {
  id: string
  name: string
  startDate: string
  endDate: string
  isActive: boolean
  createdAt: Date
  updatedAt?: Date
  createdBy: string
}

export interface SemesterInput {
  name: string
  startDate: string
  endDate: string
  isActive?: boolean
}
