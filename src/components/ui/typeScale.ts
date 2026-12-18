/**
 * 앱 글자·컨트롤 스케일. html 글자는 16px로 고정한다.
 * 모바일에서 루트를 줄이면 rem 크기와 헤더가 화면마다 달라 보인다.
 *
 * page title  text-2xl  24px  bold
 * section     text-xl   20px  semibold
 * group/logo  text-lg   18px  semibold
 * body        text-base 16px
 * control     text-sm   14px  height 44px (h-11) — 탭, 버튼, 입력, 라벨, 표
 * caption     text-xs   12px  보조 메타
 */

export const appLogoClass = 'text-lg font-semibold text-foreground'

export const pageTitleClass =
  'text-2xl font-bold tracking-tight text-foreground'

export const sectionHeadingClass = 'text-xl font-semibold text-foreground'

export const groupHeadingClass = 'text-lg font-semibold text-foreground'

export const labelClass = 'text-sm font-medium'

export const tableTextClass = 'text-sm'

export const captionClass = 'text-xs text-muted-foreground'

export const controlClass =
  'inline-flex h-11 items-center rounded-md px-3 text-sm font-medium'

export const choiceRowClass =
  'flex h-11 items-center gap-3 rounded-md border bg-muted/50 px-3'
