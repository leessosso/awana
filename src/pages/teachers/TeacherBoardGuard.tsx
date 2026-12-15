import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { canAccessTeacherBoard } from '../../utils/permissions'

export default function TeacherBoardGuard() {
  const user = useAuthStore((state) => state.user)
  const isLoading = useAuthStore((state) => state.isLoading)

  if (isLoading || !user) return null
  if (!canAccessTeacherBoard(user)) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}
