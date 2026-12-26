import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, Menu as MenuIcon, Moon, Sun, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '../../store/authStore'
import { UserRole } from '../../models/User'
import { canAccessOfficerBoard, isParent } from '../../utils/permissions'
import { isSessionFeaturePath, SESSION_PRESENT_PATH } from '../../pages/session/sessionNavigation'
import { useTheme } from '../../contexts/ThemeContext'
import { ProfileAvatar } from '../photos/ProfileAvatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { Button } from '../ui/Button'
import { appLogoClass } from '../ui/typeScale'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../ui/sheet'
import { pageContainerClass } from './pageContainer'
import { InstallAppDialog } from '../pwa/InstallAppGuide'
import { useInstallAppVisible } from '../../hooks/useInstallPrompt'

type NavItem = { to: string; label: string; end?: boolean }

const primaryNavItems: NavItem[] = [
  { to: '/dashboard', label: '대시보드', end: true },
  { to: '/attendance', label: '출석 체크' },
  { to: '/handbook', label: '핸드북' },
  { to: '/game-time', label: '게임시간' },
  { to: SESSION_PRESENT_PATH, label: '진행 슬라이드' },
]

const moreNavItems: NavItem[] = [
  { to: '/students', label: '학생 관리' },
  { to: '/reports', label: '자료방' },
  { to: '/teachers-board', label: '선생님 게시판' },
]

const parentNavItems: NavItem[] = [{ to: '/dashboard', label: '대시보드', end: true }]

function isNewsPath(pathname: string) {
  return pathname === '/news' || pathname.startsWith('/news/')
}

