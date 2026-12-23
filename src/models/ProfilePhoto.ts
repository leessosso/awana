export type ProfilePhotoKind = 'student' | 'user'

export type ProfilePhotoMimeType = 'image/jpeg' | 'image/webp'

export interface ProfilePhoto {
  dataUrl: string
  mimeType: ProfilePhotoMimeType
  byteSize: number
  width: number
  height: number
  updatedAt: Date
  updatedBy: string
}

export interface PreparedProfilePhoto {
  dataUrl: string
  mimeType: ProfilePhotoMimeType
  byteSize: number
  width: number
  height: number
}
