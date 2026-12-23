import { useRef, useState } from 'react'
import { Button } from '../ui/Button'
import { ProfileAvatar } from './ProfileAvatar'
import type { ProfilePhotoKind } from '../../models/ProfilePhoto'
import { prepareProfilePhoto } from '../../lib/profilePhoto'
import {
  deleteProfilePhoto,
  saveProfilePhoto,
} from '../../services/profilePhotoService'
import { useAuthStore } from '../../store/authStore'
import { useProfilePhotoStore } from '../../store/profilePhotoStore'
import { canManageProfilePhotos } from '../../utils/permissions'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { profilePhotoCacheKey } from '../../lib/profilePhoto'

interface ProfilePhotoEditorProps {
  kind: ProfilePhotoKind
  id: string
  name: string
}

export function ProfilePhotoEditor({ kind, id, name }: ProfilePhotoEditorProps) {
  const user = useAuthStore((state) => state.user)
  const canManage = canManageProfilePhotos(user)
  const dataUrl = useProfilePhotoStore(
    (state) => state.photos[profilePhotoCacheKey(kind, id)],
  )
  const setPhoto = useProfilePhotoStore((state) => state.setPhoto)
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const openPicker = () => {
    inputRef.current?.click()
  }

  const handleFile = async (file: File | undefined) => {
    if (!file || !user?.uid || !canManage) return
    setBusy(true)
    try {
      const prepared = await prepareProfilePhoto(file)
      await saveProfilePhoto(kind, id, prepared, user.uid)
      setPhoto(kind, id, prepared.dataUrl)
      notifySuccess(dataUrl ? '프로필 사진을 바꿨습니다.' : '프로필 사진을 올렸습니다.')
    } catch (error) {
      notifyError(errorText(error, '프로필 사진을 저장하지 못했습니다.'))
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleDelete = async () => {
    if (!canManage || !dataUrl) return
    if (!window.confirm('프로필 사진을 삭제할까요?')) return
    setBusy(true)
    try {
      await deleteProfilePhoto(kind, id)
      setPhoto(kind, id, null)
      notifySuccess('프로필 사진을 삭제했습니다.')
    } catch (error) {
      notifyError(errorText(error, '프로필 사진을 삭제하지 못했습니다.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
      <ProfileAvatar kind={kind} id={id} name={name} className="h-16 w-16" />
      {canManage ? (
        <div className="flex min-w-0 flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              void handleFile(event.target.files?.[0])
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={busy}
            onClick={openPicker}
          >
            {busy ? '처리 중...' : dataUrl ? '사진 바꾸기' : '사진 올리기'}
          </Button>
          {dataUrl ? (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={busy}
              onClick={() => {
                void handleDelete()
              }}
            >
              사진 삭제
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
