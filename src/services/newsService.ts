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
import type { NewsItem, NewsItemInput } from '../models/NewsItem'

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

function toNewsItem(id: string, data: Record<string, unknown>): NewsItem {
  return {
    id,
    title: String(data.title || ''),
    body: String(data.body || ''),
    date: String(data.date || ''),
    createdBy: String(data.createdBy || ''),
    authorName: String(data.authorName || ''),
    pinned: data.pinned === true,
    createdAt: toDate(data.createdAt),
    updatedAt: data.updatedAt ? toDate(data.updatedAt) : undefined,
  }
}

export function sortNewsItems(items: NewsItem[]): NewsItem[] {
  return [...items].sort((left, right) => {
    if (left.pinned !== right.pinned) return left.pinned ? -1 : 1
    if (left.date !== right.date) return right.date.localeCompare(left.date)
    return right.createdAt.getTime() - left.createdAt.getTime()
  })
}

function normalizeNewsInput(input: NewsItemInput) {
  const title = input.title.trim()
  const body = input.body.trim()
  if (!title || !body || !input.date) {
    throw new Error('제목, 내용, 날짜를 모두 입력해주세요.')
  }
  return {
    title,
    body,
    date: input.date,
    authorName: input.authorName.trim() || '선생님',
    pinned: input.pinned === true,
  }
}

export async function listNews(): Promise<NewsItem[]> {
  const database = requireDb()
  const snapshot = await getDocs(collection(database, 'news'))
  return sortNewsItems(snapshot.docs.map((item) => toNewsItem(item.id, item.data())))
}

export async function getNews(newsId: string): Promise<NewsItem | null> {
  const database = requireDb()
  const snapshot = await getDoc(doc(database, 'news', newsId))
  if (!snapshot.exists()) return null
  return toNewsItem(snapshot.id, snapshot.data())
}

export async function createNews(
  input: NewsItemInput,
  createdBy: string,
): Promise<string> {
  const database = requireDb()
  const normalized = normalizeNewsInput(input)
  const created = await addDoc(collection(database, 'news'), {
    title: normalized.title,
    body: normalized.body,
    date: normalized.date,
    pinned: normalized.pinned,
    createdBy,
    authorName: normalized.authorName,
    createdAt: Timestamp.now(),
  })
  return created.id
}

export async function updateNews(
  newsId: string,
  input: NewsItemInput,
): Promise<void> {
  const database = requireDb()
  const normalized = normalizeNewsInput(input)
  await updateDoc(doc(database, 'news', newsId), {
    title: normalized.title,
    body: normalized.body,
    date: normalized.date,
    pinned: normalized.pinned,
    authorName: normalized.authorName,
    updatedAt: Timestamp.now(),
  })
}

export async function setNewsPinned(newsId: string, pinned: boolean): Promise<void> {
  const database = requireDb()
  await updateDoc(doc(database, 'news', newsId), { pinned })
}

export async function deleteNews(newsId: string): Promise<void> {
  const database = requireDb()
  await deleteDoc(doc(database, 'news', newsId))
}
