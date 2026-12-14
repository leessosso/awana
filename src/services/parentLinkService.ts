import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  getDocs,
  query,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import type { ParentLink, ParentLinkStatus } from '../models/ParentLink'
import type { ParentGuardian } from '../models/User'
import { matchesStudentName } from '../lib/matchStudentName'
import { formatParentDisplayName } from '../utils/parentIdentity'

export interface CreateParentLinkInput {
  parentUid: string
  parentName: string
  parentGuardian: ParentGuardian
  phoneNumber: string
  requestedChildName: string
  suggestedStudentIds?: string[]
}

function requireDb() {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }
  return db
}

function toDate(value: unknown): Date | undefined {
  if (!value) return undefined
  if (value instanceof Timestamp) return value.toDate()
  if (value instanceof Date) return value
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? undefined : date
}

function toParentLink(id: string, data: Record<string, unknown>): ParentLink {
  const guardian = data.parentGuardian === 'father' ? 'father' : 'mother'
  const status = data.status
  const linkStatus: ParentLinkStatus =
    status === 'approved' || status === 'rejected' ? status : 'pending'
  return {
    id,
    parentUid: String(data.parentUid || ''),
    parentName: String(data.parentName || ''),
    parentGuardian: guardian,
    phoneNumber: String(data.phoneNumber || ''),
    requestedChildName: String(data.requestedChildName || ''),
    suggestedStudentIds: Array.isArray(data.suggestedStudentIds)
      ? data.suggestedStudentIds.filter((item) => typeof item === 'string')
      : [],
    status: linkStatus,
    studentId: typeof data.studentId === 'string' ? data.studentId : undefined,
    studentName:
      typeof data.studentName === 'string' ? data.studentName : undefined,
    createdAt: toDate(data.createdAt) || new Date(),
    reviewedAt: toDate(data.reviewedAt),
    reviewedBy:
      typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
  }
}

export function suggestStudentMatches<T extends { id: string; name: string }>(
  students: T[],
  query: string,
): T[] {
  const needle = query.trim().normalize('NFC')
  if (!needle) return []

  const exact = students.filter(
    (student) => student.name.trim().normalize('NFC') === needle,
  )
  if (exact.length > 0) return exact

  return students.filter((student) => matchesStudentName(student.name, needle))
}

export function displayNameFromLinks(
  guardian: ParentGuardian,
  links: ParentLink[],
): string {
  const approved = links
    .filter((link) => link.status === 'approved')
    .map((link) => link.studentName || link.requestedChildName)
  const pending = links
    .filter((link) => link.status === 'pending')
    .map((link) => link.requestedChildName)
  const names = approved.length > 0 ? approved : pending
  return formatParentDisplayName(names, guardian)
}

export async function createParentLink(
  input: CreateParentLinkInput,
): Promise<string> {
  const database = requireDb()
  const childName = input.requestedChildName.trim().normalize('NFC')
  if (childName.length < 2) {
    throw new Error('자녀 이름을 두 글자 이상 입력해주세요.')
  }

  const ref = await addDoc(collection(database, 'parentLinks'), {
    parentUid: input.parentUid,
    parentName: input.parentName.trim(),
    parentGuardian: input.parentGuardian,
    phoneNumber: input.phoneNumber,
    requestedChildName: childName,
    suggestedStudentIds: input.suggestedStudentIds || [],
    status: 'pending',
    createdAt: Timestamp.now(),
  })

  const links = await listParentLinksByParent(input.parentUid)
  await updateDoc(doc(database, 'users', input.parentUid), {
    displayName: displayNameFromLinks(input.parentGuardian, links),
  })

  return ref.id
}

export async function listParentLinksByParent(
  parentUid: string,
): Promise<ParentLink[]> {
  const database = requireDb()
  const snapshot = await getDocs(
    query(collection(database, 'parentLinks'), where('parentUid', '==', parentUid)),
  )
  return snapshot.docs
    .map((item) => toParentLink(item.id, item.data()))
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
}

export async function listPendingParentLinks(): Promise<ParentLink[]> {
  const database = requireDb()
  const snapshot = await getDocs(
    query(collection(database, 'parentLinks'), where('status', '==', 'pending')),
  )
  return snapshot.docs
    .map((item) => toParentLink(item.id, item.data()))
    .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime())
}

export async function approveParentLink(input: {
  linkId: string
  studentId: string
  studentName: string
  reviewerUid: string
}): Promise<void> {
  const database = requireDb()
  const pending = await listPendingParentLinks()
  const current = pending.find((link) => link.id === input.linkId)
  if (!current) {
    throw new Error('이미 처리된 연결 요청입니다.')
  }
  if (!input.studentId) {
    throw new Error('연결할 학생을 선택해주세요.')
  }

  const existing = await listParentLinksByParent(current.parentUid)
  const nextLinks = existing.map((link) =>
    link.id === current.id
      ? {
          ...link,
          status: 'approved' as const,
          studentId: input.studentId,
          studentName: input.studentName,
        }
      : link,
  )

  await updateDoc(doc(database, 'users', current.parentUid), {
    linkedStudentIds: arrayUnion(input.studentId),
    displayName: displayNameFromLinks(current.parentGuardian, nextLinks),
  })
  await updateDoc(doc(database, 'parentLinks', current.id), {
    status: 'approved',
    studentId: input.studentId,
    studentName: input.studentName,
    reviewedAt: Timestamp.now(),
    reviewedBy: input.reviewerUid,
  })
}

export async function rejectParentLink(
  linkId: string,
  reviewerUid: string,
): Promise<void> {
  const database = requireDb()
  const pending = await listPendingParentLinks()
  const current = pending.find((link) => link.id === linkId)
  if (!current) {
    throw new Error('이미 처리된 연결 요청입니다.')
  }

  const existing = await listParentLinksByParent(current.parentUid)
  const nextLinks = existing.map((link) =>
    link.id === current.id ? { ...link, status: 'rejected' as const } : link,
  )

  await updateDoc(doc(database, 'parentLinks', current.id), {
    status: 'rejected',
    reviewedAt: Timestamp.now(),
    reviewedBy: reviewerUid,
  })
  await updateDoc(doc(database, 'users', current.parentUid), {
    displayName: displayNameFromLinks(current.parentGuardian, nextLinks),
  })
}
