import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import type { TeacherPost, TeacherPostInput } from '../models/TeacherPost'
import type { User } from '../models/User'
import { parseDriveLinkInput } from '../utils/driveLinks'

const COLLECTION = 'teacherPosts'

function requireDb() {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }
  return db
}

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate()
  if (value instanceof Date) return value
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return date
  }
  return new Date()
}

function toPost(id: string, data: Record<string, unknown>): TeacherPost {
  const driveLinks = Array.isArray(data.driveLinks)
    ? data.driveLinks.filter((item): item is string => typeof item === 'string')
    : []

  return {
    id,
    title: typeof data.title === 'string' ? data.title : '',
    body: typeof data.body === 'string' ? data.body : '',
    driveLinks,
    pinned: data.pinned === true,
    authorId: typeof data.authorId === 'string' ? data.authorId : '',
    authorName: typeof data.authorName === 'string' ? data.authorName : '',
    authorRole: data.authorRole as TeacherPost['authorRole'],
    authorOfficerPosition:
      data.authorOfficerPosition as TeacherPost['authorOfficerPosition'],
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  }
}

export function normalizeTeacherPostInput(input: TeacherPostInput): TeacherPostInput {
  const title = input.title.trim()
  const body = input.body.trim()
  if (!title) throw new Error('제목을 입력해주세요.')
  if (title.length > 120) throw new Error('제목은 120자까지 입력할 수 있습니다.')
  if (!body) throw new Error('내용을 입력해주세요.')
  if (body.length > 20000) {
    throw new Error('내용은 2만 자까지 입력할 수 있습니다.')
  }

  return {
    title,
    body,
    driveLinks: parseDriveLinkInput(input.driveLinks.join('\n')),
    pinned: input.pinned === true,
  }
}

export function sortTeacherPosts(posts: TeacherPost[]) {
  return [...posts].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.createdAt.getTime() - a.createdAt.getTime()
  })
}

export async function listTeacherPosts(): Promise<TeacherPost[]> {
  const firestore = requireDb()
  const snapshot = await getDocs(collection(firestore, COLLECTION))
  return sortTeacherPosts(snapshot.docs.map((item) => toPost(item.id, item.data())))
}

export async function getTeacherPost(postId: string): Promise<TeacherPost | null> {
  const firestore = requireDb()
  const snapshot = await getDoc(doc(firestore, COLLECTION, postId))
  if (!snapshot.exists()) return null
  return toPost(snapshot.id, snapshot.data())
}

export async function createTeacherPost(
  input: TeacherPostInput,
  author: User,
): Promise<string> {
  const firestore = requireDb()
  const normalized = normalizeTeacherPostInput(input)
  const now = Timestamp.now()
  const payload: Record<string, unknown> = {
    title: normalized.title,
    body: normalized.body,
    driveLinks: normalized.driveLinks,
    pinned: normalized.pinned,
    authorId: author.uid,
    authorName: author.displayName,
    authorRole: author.role,
    createdAt: now,
    updatedAt: now,
  }
  if (author.officerPosition) {
    payload.authorOfficerPosition = author.officerPosition
  }

  const created = await addDoc(collection(firestore, COLLECTION), payload)
  return created.id
}

export async function updateTeacherPost(
  postId: string,
  input: TeacherPostInput,
): Promise<void> {
  const firestore = requireDb()
  const normalized = normalizeTeacherPostInput(input)
  await updateDoc(doc(firestore, COLLECTION, postId), {
    title: normalized.title,
    body: normalized.body,
    driveLinks: normalized.driveLinks,
    pinned: normalized.pinned,
    updatedAt: Timestamp.now(),
  })
}

export async function setTeacherPostPinned(
  postId: string,
  pinned: boolean,
): Promise<void> {
  const firestore = requireDb()
  await updateDoc(doc(firestore, COLLECTION, postId), { pinned })
}

export async function deleteTeacherPost(postId: string): Promise<void> {
  const firestore = requireDb()
  await deleteDoc(doc(firestore, COLLECTION, postId))
}
