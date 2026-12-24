import { rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'

export const CHURCH_LOGO_PATH = 'logos/deungchon-church.png'
export const SPARKS_LOGO_PATH = 'logos/sparks.png'
export const TNT_LOGO_PATH = 'logos/tnt.png'

const SPARKS_PAGE_HEIGHT = 842
const TNT_PAGE_HEIGHT = 841

function drawCenteredTitle({
  page,
  font,
  text,
  centerX,
  centerTop,
  size,
  pageHeight,
}: {
  page: PDFPage
  font: PDFFont
  text: string
  centerX: number
  centerTop: number
  size: number
  pageHeight: number
}) {
  const width = font.widthOfTextAtSize(text, size)
  page.drawText(text, {
    x: centerX - width / 2,
    y: pageHeight - centerTop - size * 0.35,
    size,
    font,
    color: rgb(0, 0, 0),
  })
}

function drawLogo({
  page,
  image,
  x,
  top,
  height,
  pageHeight,
}: {
  page: PDFPage
  image: PDFImage
  x: number
  top: number
  height: number
  pageHeight: number
}) {
  const width = height * (image.width / image.height)
  page.drawImage(image, {
    x,
    y: pageHeight - top - height,
    width,
    height,
  })
  return width
}

export function drawSparksAchievementCardHeader(
  page: PDFPage,
  font: PDFFont,
  sparksLogo: PDFImage,
  churchLogo: PDFImage,
) {
  // 템플릿에 박힌 스팍스 로고와 SPARKS 제목을 모두 가린 뒤 다시 배치한다.
  page.drawRectangle({
    x: 30,
    y: SPARKS_PAGE_HEIGHT - 58.8,
    width: 540,
    height: 30.8,
    color: rgb(1, 1, 1),
  })

  const tableLeft = 36.4
  const tableRight = 565.2
  const tableCenter = (tableLeft + tableRight) / 2
  const sparksHeight = 22
  const churchHeight = 24
  const bandCenter = 43.75
  const sparksTop = bandCenter - sparksHeight / 2
  const churchWidth = churchHeight * (churchLogo.width / churchLogo.height)
  const churchX = tableRight - churchWidth

  drawLogo({
    page,
    image: sparksLogo,
    x: tableLeft,
    top: sparksTop,
    height: sparksHeight,
    pageHeight: SPARKS_PAGE_HEIGHT,
  })

  drawLogo({
    page,
    image: churchLogo,
    x: churchX,
    top: bandCenter - churchHeight / 2,
    height: churchHeight,
    pageHeight: SPARKS_PAGE_HEIGHT,
  })

  drawCenteredTitle({
    page,
    font,
    text: '스팍스 성취기록카드',
    centerX: tableCenter,
    centerTop: bandCenter,
    size: 17,
    pageHeight: SPARKS_PAGE_HEIGHT,
  })
}

export function drawTntAchievementCardHeader(
  page: PDFPage,
  font: PDFFont,
  tntLogo: PDFImage,
  churchLogo: PDFImage,
) {
  page.drawRectangle({
    x: 18,
    y: TNT_PAGE_HEIGHT - 42.8,
    width: 560,
    height: 42.8,
    color: rgb(1, 1, 1),
  })

  const tableLeft = 29.5
  const tableRight = 549.2
  const bandCenter = 24.2
  const tntHeight = 30
  const tntTop = bandCenter - tntHeight / 2
  const tntWidth = drawLogo({
    page,
    image: tntLogo,
    x: tableLeft,
    top: tntTop,
    height: tntHeight,
    pageHeight: TNT_PAGE_HEIGHT,
  })

  const churchHeight = 26
  const churchWidth = churchHeight * (churchLogo.width / churchLogo.height)
  const churchX = tableRight - churchWidth
  drawLogo({
    page,
    image: churchLogo,
    x: churchX,
    top: bandCenter - churchHeight / 2,
    height: churchHeight,
    pageHeight: TNT_PAGE_HEIGHT,
  })

  const titleLeft = tableLeft + tntWidth + 10
  const titleRight = churchX - 10
  drawCenteredTitle({
    page,
    font,
    text: '티앤티 성취기록카드',
    centerX: (titleLeft + titleRight) / 2,
    centerTop: bandCenter,
    size: 17,
    pageHeight: TNT_PAGE_HEIGHT,
  })
}
