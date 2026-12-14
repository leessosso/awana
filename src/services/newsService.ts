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
    createdAt: toDate(data.createdAt),
    updatedAt: data.updatedAt ? toDate(data.updatedAt) : undefined,
  }
}

function sortNews(items: NewsItem[]) {
  return items.sort((left, right) => {
    if (left.date !== right.date) return right.date.localeCompare(left.date)
    return right.createdAt.getTime() - left.createdAt.getTime()
  })
}

export async function listNews(): Promise<NewsItem[]> {
  const database = requireDb()
  const snapshot = await getDocs(collection(database, 'news'))
  return sortNews(snapshot.docs.map((item) => toNewsItem(item.id, item.data())))
}

export async function createNews(
  input: NewsItemInput,
  createdBy: string,
): Promise<void> {
  const database = requireDb()
  const title = input.title.trim()
  const body = input.body.trim()
  if (!title || !body || !input.date) {
    throw new Error('제목, 내용, 날짜를 모두 입력해주세요.')
  }
  await addDoc(collection(database, 'news'), {
    title,
    body,
    date: input.date,
    createdBy,
    authorName: input.authorName.trim() || '선생님',
    createdAt: Timestamp.now(),
  })
}

export async function updateNews(
  newsId: string,
  input: NewsItemInput,
): Promise<void> {
  const database = requireDb()
  const title = input.title.trim()
  const body = input.body.trim()
  if (!title || !body || !input.date) {
    throw new Error('제목, 내용, 날짜를 모두 입력해주세요.')
  }
  await updateDoc(doc(database, 'news', newsId), {
    title,
    body,
    date: input.date,
    authorName: input.authorName.trim() || '선생님',
    updatedAt: Timestamp.now(),
  })
}

export async function deleteNews(newsId: string): Promise<void> {
  const database = requireDb()
  await deleteDoc(doc(database, 'news', newsId))
}
