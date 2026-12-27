/**
 * 휴대폰에서 홈 화면에 추가해 앱처럼 쓰도록 안내하기 위한 기기·브라우저 판별.
 * 화면 코드와 분리해 두어 테스트에서 여러 브라우저 환경을 바로 확인할 수 있게 한다.
 */

export type InstallEnvironment =
  | 'standalone'
  | 'ios-safari'
  | 'ios-in-app'
  | 'android-in-app'
  | 'android-browser'
  | 'desktop'

export type InstallSignals = {
  userAgent: string
  /** display-mode: standalone 등으로 홈 화면 앱에서 실행 중인지 */
  standaloneDisplayMode: boolean
  /** iOS Safari 홈 화면 앱에서만 true가 되는 navigator.standalone */
  navigatorStandalone?: boolean
  maxTouchPoints?: number
  /** 안드로이드 Chrome이 설치 창을 띄울 수 있게 beforeinstallprompt를 보내 왔는지 */
  canPromptInstall?: boolean
}

export type InstallGuide =
  | 'installed'
  | 'android-prompt'
  | 'android-manual'
  | 'android-in-app'
  | 'ios-safari'
  | 'ios-in-app'
  | 'desktop'

const IN_APP_PATTERN =
  /KAKAOTALK|KAKAOSTORY|NAVER\(inapp|NAVER |DaumApps|Instagram|FBAN|FBAV|FB_IAB|FB4A|Line\/|BAND|everytimeApp|Snapchat|Twitter/i

export function isInAppBrowser(userAgent: string): boolean {
  return IN_APP_PATTERN.test(userAgent)
}

export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true
  // iPadOS 13 이후 Safari는 데스크톱 Mac처럼 보이므로 터치 지원 여부로 구분한다.
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1
}

export function detectInstallEnvironment(signals: InstallSignals): InstallEnvironment {
  if (signals.standaloneDisplayMode || signals.navigatorStandalone === true) return 'standalone'
  const ua = signals.userAgent || ''
  const inApp = isInAppBrowser(ua)
  if (isIosDevice(ua, signals.maxTouchPoints ?? 0)) return inApp ? 'ios-in-app' : 'ios-safari'
  if (/Android/i.test(ua)) return inApp ? 'android-in-app' : 'android-browser'
  return 'desktop'
}

/** 판별한 환경과 설치 창 지원 여부로 보여 줄 안내를 고른다. */
export function installGuideFor(environment: InstallEnvironment, canPromptInstall: boolean): InstallGuide {
  switch (environment) {
    case 'standalone':
      return 'installed'
    case 'android-browser':
      return canPromptInstall ? 'android-prompt' : 'android-manual'
    case 'android-in-app':
      return 'android-in-app'
    case 'ios-safari':
      return 'ios-safari'
    case 'ios-in-app':
      return 'ios-in-app'
    case 'desktop':
      return 'desktop'
  }
}

export function readInstallSignals(canPromptInstall = false): InstallSignals {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { userAgent: '', standaloneDisplayMode: false, canPromptInstall }
  }
  const standaloneDisplayMode =
    typeof window.matchMedia === 'function' &&
    ['standalone', 'fullscreen', 'minimal-ui'].some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches)
  return {
    userAgent: navigator.userAgent || '',
    standaloneDisplayMode,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone === true,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    canPromptInstall,
  }
}
