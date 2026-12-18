import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
  updateDoc,
  deleteField,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import type { StudentPrivateProfile, VisitRecord, VisitRecordInput } from '../models/VisitRecord'

const TARGET_LIMIT = 40
const CONTENT_LIMIT = 4000
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function requireDb() {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }
  return db
}

function parseDate(value: unknown): Date | undefined {
  if (!value) return undefined
  if (value instanceof Timestamp) return value.toDate()
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? undefined : date
}

function cleanVisitInput(input: VisitRecordInput): VisitRecordInput {
  const target = input.target.trim()
  const content = input.content.trim()
  const authorName = input.authorName.trim()
  if (!target || target.length > TARGET_LIMIT) {
    throw new Error('심방 대상을 40자 안으로 적어 주세요.')
  }
  if (!DATE_PATTERN.test(input.date)) {
    throw new Error('심방 날짜를 선택해 주세요.')
  }
  if (!content || content.length > CONTENT_LIMIT) {
    throw new Error('심방 내용을 4000자 안으로 적어 주세요.')
  }
  if (!input.authorUid || !authorName) {
    throw new Error('심방 기록의 작성자를 알 수 없습니다.')
  }
  return {
    target,
    date: input.date,
    content,
    authorUid: input.authorUid,
    authorName,
  }
}

export async function getPrivateProfile(
  studentId: string,
): Promise<StudentPrivateProfile | null> {
  const database = requireDb()
  const snapshot = await getDoc(doc(database, 'students', studentId, 'private', 'profile'))
  if (!snapshot.exists()) return null
  const data = snapshot.data()
  return {
    address: typeof data.address === 'string' ? data.address : undefined,
    specialNote: typeof data.specialNote === 'string' ? data.specialNote : undefined,
  }
}

export async function savePrivateProfile(
  studentId: string,
  profile: StudentPrivateProfile,
  updatedBy: string,
): Promise<void> {
  const database = requireDb()
  const ref = doc(database, 'students', studentId, 'private', 'profile')
  const payload: Record<string, unknown> = {
    updatedAt: Timestamp.now(),
    updatedBy,
  }
  const clear: string[] = []
  if (profile.address !== undefined) {
    const address = profile.address.trim()
    if (address) payload.address = address
    else clear.push('address')
  }
  if (profile.specialNote !== undefined) {
    const specialNote = profile.specialNote.trim()
    if (specialNote) payload.specialNote = specialNote
    else clear.push('specialNote')
  }
  if (clear.length > 0) {
    const current = await getDoc(ref)
    if (current.exists()) {
      clear.forEach((field) => {
        payload[field] = deleteField()
      })
    }
  }
  await setDoc(ref, payload, { merge: true })
}

function readVisitRecord(id: string, data: Record<string, unknown>): VisitRecord | null {
  const createdAt = parseDate(data.createdAt)
  const updatedAt = parseDate(data.updatedAt) || createdAt
  if (
    typeof data.target !== 'string' ||
    typeof data.date !== 'string' ||
    typeof data.content !== 'string' ||
    typeof data.authorUid !== 'string' ||
    typeof data.authorName !== 'string' ||
    !createdAt ||
    !updatedAt
  ) {
    return null
  }
  return {
    id,
    target: data.target,
    date: data.date,
    content: data.content,
    authorUid: data.authorUid,
    authorName: data.authorName,
    createdAt,
    updatedAt,
    legacy: data.legacy === true ? true : undefined,
  }
}

export async function listVisitRecords(studentId: string): Promise<VisitRecord[]> {
  const database = requireDb()
  const snapshot = await getDocs(collection(database, 'students', studentId, 'visitRecords'))
  return snapshot.docs
    .map((item) => readVisitRecord(item.id, item.data()))
    .filter((item): item is VisitRecord => item !== null)
    .sort((left, right) => {
      const created = right.createdAt.getTime() - left.createdAt.getTime()
      if (created !== 0) return created
      return right.date.localeCompare(left.date)
    })
}

export async function createVisitRecord(
  studentId: string,
  input: VisitRecordInput,
): Promise<string> {
  const database = requireDb()
  const cleaned = cleanVisitInput(input)
  const now = Timestamp.now()
  const ref = doc(collection(database, 'students', studentId, 'visitRecords'))
  await setDoc(ref, {
    ...cleaned,
    createdAt: now,
    updatedAt: now,
  })
  return ref.id
}

export async function updateVisitRecord(
  studentId: string,
  recordId: string,
  input: Pick<VisitRecordInput, 'target' | 'date' | 'content'>,
): Promise<void> {
  const database = requireDb()
  const target = input.target.trim()
  const content = input.content.trim()
  if (!target || target.length > TARGET_LIMIT) {
    throw new Error('심방 대상을 40자 안으로 적어 주세요.')
  }
  if (!DATE_PATTERN.test(input.date)) {
    throw new Error('심방 날짜를 선택해 주세요.')
  }
  if (!content || content.length > CONTENT_LIMIT) {
    throw new Error('심방 내용을 4000자 안으로 적어 주세요.')
  }
  await updateDoc(doc(database, 'students', studentId, 'visitRecords', recordId), {
    target,
    date: input.date,
    content,
    updatedAt: Timestamp.now(),
  })
}

export async function deleteVisitRecord(studentId: string, recordId: string): Promise<void> {
  const database = requireDb()
  await deleteDoc(doc(database, 'students', studentId, 'visitRecords', recordId))
}
