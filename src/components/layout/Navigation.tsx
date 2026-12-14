import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { Menu as MenuIcon, Moon, Sun, ArrowRight } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { UserRole } from '../../models/User'
import { canAccessOfficerBoard } from '../../utils/permissions'
import { useTheme } from '../../contexts/ThemeContext'
import { Avatar, AvatarFallback } from '../ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { Button } from '../ui/Button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../ui/sheet'

type NavItem = { to: string; label: string; end?: boolean }

const navItems: NavItem[] = [
  { to: '/dashboard', label: '대시보드' },
  { to: '/attendance', label: '출석 관리' },
  { to: '/handbook', label: '핸드북' },
  { to: '/game-time', label: '게임시간', end: true },
  { to: '/team-activity-score', label: '팀활동 점수' },
  { to: '/game-time/reveal', label: '점수 공개' },
  { to: '/session', label: '모임 진행', end: true },
  { to: '/session/edit', label: '모임 순서' },
  { to: '/students', label: '학생 관리' },
  { to: '/reports', label: '보고서' },
]

const parentNavItems: NavItem[] = [{ to: '/dashboard', label: '대시보드' }]

const staffNavItems: NavItem[] = [
  ...navItems,
  { to: '/parent-links', label: '학부모 승인' },
  { to: '/news', label: '소식·공지' },
]

export function Navigation() {
  const { user, signOut } = useAuthStore()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)

  const handleLogout = async () => {
    await signOut()
    setIsOpen(false)
  }

  const handleNavClick = () => {
    setIsOpen(false)
  }

  const isParentUser = user?.role === UserRole.PARENT
  const visibleNavItems = isParentUser
    ? parentNavItems
    : canAccessOfficerBoard(user)
      ? [...staffNavItems, { to: '/officers', label: '임원 게시판' }]
      : staffNavItems
  const accountLabel = isParentUser
    ? user?.displayName
    : `${user?.displayName || ''}님`
  const homePath = isParentUser ? '/dashboard' : '/handbook'

  const getInitials = (name?: string) => {
    if (!name) return 'U'
    return name.charAt(0).toUpperCase()
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/5 bg-background/90 backdrop-blur">
        <div className="container mx-auto w-full px-4 sm:px-6 lg:px-8 max-w-[1280px] flex h-16 items-center justify-between">
          <NavLink
            to={homePath}
            className="text-lg font-semibold text-foreground"
          >
            AWANA LMS
          </NavLink>

          {/* 데스크톱 네비게이션 */}
          <nav className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto px-3 text-sm font-medium text-muted-foreground md:flex">
            {visibleNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={Boolean(item.end)}
                className={({ isActive }) =>
                  [
                    'shrink-0 transition-colors hover:text-foreground py-2 px-2 rounded-md',
                    isActive ? 'text-foreground bg-muted' : undefined,
                  ]
                    .filter(Boolean)
                    .join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* 데스크톱 사용자 메뉴 - 아바타 + 이름 */}
          <div className="hidden items-center gap-4 md:flex">
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                      {getInitials(user?.displayName)}
                    </AvatarFallback>
                  </Avatar>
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
                {isParentUser ? (
                  <DropdownMenuItem onClick={() => navigate('/settings')}>
                    내 계정
                  </DropdownMenuItem>
                ) : (
                  <>
                    <DropdownMenuItem onClick={() => navigate('/settings')}>
                      프로필
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/settings')}>
                      설정
                    </DropdownMenuItem>
                  </>
                )}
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
                      <Avatar className="h-10 w-10">
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          {getInitials(user.displayName)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="text-sm font-medium">
                          {accountLabel}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 네비게이션 메뉴 */}
                <nav className="flex flex-col gap-1 mt-4">
                  {visibleNavItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={Boolean(item.end)}
                      onClick={handleNavClick}
                      className={({ isActive }) =>
                        [
                          'px-3 py-2 rounded-md text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        ]
                          .filter(Boolean)
                          .join(' ')
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </nav>

                {/* 계정 메뉴 */}
                {user && (
                  <>
                    <div className="mt-6 pt-6 border-t">
                      <nav className="flex flex-col gap-1">
                        <button
                          onClick={() => {
                            navigate('/settings')
                            handleNavClick()
                          }}
                          className="px-3 py-2 rounded-md text-sm font-medium text-left text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                        >
                          {isParentUser ? '내 계정' : '프로필'}
                        </button>
                        {isParentUser ? null : (
                          <button
                            onClick={() => {
                              navigate('/settings')
                              handleNavClick()
                            }}
                            className="px-3 py-2 rounded-md text-sm font-medium text-left text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                          >
                            설정
                          </button>
                        )}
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
    </>
  )
}