function matchesPath(pathname: string, item: NavItem, newsUnderDashboard = false) {
  if (item.to === '/handbook') {
    return (
      pathname === '/handbook' ||
      pathname.startsWith('/handbook/') ||
      pathname === '/team-activity-score' ||
      pathname.startsWith('/team-activity-score/')
    )
  }
  if (item.to === '/game-time') {
    return pathname === '/game-time' || pathname.startsWith('/game-time/')
  }
  if (item.to === SESSION_PRESENT_PATH) {
    return isSessionFeaturePath(pathname)
  }
  if (item.to === '/dashboard' && newsUnderDashboard && isNewsPath(pathname)) {
    return true
  }
  if (item.end) return pathname === item.to
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

export function Navigation() {
  const { user, signOut } = useAuthStore()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [isOpen, setIsOpen] = useState(false)

  const handleLogout = async () => {
    await signOut()
    setIsOpen(false)
  }

  const handleNavClick = () => {
    setIsOpen(false)
  }

  const isParentUser = user?.role === UserRole.PARENT
  const [installOpen, setInstallOpen] = useState(false)
  const installVisible = useInstallAppVisible()
  const visibleNavItems = isParentUser ? parentNavItems : primaryNavItems
  const visibleMoreItems = isParentUser
    ? []
    : [
        ...moreNavItems,
        ...(canAccessOfficerBoard(user)
          ? [{ to: '/officers', label: '임원 게시판' }]
          : []),
      ]
  const newsUnderDashboard = !isParentUser
  const itemActive = (item: NavItem) => matchesPath(pathname, item, newsUnderDashboard)
  const moreActive = visibleMoreItems.some((item) => itemActive(item))
  const [moreOverride, setMoreOverride] = useState<{ path: string; open: boolean } | null>(null)
  const moreExpanded = moreOverride?.path === pathname ? moreOverride.open : moreActive

  const accountLabel = isParentUser
    ? user?.displayName
    : `${user?.displayName || ''}님`
  const homePath = '/dashboard'

  const getInitials = (name?: string) => {
    if (!name) return 'U'
    return name.charAt(0).toUpperCase()
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/5 bg-background/90 backdrop-blur">
        <div className={`${pageContainerClass} flex h-16 items-center justify-between`}>
          <NavLink
            to={homePath}
            data-app-logo=""
            className={`${appLogoClass} rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
          >
            AWANA 731
          </NavLink>

          {/* 데스크톱 네비게이션 */}
          <nav className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto px-3 py-1 text-sm font-medium text-muted-foreground md:flex">
            {visibleNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/game-time' ? false : Boolean(item.end)}
                className={() =>
                  cn(
                    'inline-flex min-h-11 shrink-0 items-center rounded-md px-2 text-sm font-medium transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    itemActive(item)
                      ? 'bg-muted text-foreground'
                      : undefined,
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            {visibleMoreItems.length > 0 ? (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-medium transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      moreActive ? 'bg-muted text-foreground' : undefined,
                    )}
                  >
                    더보기
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-44">
                  {visibleMoreItems.map((item) => (
                    <DropdownMenuItem
                      key={item.to}
                      onClick={() => navigate(item.to)}
                      className={
                        itemActive(item) ? 'bg-muted' : undefined
                      }
                    >
                      {item.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </nav>

          {/* 데스크톱 사용자 메뉴 - 아바타 + 이름 */}
          <div className="hidden items-center gap-4 md:flex">
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                  {user && !isParent(user) ? (
                    <ProfileAvatar
                      kind="user"
                      id={user.uid}
                      name={user.displayName}
                      className="h-8 w-8"
                    />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground">
                      {getInitials(user?.displayName)}
                    </span>
                  )}
                  <div className="text-left">
                    <div className="text-sm font-medium text-foreground">
                      {accountLabel}
                    </div>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">
                      {user?.displayName}
                    </p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {user?.loginId || user?.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/settings')}>
                  {isParentUser ? '내 계정' : '설정'}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={toggleTheme}>
                  <div className="flex items-center gap-2 w-full">
                    <span>테마</span>
                    <div className="flex items-center gap-1.5 ml-auto">
                      {theme === 'dark' ? (
                        <>
                          <Moon className="h-4 w-4" />
                          <ArrowRight className="h-3 w-3" />
                          <Sun className="h-4 w-4" />
                        </>
                      ) : (
                        <>
                          <Sun className="h-4 w-4" />
                          <ArrowRight className="h-3 w-3" />
                          <Moon className="h-4 w-4" />
                        </>
                      )}
                    </div>
                  </div>
                </DropdownMenuItem>
                {installVisible ? (
                  <DropdownMenuItem onClick={() => setInstallOpen(true)}>
                    홈 화면에 추가
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-destructive"
                >
                  로그아웃
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* 모바일 햄버거 메뉴 */}
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="메뉴 열기"
              >
                <MenuIcon className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="flex h-dvh w-[280px] flex-col gap-0 overflow-hidden p-0"
            >
              <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                <SheetHeader>
                  <SheetTitle>메뉴</SheetTitle>
                </SheetHeader>

                {/* 사용자 정보 */}
                {user && (
                  <div className="mt-6 mb-4">
                    <div className="flex items-center gap-3 px-2 py-3">
                      {!isParent(user) ? (
                        <ProfileAvatar
                          kind="user"
                          id={user.uid}
                          name={user.displayName}
                        />
                      ) : (
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          {getInitials(user.displayName)}
                        </span>
                      )}
                      <div>
                        <div className="text-sm font-medium">
                          {accountLabel}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 네비게이션 메뉴 */}
                <nav className="mt-4 flex flex-col gap-1">
                  {visibleNavItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/game-time' ? false : Boolean(item.end)}
                      onClick={handleNavClick}
                      className={() =>
                        cn(
                          'flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors',
                          itemActive(item)
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </nav>

                {visibleMoreItems.length > 0 ? (
                  <div className="mt-4">
                    <button
                      type="button"
                      aria-expanded={moreExpanded}
                      aria-controls="mobile-more-nav"
                      onClick={() =>
                        setMoreOverride({ path: pathname, open: !moreExpanded })
                      }
                      className={cn(
                        'flex min-h-11 w-full items-center justify-between rounded-md px-3 text-left text-sm font-medium',
                        moreActive
                          ? 'bg-muted text-foreground'
                          : 'text-muted-foreground',
                      )}
                    >
                      더보기
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 transition-transform',
                          moreExpanded ? 'rotate-180' : undefined,
                        )}
                        aria-hidden
                      />
                    </button>
                    {moreExpanded ? (
                      <nav id="mobile-more-nav" className="mt-1 flex flex-col gap-1">
                        {visibleMoreItems.map((item) => (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={handleNavClick}
                            className={() =>
                              cn(
                                'flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors',
                                itemActive(item)
                                  ? 'bg-primary text-primary-foreground'
                                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                              )
                            }
                          >
                            {item.label}
                          </NavLink>
                        ))}
                      </nav>
                    ) : null}
                  </div>
                ) : null}

                {/* 계정 메뉴 */}
                {user && (
                  <>
                    <div className="mt-6 pt-6 border-t">
                      <nav className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            navigate('/settings')
                            handleNavClick()
                          }}
                          className="rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          {isParentUser ? '내 계정' : '설정'}
                        </button>
                        <button
                          onClick={toggleTheme}
                          className="px-3 py-2 rounded-md text-sm font-medium text-left text-muted-foreground hover:bg-muted hover:text-foreground transition-colors flex items-center gap-2 justify-between w-full"
                        >
                          <span>테마</span>
                          <div className="flex items-center gap-1.5">
                            {theme === 'dark' ? (
                              <>
                                <Moon className="h-4 w-4" />
                                <ArrowRight className="h-3 w-3" />
                                <Sun className="h-4 w-4" />
                              </>
                            ) : (
                              <>
                                <Sun className="h-4 w-4" />
                                <ArrowRight className="h-3 w-3" />
                                <Moon className="h-4 w-4" />
                              </>
                            )}
                          </div>
                        </button>
                        {installVisible ? (
                          <button
                            type="button"
                            onClick={() => {
                              setIsOpen(false)
                              setInstallOpen(true)
                            }}
                            className="rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            홈 화면에 추가
                          </button>
                        ) : null}
                        <button
                          onClick={handleLogout}
                          className="px-3 py-2 rounded-md text-sm font-medium text-left text-destructive hover:bg-muted transition-colors"
                        >
                          로그아웃
                        </button>
                      </nav>
                    </div>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>
      <InstallAppDialog open={installOpen} onOpenChange={setInstallOpen} />
</>
  )
}
