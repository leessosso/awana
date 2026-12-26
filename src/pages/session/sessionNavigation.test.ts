import type { SessionSlide } from './sessionPlan'
import {
  TEXT_SAVE_DELAY_MS,
  audienceHrefFrom,
  cursorAfterRemove,
  isSessionFeaturePath,
  SESSION_PRESENT_PATH,
  buildSessionCursorPayload,
  edgeCursor,
  edgeSlide,
  insertSlide,
  moveSlide,
  nextClientRevision,
  otherScreen,
  readCursorMessage,
  readReloadMessage,
  readPlanMessage,
  removeSlide,
  resolvePresentation,
  shouldApplyRemoteRevision,
  slideKeyAction,
  stepCursor,
  stepSlide,
  type PlacementScreen,
} from './sessionNavigation'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function title(id: string): SessionSlide {
  return { id, label: id, kind: 'title', title: id }
}

function lesson(id: string): SessionSlide {
  return { id, label: id, kind: 'lesson', title: id, lines: ['한 줄'] }
}

const deck: SessionSlide = {
  id: 'deck',
  label: '말씀',
  kind: 'sermon',
  title: '말씀',
  slidesUrl: 'https://docs.google.com/presentation/d/abcdefghijklmnopqrstuvwxyz/edit',
}

const order = [title('a'), lesson('lesson'), title('b'), title('c')]

assert(slideKeyAction('ArrowRight') === 'next', '오른쪽 화살표는 다음')
assert(slideKeyAction('ArrowDown') === 'next', '아래 화살표는 다음')
assert(slideKeyAction('PageDown') === 'next', 'PageDown은 다음')
assert(slideKeyAction(' ') === 'next', '스페이스는 다음')
assert(slideKeyAction('ArrowLeft') === 'prev', '왼쪽 화살표는 이전')
assert(slideKeyAction('ArrowUp') === 'prev', '위 화살표는 이전')
assert(slideKeyAction('PageUp') === 'prev', 'PageUp은 이전')
assert(slideKeyAction('Home') === 'start', 'Home은 처음')
assert(slideKeyAction('End') === 'end', 'End는 끝')
assert(slideKeyAction('f') === null, '다른 키는 넘기지 않는다')

assert(resolvePresentation(order, null).slide?.id === 'a', '위치가 없으면 첫 순서')
assert(resolvePresentation(order, 'b').index === 2, '보이는 순서 기준으로 번호를 센다')
assert(resolvePresentation(order, 'b').next?.id === 'c', '다음 순서를 같이 고른다')
assert(resolvePresentation(order, 'missing').slide?.id === 'a', '없는 아이디는 처음으로 보여 준다')

const hiddenLesson = [title('a'), deck, lesson('lesson'), title('b')]
assert(resolvePresentation(hiddenLesson, 'lesson').slide?.id === 'a', '숨은 말씀 문장은 진행 위치가 아니다')
assert(stepSlide(hiddenLesson, 'deck', 1) === 'b', '숨은 문장은 건너뛰고 다음으로 간다')
assert(stepSlide(order, 'c', 1) === 'c', '마지막에서는 더 나가지 않는다')
assert(stepSlide(order, 'a', -1) === 'a', '처음에서는 더 물러나지 않는다')
assert(stepSlide(order, null, 1) === 'lesson', '처음에서 다음을 누르면 두 번째로 간다')
assert(edgeSlide(order, 'start') === 'a', '처음 순서')
assert(edgeSlide(order, 'end') === 'c', '마지막 순서')
assert(edgeSlide([], 'start') === null, '순서가 없으면 이동할 곳이 없다')

const movedUp = moveSlide(order, 'b', -1)
assert(movedUp.map((slide) => slide.id).join() === 'a,b,lesson,c', '한 칸 위로 올린다')
assert(moveSlide(order, 'a', -1) === order, '맨 위에서는 순서를 그대로 둔다')
const movedDown = moveSlide(order, 'a', 1)
assert(movedDown.map((slide) => slide.id).join() === 'lesson,a,b,c', '한 칸 아래로 내린다')

const inserted = insertSlide(order, 'a', title('new'))
assert(inserted.map((slide) => slide.id).join() === 'a,new,lesson,b,c', '고른 순서 바로 뒤에 넣는다')
assert(insertSlide(order, null, title('new')).at(-1)?.id === 'new', '기준이 없으면 맨 뒤에 넣는다')
assert(removeSlide(order, 'b').map((slide) => slide.id).join() === 'a,lesson,c', '고른 순서를 뺀다')

