import {
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  Timestamp,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import type {
  PreparedProfilePhoto,
  ProfilePhoto,
  ProfilePhotoKind,
} from '../models/ProfilePhoto'
import {
  isProfilePhotoDataUrl,
  mimeTypeFromDataUrl,
} from '../lib/profilePhoto'

function requireDb() {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }
  return db
}

function photoRef(kind: ProfilePhotoKind, id: string) {
  const database = requireDb()
  if (kind === 'student') {
    return doc(database, 'students', id, 'photo', 'profile')
  }
  return doc(database, 'users', id, 'photo', 'profile')
}

function parseDate(value: unknown): Date | undefined {
  if (!value) return undefined
  if (value instanceof Timestamp) return value.toDate()
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? undefined : date
}

function readPhoto(data: Record<string, unknown>): ProfilePhoto | null {
  const dataUrl = typeof data.dataUrl === 'string' ? data.dataUrl : ''
  const mimeType = mimeTypeFromDataUrl(dataUrl)
  const updatedAt = parseDate(data.updatedAt)
  if (
    !mimeType ||
    !isProfilePhotoDataUrl(dataUrl) ||
    typeof data.updatedBy !== 'string' ||
    !updatedAt
  ) {
    return null
  }
  return {
    dataUrl,
    mimeType,
    byteSize: typeof data.byteSize === 'number' ? data.byteSize : 0,
    width: typeof data.width === 'number' ? data.width : 0,
    height: typeof data.height === 'number' ? data.height : 0,
    updatedAt,
    updatedBy: data.updatedBy,
  }
}

export async function getProfilePhoto(
  kind: ProfilePhotoKind,
  id: string,
): Promise<ProfilePhoto | null> {
  const snapshot = await getDoc(photoRef(kind, id))
  if (!snapshot.exists()) return null
  return readPhoto(snapshot.data())
}

export async function saveProfilePhoto(
  kind: ProfilePhotoKind,
  id: string,
  photo: PreparedProfilePhoto,
  updatedBy: string,
): Promise<void> {
  if (!updatedBy) {
    throw new Error('사진을 저장할 권한이 없습니다.')
  }
  if (!isProfilePhotoDataUrl(photo.dataUrl)) {
    throw new Error('저장할 수 없는 사진 형식입니다.')
  }
  await setDoc(photoRef(kind, id), {
    dataUrl: photo.dataUrl,
    mimeType: photo.mimeType,
    byteSize: photo.byteSize,
    width: photo.width,
    height: photo.height,
    updatedAt: Timestamp.now(),
    updatedBy,
  })
}

export async function deleteProfilePhoto(
  kind: ProfilePhotoKind,
  id: string,
): Promise<void> {
  await deleteDoc(photoRef(kind, id))
}
