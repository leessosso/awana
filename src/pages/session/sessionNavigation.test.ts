import type { SessionSlide } from './sessionPlan'
import {
  TEXT_SAVE_DELAY_MS,
  audienceHrefFrom,
  cursorAfterRemove,
  isSessionFeaturePath,
  SESSION_PRESENT_PATH,
  edgeSlide,
  insertSlide,
  moveSlide,
  nextClientRevision,
  otherScreen,
  readCursorMessage,
  readPlanMessage,
  removeSlide,
  resolvePresentation,
  shouldApplyRemoteRevision,
  slideKeyAction,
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

console.log('session navigation tests passed')