assert(cursorAfterRemove(order, 'b', 'b') === 'c', '보고 있던 순서를 빼면 다음으로 간다')
assert(cursorAfterRemove(order, 'c', 'c') === 'b', '마지막을 빼면 이전으로 간다')
assert(cursorAfterRemove(order, 'b', 'a') === 'a', '다른 순서를 빼도 보고 있던 위치는 유지한다')
assert(
  cursorAfterRemove(hiddenLesson, 'a', 'a') === 'deck',
  '숨은 문장이 있어도 다음 진행 순서로 넘어간다',
)

assert(shouldApplyRemoteRevision(0, null) === true, '처음에는 번호 없는 문서도 받는다')
assert(shouldApplyRemoteRevision(2, null) === false, '이미 받은 뒤에는 번호 없는 예전 문서를 무시한다')
assert(shouldApplyRemoteRevision(2, 1) === false, '더 작은 번호는 무시한다')
assert(shouldApplyRemoteRevision(2, 2) === true, '같은 번호는 받는다')
assert(shouldApplyRemoteRevision(2, 3) === true, '더 큰 번호는 받는다')
assert(nextClientRevision(0, 50) === 50, '처음 번호는 지금 시각이다')
assert(nextClientRevision(50, 40) === 51, '이미 본 번호보다 커야 한다')
assert(nextClientRevision(50, 50) === 51, '같은 시각이면 한 칸 올린다')

assert(readPlanMessage({ type: 'plan', slides: [], clientRevision: 1 })?.clientRevision === 1, '순서 알림을 읽는다')
assert(readPlanMessage({ type: 'cursor', slideId: 'a', clientRevision: 1 }) === null, '커서 알림은 순서가 아니다')
assert(readPlanMessage({ type: 'plan', slides: {}, clientRevision: 1 }) === null, '순서가 배열이 아니면 버린다')
assert(readCursorMessage({ type: 'cursor', slideId: 'a', clientRevision: 4 })?.slideId === 'a', '커서 알림을 읽는다')
assert(readCursorMessage({ type: 'cursor', slideId: '', clientRevision: 4 }) === null, '빈 위치는 버린다')

const screens: PlacementScreen[] = [
  { availLeft: 0, availTop: 0, availWidth: 1440, availHeight: 900, current: true },
  { availLeft: -1920, availTop: 0, availWidth: 1920, availHeight: 1080, current: false },
]
assert(otherScreen(screens)?.availLeft === -1920, '지금 화면이 아닌 쪽을 고른다')
assert(otherScreen(screens.slice(0, 1)) === null, '화면이 하나면 옮길 곳이 없다')

assert(
  audienceHrefFrom('https://club.example', '/awana/') === 'https://club.example/awana/session/show',
  '배포 경로 뒤에 관객 화면 주소를 붙인다',
)
assert(
  audienceHrefFrom('http://localhost:5173', '/') === 'http://localhost:5173/session/show',
  '루트 경로에서도 관객 화면 주소가 된다',
)
assert(TEXT_SAVE_DELAY_MS >= 300 && TEXT_SAVE_DELAY_MS <= 500, '글자 저장은 300에서 500밀리초 사이다')

assert(SESSION_PRESENT_PATH === '/session/present', '진행 슬라이드 메뉴는 진행대를 연다')
assert(isSessionFeaturePath('/session'), '한 화면 진행도 진행 슬라이드다')
assert(isSessionFeaturePath('/session/present'), '진행대도 진행 슬라이드다')
assert(isSessionFeaturePath('/session/show'), '관객 화면도 진행 슬라이드다')
assert(isSessionFeaturePath('/session/edit'), '예전 편집 주소도 진행 슬라이드다')
assert(isSessionFeaturePath('/sessions') === false, '다른 주소는 진행 슬라이드가 아니다')

