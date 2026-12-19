import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import type { Semester, SemesterInput } from '../models/Semester'
import { sortSemesters } from '../utils/attendanceRate'

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

function requireDb() {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }
  return db
}

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate()
  if (value instanceof Date) return value
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? new Date() : date
}

function toSemester(id: string, data: Record<string, unknown>): Semester {
  return {
    id,
    name: String(data.name || ''),
    startDate: String(data.startDate || ''),
    endDate: String(data.endDate || ''),
    isActive: data.isActive !== false,
    createdAt: toDate(data.createdAt),
    updatedAt: data.updatedAt ? toDate(data.updatedAt) : undefined,
    createdBy: String(data.createdBy || ''),
  }
}

export function normalizeSemesterInput(input: SemesterInput) {
  const name = input.name.trim()
  const startDate = input.startDate.trim()
  const endDate = input.endDate.trim()
  if (!name) throw new Error('학기 이름을 입력해주세요.')
  if (name.length > 80) throw new Error('학기 이름은 80자까지 입력할 수 있습니다.')
  if (!DATE_KEY.test(startDate) || !DATE_KEY.test(endDate)) {
    throw new Error('시작일과 종료일을 입력해주세요.')
  }
  if (startDate > endDate) {
    throw new Error('종료일은 시작일보다 빠를 수 없습니다.')
  }
  return {
    name,
    startDate,
    endDate,
    isActive: input.isActive !== false,
  }
}

export async function listSemesters(): Promise<Semester[]> {
  if (!isFirebaseConfigured() || !db) return []
  const snapshot = await getDocs(collection(db, 'semesters'))
  return sortSemesters(
    snapshot.docs.map((item) => toSemester(item.id, item.data())),
  )
}

export async function createSemester(
  input: SemesterInput,
  createdBy: string,
): Promise<string> {
  const database = requireDb()
  const normalized = normalizeSemesterInput(input)
  const created = await addDoc(collection(database, 'semesters'), {
    ...normalized,
    createdBy,
    createdAt: Timestamp.now(),
  })
  return created.id
}

export async function updateSemester(
  semesterId: string,
  input: SemesterInput,
): Promise<void> {
  const database = requireDb()
  const normalized = normalizeSemesterInput(input)
  await updateDoc(doc(database, 'semesters', semesterId), {
    ...normalized,
    updatedAt: Timestamp.now(),
  })
}

export async function deleteSemester(semesterId: string): Promise<void> {
  const database = requireDb()
  await deleteDoc(doc(database, 'semesters', semesterId))
}
