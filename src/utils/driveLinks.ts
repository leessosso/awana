const DRIVE_HOSTS = new Set(['drive.google.com', 'docs.google.com'])

export function isGoogleDriveUrl(value: string): boolean {
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' && DRIVE_HOSTS.has(url.hostname.toLowerCase())
  } catch {
    return false
  }
}

export function parseDriveLinkInput(value: string): string[] {
  const links = value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (links.length > 10) {
    throw new Error('링크는 10개까지 넣을 수 있습니다.')
  }

  const invalid = links.find((link) => !isGoogleDriveUrl(link))
  if (invalid) {
    throw new Error(
      'Google Drive 또는 Google 문서 링크만 넣을 수 있습니다. https://drive.google.com 또는 https://docs.google.com 주소를 한 줄에 하나씩 적어 주세요.',
    )
  }

  return links
}

export function driveLinkLabel(url: string, index: number, total: number): string {
  let kind = 'Drive'
  try {
    const path = new URL(url).pathname
    if (path.includes('/document')) kind = '문서'
    else if (path.includes('/spreadsheets')) kind = '스프레드시트'
    else if (path.includes('/presentation')) kind = '프레젠테이션'
    else if (path.includes('/folders')) kind = '폴더'
    else if (path.includes('/file')) kind = '파일'
  } catch {
    kind = 'Drive'
  }
  return total > 1 ? `${kind} ${index + 1}` : kind
}
