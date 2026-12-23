import {
  estimateDataUrlBytes,
  isAllowedProfilePhotoFile,
  isProfilePhotoDataUrl,
  mimeTypeFromDataUrl,
} from './profilePhoto'

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message)
}

const jpeg =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRocISw'

assert(isProfilePhotoDataUrl(jpeg), '짧은 JPEG data URL을 허용한다')
assert(
  !isProfilePhotoDataUrl('data:image/png;base64,aaaa'),
  'PNG data URL은 저장하지 않는다',
)
assert(
  mimeTypeFromDataUrl(jpeg) === 'image/jpeg',
  'JPEG data URL에서 mime을 읽는다',
)
assert(estimateDataUrlBytes(jpeg) > 0, 'data URL 바이트 크기를 계산한다')

const jpegFile = new File([new Uint8Array(12)], 'face.jpg', { type: 'image/jpeg' })
assert(isAllowedProfilePhotoFile(jpegFile) === null, 'JPEG 파일은 허용한다')

const gifFile = new File([new Uint8Array(12)], 'face.gif', { type: 'image/gif' })
assert(
  isAllowedProfilePhotoFile(gifFile) === 'JPEG, PNG, WebP 사진만 올릴 수 있습니다.',
  'GIF는 거부한다',
)

const huge = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'face.jpg', {
  type: 'image/jpeg',
})
assert(
  isAllowedProfilePhotoFile(huge) === '사진 파일은 10MB 이하여야 합니다.',
  '10MB를 넘는 파일은 거부한다',
)

console.log('profile photo helpers ok')
