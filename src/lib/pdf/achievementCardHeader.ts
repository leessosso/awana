import { rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'

export const CHURCH_LOGO_PATH = 'logos/deungchon-church.png'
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
  churchLogo: PDFImage,
) {
  // 템플릿의 영문 SPARKS 제목만 가리고, 기존 스팍스 로고는 그대로 둔다.
  page.drawRectangle({
    x: 238,
    y: SPARKS_PAGE_HEIGHT - 58.8,
    width: 330,
    height: 28.5,
    color: rgb(1, 1, 1),
  })

  const sparksLogoRight = 233.6
  const sparksLogoTop = 33.1
  const sparksLogoHeight = 21.3
  const logoCenter = sparksLogoTop + sparksLogoHeight / 2
  const tableRight = 565.2
  const churchHeight = 24
  const churchWidth = churchHeight * (churchLogo.width / churchLogo.height)
  const churchX = tableRight - churchWidth
  const churchTop = logoCenter - churchHeight / 2

  drawLogo({
    page,
    image: churchLogo,
    x: churchX,
    top: churchTop,
    height: churchHeight,
    pageHeight: SPARKS_PAGE_HEIGHT,
  })

  const titleLeft = sparksLogoRight + 8
  const titleRight = churchX - 10
  drawCenteredTitle({
    page,
    font,
    text: '스팍스 성취기록카드',
    centerX: (titleLeft + titleRight) / 2,
    centerTop: logoCenter,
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
