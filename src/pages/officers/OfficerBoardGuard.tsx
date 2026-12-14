import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { canAccessOfficerBoard } from '../../utils/permissions'

export default function OfficerBoardGuard() {
  const user = useAuthStore((state) => state.user)
  const isLoading = useAuthStore((state) => state.isLoading)

  if (isLoading || !user) return null
  if (!canAccessOfficerBoard(user)) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}
