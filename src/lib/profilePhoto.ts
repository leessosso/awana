import type { PreparedProfilePhoto, ProfilePhotoMimeType } from '../models/ProfilePhoto'

export const PROFILE_PHOTO_MAX_FILE_BYTES = 10 * 1024 * 1024
export const PROFILE_PHOTO_MAX_EDGE = 256
export const PROFILE_PHOTO_MAX_DATA_URL_CHARS = 120000
export const PROFILE_PHOTO_MAX_BYTES = 90000

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const DATA_URL_PATTERN =
  /^data:(image\/jpeg|image\/webp);base64,[A-Za-z0-9+/=]+$/

export function profilePhotoCacheKey(kind: 'student' | 'user', id: string) {
  return `${kind}:${id}`
}

export function isAllowedProfilePhotoFile(file: File): string | null {
  if (!ALLOWED_TYPES.has(file.type)) {
    return 'JPEG, PNG, WebP 사진만 올릴 수 있습니다.'
  }
  if (file.size <= 0) {
    return '사진 파일을 읽지 못했습니다.'
  }
  if (file.size > PROFILE_PHOTO_MAX_FILE_BYTES) {
    return '사진 파일은 10MB 이하여야 합니다.'
  }
  return null
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) return 0
  const base64 = dataUrl.slice(comma + 1)
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding)
}

export function isProfilePhotoDataUrl(dataUrl: string): boolean {
  return (
    dataUrl.length > 32 &&
    dataUrl.length <= PROFILE_PHOTO_MAX_DATA_URL_CHARS &&
    DATA_URL_PATTERN.test(dataUrl)
  )
}

export function mimeTypeFromDataUrl(dataUrl: string): ProfilePhotoMimeType | null {
  if (dataUrl.startsWith('data:image/jpeg;base64,')) return 'image/jpeg'
  if (dataUrl.startsWith('data:image/webp;base64,')) return 'image/webp'
  return null
}

function canvasToDataUrl(
  canvas: HTMLCanvasElement,
  mimeType: ProfilePhotoMimeType,
  quality: number,
): string {
  return canvas.toDataURL(mimeType, quality)
}

async function loadBitmap(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return await createImageBitmap(file)
  }
}

function drawSquareCrop(
  source: ImageBitmap,
  edge: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = edge
  canvas.height = edge
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('사진을 처리할 수 없습니다.')
  }
  const size = Math.min(source.width, source.height)
  const sx = (source.width - size) / 2
  const sy = (source.height - size) / 2
  context.drawImage(source, sx, sy, size, size, 0, 0, edge, edge)
  return canvas
}

function compressCanvas(canvas: HTMLCanvasElement): PreparedProfilePhoto {
  const attempts: Array<{ mimeType: ProfilePhotoMimeType; quality: number }> = [
    { mimeType: 'image/webp', quality: 0.82 },
    { mimeType: 'image/webp', quality: 0.7 },
    { mimeType: 'image/jpeg', quality: 0.82 },
    { mimeType: 'image/jpeg', quality: 0.7 },
    { mimeType: 'image/jpeg', quality: 0.58 },
    { mimeType: 'image/jpeg', quality: 0.46 },
  ]

  for (const attempt of attempts) {
    const dataUrl = canvasToDataUrl(canvas, attempt.mimeType, attempt.quality)
    const mimeType = mimeTypeFromDataUrl(dataUrl)
    if (!mimeType || !isProfilePhotoDataUrl(dataUrl)) continue
    const byteSize = estimateDataUrlBytes(dataUrl)
    if (byteSize > 0 && byteSize <= PROFILE_PHOTO_MAX_BYTES) {
      return {
        dataUrl,
        mimeType,
        byteSize,
        width: canvas.width,
        height: canvas.height,
      }
    }
  }

  throw new Error('사진을 더 작게 줄이지 못했습니다. 다른 사진을 선택해 주세요.')
}

/** 원본을 검사한 뒤 정사각형 중앙 크롭, 256px 리사이즈, JPEG/WebP 압축을 한다. */
export async function prepareProfilePhoto(
  file: File,
): Promise<PreparedProfilePhoto> {
  const fileError = isAllowedProfilePhotoFile(file)
  if (fileError) throw new Error(fileError)

  const bitmap = await loadBitmap(file)
  try {
    if (bitmap.width < 1 || bitmap.height < 1) {
      throw new Error('사진 크기를 확인하지 못했습니다.')
    }
    const canvas = drawSquareCrop(bitmap, PROFILE_PHOTO_MAX_EDGE)
    return compressCanvas(canvas)
  } finally {
    bitmap.close()
  }
}
