import { audienceHrefFrom, otherScreen, type PlacementScreen } from './sessionNavigation'

type ScreenDetailsLike = {
  currentScreen: Omit<PlacementScreen, 'current'>
  screens: Array<Omit<PlacementScreen, 'current'>>
}

function markScreens(details: ScreenDetailsLike): PlacementScreen[] {
  const sameObject = details.screens.some((screen) => screen === details.currentScreen)
  return details.screens.map((screen) => ({
    availLeft: screen.availLeft,
    availTop: screen.availTop,
    availWidth: screen.availWidth,
    availHeight: screen.availHeight,
    current: sameObject
      ? screen === details.currentScreen
      : screen.availLeft === details.currentScreen.availLeft &&
        screen.availTop === details.currentScreen.availTop,
  }))
}

async function moveToOtherScreen(popup: Window) {
  const getter = (
    window as Window & { getScreenDetails?: () => Promise<ScreenDetailsLike> }
  ).getScreenDetails
  if (typeof getter !== 'function') return
  try {
    const details = await getter()
    const target = otherScreen(markScreens(details))
    if (!target || popup.closed) return
    popup.moveTo(target.availLeft, target.availTop)
    popup.resizeTo(target.availWidth, target.availHeight)
  } catch {
    // 권한을 거절했거나 브라우저가 지원하지 않으면 열린 창을 그대로 둔다.
  }
}

/** 클릭 안에서 바로 연다. 화면 정보를 기다린 뒤에 열면 팝업이 막힌다. */
export function openAudienceWindow(): Window | null {
  const href = audienceHrefFrom(window.location.origin, import.meta.env.BASE_URL || '/')
  const popup = window.open(href, 'awana-session-audience', 'popup=yes,width=1280,height=800')
  if (!popup) return null
  void moveToOtherScreen(popup)
  return popup
}
