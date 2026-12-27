import {
  detectInstallEnvironment,
  installGuideFor,
  isInAppBrowser,
  type InstallSignals,
} from './pwaInstall'

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message)
}

const ua = {
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; SM-S916N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  samsungInternet:
    'Mozilla/5.0 (Linux; Android 14; SM-S916N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
  androidKakao:
    'Mozilla/5.0 (Linux; Android 14; SM-S916N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36;KAKAOTALK 10.9.0',
  androidNaver:
    'Mozilla/5.0 (Linux; Android 14; SM-S916N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 NAVER(inapp; search; 2000; 12.10.0)',
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  iphoneKakao:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.0',
  ipadDesktop:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  desktopChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  desktopMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
}

function signals(userAgent: string, extra: Partial<InstallSignals> = {}): InstallSignals {
  return { userAgent, standaloneDisplayMode: false, ...extra }
}

assert(detectInstallEnvironment(signals(ua.androidChrome)) === 'android-browser', '안드로이드 Chrome은 안드로이드 브라우저')
assert(detectInstallEnvironment(signals(ua.samsungInternet)) === 'android-browser', '삼성 인터넷도 안드로이드 브라우저')
assert(detectInstallEnvironment(signals(ua.androidKakao)) === 'android-in-app', '안드로이드 카카오톡은 인앱 브라우저')
assert(detectInstallEnvironment(signals(ua.androidNaver)) === 'android-in-app', '안드로이드 네이버 앱은 인앱 브라우저')
assert(detectInstallEnvironment(signals(ua.iphoneSafari)) === 'ios-safari', '아이폰 Safari')
assert(detectInstallEnvironment(signals(ua.iphoneChrome)) === 'ios-safari', '아이폰 Chrome도 iOS 안내를 따른다')
assert(detectInstallEnvironment(signals(ua.iphoneKakao)) === 'ios-in-app', '아이폰 카카오톡은 iOS 인앱 브라우저')
assert(
  detectInstallEnvironment(signals(ua.ipadDesktop, { maxTouchPoints: 5 })) === 'ios-safari',
  '데스크톱처럼 보이는 아이패드도 iOS로 본다',
)
assert(
  detectInstallEnvironment(signals(ua.ipadDesktop, { maxTouchPoints: 0 })) === 'desktop',
  '터치가 없는 Mac은 데스크톱',
)
assert(detectInstallEnvironment(signals(ua.desktopChrome)) === 'desktop', '윈도우 Chrome은 데스크톱')
assert(detectInstallEnvironment(signals(ua.desktopMac)) === 'desktop', 'Mac Chrome은 데스크톱')

assert(
  detectInstallEnvironment(signals(ua.androidChrome, { standaloneDisplayMode: true })) === 'standalone',
  '홈 화면 앱(display-mode standalone)으로 열면 standalone',
)
assert(
  detectInstallEnvironment(signals(ua.iphoneSafari, { navigatorStandalone: true })) === 'standalone',
  'iOS 홈 화면 앱(navigator.standalone)으로 열면 standalone',
)
assert(
  detectInstallEnvironment(signals(ua.androidKakao, { standaloneDisplayMode: true })) === 'standalone',
  'standalone이면 인앱 여부보다 먼저 판단한다',
)

assert(isInAppBrowser(ua.iphoneKakao), '카카오톡 UA를 인앱으로 본다')
assert(!isInAppBrowser(ua.iphoneSafari), 'Safari UA는 인앱이 아니다')

assert(installGuideFor('standalone', false) === 'installed', 'standalone이면 안내를 숨긴다')
assert(installGuideFor('android-browser', true) === 'android-prompt', '설치 창을 쓸 수 있으면 바로 추가 버튼')
assert(installGuideFor('android-browser', false) === 'android-manual', '설치 창이 없으면 메뉴 안내')
assert(installGuideFor('android-in-app', true) === 'android-in-app', '안드로이드 인앱은 다른 브라우저로 열기 안내')
assert(installGuideFor('ios-safari', false) === 'ios-safari', 'iOS Safari는 공유 버튼 안내')
assert(installGuideFor('ios-in-app', false) === 'ios-in-app', 'iOS 인앱은 Safari로 열기 안내')
assert(installGuideFor('desktop', false) === 'desktop', '데스크톱은 휴대폰 안내')

console.log('pwa install detection tests passed')
