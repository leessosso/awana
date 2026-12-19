import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  Timestamp,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import {
  TeacherAttendanceStatus,
  teacherAttendanceDocId,
  type TeacherAttendance,
  type TeacherAttendanceInput,
} from '../models/TeacherAttendance'
import { attendanceDateKey } from '../utils/attendanceDate'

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

function toTeacherAttendance(
  id: string,
  data: Record<string, unknown>,
): TeacherAttendance {
  const status = data.status
  return {
    id,
    teacherId: String(data.teacherId || ''),
    teacherName: String(data.teacherName || ''),
    date: attendanceDateKey(String(data.date || '')),
    status:
      status === TeacherAttendanceStatus.LATE ||
      status === TeacherAttendanceStatus.ABSENT
        ? status
        : TeacherAttendanceStatus.PRESENT,
    notes: data.notes ? String(data.notes) : undefined,
    checkedBy: String(data.checkedBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: data.updatedAt ? toDate(data.updatedAt) : undefined,
  }
}

export async function listTeacherAttendance(): Promise<TeacherAttendance[]> {
  if (!isFirebaseConfigured() || !db) return []
  const snapshot = await getDocs(collection(db, 'teacherAttendance'))
  return snapshot.docs.map((item) => toTeacherAttendance(item.id, item.data()))
}

export async function listTeacherAttendanceByDate(
  date: string,
): Promise<TeacherAttendance[]> {
  const records = await listTeacherAttendance()
  return records.filter((record) => record.date === date)
}

export async function saveTeacherAttendance(
  input: TeacherAttendanceInput,
  checkedBy: string,
  existing?: TeacherAttendance | null,
): Promise<void> {
  const database = requireDb()
  const id = teacherAttendanceDocId(input.date, input.teacherId)
  const now = Timestamp.now()
  await setDoc(doc(database, 'teacherAttendance', id), {
    teacherId: input.teacherId,
    teacherName: input.teacherName,
    date: input.date,
    status: input.status,
    notes: input.notes || '',
    checkedBy,
    createdAt: existing?.createdAt
      ? Timestamp.fromDate(existing.createdAt)
      : now,
    updatedAt: now,
  })
}

export async function deleteTeacherAttendance(
  date: string,
  teacherId: string,
): Promise<void> {
  const database = requireDb()
  await deleteDoc(
    doc(database, 'teacherAttendance', teacherAttendanceDocId(date, teacherId)),
  )
}