// 7쪽짜리 말씀 슬라이드 장별 넘김 (다음/이전)
{
  const withSermon: SessionSlide[] = [
    title('praise'),
    deck,
    lesson('hidden-lesson'),
    title('talents'),
  ]
  const pageCounts = { deck: 7 }

  // 1 -> 2 -> ... -> 7 -> 달란트 시상(1쪽)
  let current = { slideId: 'deck', page: 1 }
  for (let expectedPage = 2; expectedPage <= 7; expectedPage++) {
    const view = resolvePresentation(withSermon, current.slideId, current.page, pageCounts)
    assert(view.slideTotalPages === 7, '말씀 슬라이드 전체 쪽수는 7이다')
    assert(view.next?.id === 'deck' && view.nextPage === expectedPage, '마지막 장 전에는 다음 장을 미리 본다')
    const moved = stepCursor(withSermon, current.slideId, current.page, 1, pageCounts)
    assert(moved && moved.slideId === 'deck' && moved.page === expectedPage, `다음으로 ${expectedPage}쪽에 간다`)
    current = moved
  }

  // 7쪽에서는 다음 순서가 달란트 시상이다
  const lastPageView = resolvePresentation(withSermon, current.slideId, current.page, pageCounts)
  assert(lastPageView.next?.id === 'talents' && lastPageView.nextPage === 1, '마지막 장에서는 다음 어와나 순서를 미리 본다')

  const toTalents = stepCursor(withSermon, current.slideId, current.page, 1, pageCounts)
  assert(toTalents && toTalents.slideId === 'talents' && toTalents.page === 1, '7쪽 다음은 달란트 시상 1쪽이다')

  // 달란트 시상에서 이전 -> 말씀 7쪽 -> 6 -> ... -> 1 -> 찬양(1쪽)
  let back = stepCursor(withSermon, 'talents', 1, -1, pageCounts)
  assert(back && back.slideId === 'deck' && back.page === 7, '달란트 시상에서 이전은 말씀 마지막 장(7쪽)이다')
  for (let expectedPage = 6; expectedPage >= 1; expectedPage--) {
    back = stepCursor(withSermon, back.slideId, back.page, -1, pageCounts)
    assert(back && back.slideId === 'deck' && back.page === expectedPage, `이전으로 ${expectedPage}쪽에 간다`)
  }
  const toPraise = stepCursor(withSermon, back.slideId, back.page, -1, pageCounts)
  assert(toPraise && toPraise.slideId === 'praise' && toPraise.page === 1, '말씀 1쪽 이전은 앞 순서 1쪽이다')

  // PDF 미로드(pageCounts 없음) 시 1쪽 기준으로 바로 다음/이전 어와나 순서로 이동
  const unloadedNext = stepCursor(withSermon, 'deck', 1, 1)
  assert(unloadedNext?.slideId === 'talents' && unloadedNext.page === 1, 'PDF 미로드 시 다음은 바로 다음 순서다')
  const unloadedPrev = stepCursor(withSermon, 'talents', 1, -1)
  assert(unloadedPrev?.slideId === 'deck' && unloadedPrev.page === 1, 'PDF 미로드 시 이전은 1쪽으로 들어간다')

  // 마지막 순서가 다중 페이지 말씀 슬라이드일 때 끝 이동과 canGoNext
  const deckAtEnd = [title('praise'), deck]
  assert(resolvePresentation(deckAtEnd, 'deck', 1, pageCounts).canGoNext === true, '마지막 순서라도 다음 장이 남아 있으면 진행할 수 있다')
  assert(resolvePresentation(deckAtEnd, 'deck', 7, pageCounts).canGoNext === false, '마지막 순서의 마지막 장에서는 더 나가지 않는다')
  const endPos = edgeCursor(deckAtEnd, 'end', pageCounts)
  assert(endPos?.slideId === 'deck' && endPos.page === 7, '끝으로 이동하면 마지막 장으로 간다')
}

// 커서 메시지·Firestore payload 하위 호환 및 undefined 없음 검증
{
  const legacy = readCursorMessage({ type: 'cursor', slideId: 'deck', clientRevision: 4 })
  assert(legacy?.slideId === 'deck' && legacy.page === 1, 'page 없는 예전 커서 알림은 1쪽으로 읽는다')

  const paged = readCursorMessage({ type: 'cursor', slideId: 'deck', page: 5, clientRevision: 6 })
  assert(paged?.slideId === 'deck' && paged.page === 5, 'page가 있는 커서 알림을 읽는다')

  const badPage = readCursorMessage({ type: 'cursor', slideId: 'deck', page: 0, clientRevision: 7 })
  assert(badPage?.page === 1, '0 이하 page는 1로 보정한다')

  assert(readReloadMessage({ type: 'slides-reload', reloadToken: 12345 })?.reloadToken === 12345, '새로 불러오기 알림을 읽는다')
  assert(readReloadMessage({ type: 'slides-reload', reloadToken: 0 }) === null, '0 이하 토큰은 버린다')

  const payload = buildSessionCursorPayload('deck', 3, 100)
  assert(payload.slideId === 'deck' && payload.page === 3 && payload.clientRevision === 100, '커서 payload 필드가 맞다')
  assert(
    Object.values(payload).every((value) => value !== undefined),
    'Firestore 커서 payload에 undefined가 없다',
  )
  const fallbackPayload = buildSessionCursorPayload('deck', Number.NaN, 101)
  assert(fallbackPayload.page === 1, '유효하지 않은 쪽수는 1로 저장한다')
  assert(
    Object.values(fallbackPayload).every((value) => value !== undefined),
    '보정된 커서 payload에도 undefined가 없다',
  )
}

console.log('session navigation tests passed')
