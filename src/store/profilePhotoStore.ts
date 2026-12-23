import { create } from 'zustand'
import type { ProfilePhotoKind } from '../models/ProfilePhoto'
import { profilePhotoCacheKey } from '../lib/profilePhoto'
import { getProfilePhoto } from '../services/profilePhotoService'
import { useAuthStore } from './authStore'
import {
  canReadStudentPhoto,
  canReadTeacherPhoto,
} from '../utils/permissions'

interface ProfilePhotoState {
  photos: Record<string, string | null>
  loadPhoto: (kind: ProfilePhotoKind, id: string) => Promise<void>
  setPhoto: (kind: ProfilePhotoKind, id: string, dataUrl: string | null) => void
}

const inflight = new Map<string, Promise<void>>()

function canRead(kind: ProfilePhotoKind, id: string) {
  const user = useAuthStore.getState().user
  if (kind === 'student') return canReadStudentPhoto(user, id)
  return canReadTeacherPhoto(user)
}

export const useProfilePhotoStore = create<ProfilePhotoState>((set, get) => ({
  photos: {},

  loadPhoto: async (kind, id) => {
    if (!id) return
    const key = profilePhotoCacheKey(kind, id)
    if (key in get().photos) return
    const pending = inflight.get(key)
    if (pending) {
      await pending
      return
    }

    const task = (async () => {
      if (!canRead(kind, id)) {
        set((state) => ({ photos: { ...state.photos, [key]: null } }))
        return
      }
      try {
        const photo = await getProfilePhoto(kind, id)
        set((state) => ({
          photos: { ...state.photos, [key]: photo?.dataUrl ?? null },
        }))
      } catch {
        set((state) => ({ photos: { ...state.photos, [key]: null } }))
      }
    })()

    inflight.set(key, task)
    try {
      await task
    } finally {
      inflight.delete(key)
    }
  },

  setPhoto: (kind, id, dataUrl) => {
    const key = profilePhotoCacheKey(kind, id)
    set((state) => ({ photos: { ...state.photos, [key]: dataUrl } }))
  },
}))
