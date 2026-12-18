import { Outlet, useLocation } from 'react-router-dom'

import './styles/global.css'

import { Navigation } from './components/layout/Navigation'
import { pageContainerClass } from './components/layout/pageContainer'
import { ThemeProvider } from './contexts/ThemeContext'
import AuthGuard from './components/auth/AuthGuard'
import { useAuthStore } from './store/authStore'
import { isAccountActive } from './utils/permissions'

// 인증이 필요하지 않은 경로들
const PUBLIC_ROUTES = ['/login']

function App() {
  const location = useLocation()
  const { isAuthenticated, user } = useAuthStore()

  const isPublicRoute = PUBLIC_ROUTES.includes(location.pathname)
  const isPresenter = location.pathname === '/session' || location.pathname === '/session/show'
  const inactive = isAuthenticated && !!user && !isAccountActive(user)

  return (
    <ThemeProvider>
      <div className={isPresenter ? 'h-dvh' : 'flex min-h-screen flex-col'}>
        {isAuthenticated && !isPublicRoute && !isPresenter && !inactive ? (
          <Navigation />
        ) : null}
        <main
          className={
            isPresenter
              ? 'h-full'
              : `${pageContainerClass} flex-1 pb-4`
          }
        >
          {isPublicRoute ? (
            <Outlet />
          ) : (
            <AuthGuard>
              <Outlet />
            </AuthGuard>
          )}
        </main>
      </div>
    </ThemeProvider>
  )
}

export default App
