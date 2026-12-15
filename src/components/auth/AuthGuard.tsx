import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { UserRole } from '../../models/User'
import { isParent } from '../../utils/permissions'

interface AuthGuardProps {
  children: React.ReactNode
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const { isAuthenticated, isLoading, initializeAuth, user } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    // 인증 상태 초기화
    initializeAuth()
  }, [initializeAuth])

  useEffect(() => {
    if (isLoading || !isAuthenticated || !user) return

    if (isParent(user)) {
      const newsRead =
        location.pathname === '/news' ||
        (location.pathname.startsWith('/news/') &&
          location.pathname !== '/news/new' &&
          !location.pathname.endsWith('/edit'))
      const allowed =
        location.pathname === '/dashboard' ||
        location.pathname === '/settings' ||
        newsRead
      if (!allowed) {
        navigate(location.pathname.startsWith('/news') ? '/news' : '/dashboard', {
          replace: true,
        })
      }
      return
    }

    if (location.pathname === '/') {
      const redirectPath =
        user.role === UserRole.ADMIN ? '/game-time' : '/team-activity-score'
      navigate(redirectPath, { replace: true })
    }
  }, [isAuthenticated, isLoading, user, location.pathname, navigate])

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      // 현재 경로를 저장하고 로그인 페이지로 리다이렉트
      const returnUrl =
        location.pathname !== '/'
          ? `?returnUrl=${encodeURIComponent(location.pathname)}`
          : ''
      navigate(`/login${returnUrl}`)
    }
  }, [isAuthenticated, isLoading, navigate, location.pathname])

  // 로딩 중일 때는 로딩 표시
  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  // 인증되지 않은 경우 null 반환 (useEffect에서 리다이렉트 처리)
  if (!isAuthenticated) {
    return null
  }

  return <>{children}</>
}
