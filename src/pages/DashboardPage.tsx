import { useAuthStore } from '../store/authStore'
import { UserRole } from '../models/User'
import ParentDashboard from './parents/ParentDashboard'
import TeacherDashboard from './dashboard/TeacherDashboard'

export default function DashboardPage() {
  const { user } = useAuthStore()

  return user?.role === UserRole.PARENT ? <ParentDashboard /> : <TeacherDashboard />
}
