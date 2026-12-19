import { createBrowserRouter, Navigate } from 'react-router-dom'

import App from '../App'
import { PortfolioPage } from '../templates/portfolio/PortfolioPage'
import { ProductPage } from '../templates/product/ProductPage'
import { ServicePage } from '../templates/service/ServicePage'
import AnalyticsPage from '../templates/analytics/AnalyticsPage'
import LoginPage from '../pages/auth/LoginPage'
import ParentSignupPage from '../pages/auth/ParentSignupPage'
import DashboardPage from '../pages/DashboardPage'
import StudentsPage from '../pages/students/StudentsPage'
import StudentDetailPage from '../pages/students/StudentDetailPage'
import AttendancePage from '../pages/attendance/AttendancePage'
import TeacherAttendancePage from '../pages/attendance/TeacherAttendancePage'
import { AttendanceSectionLayout } from '../pages/attendance/AttendanceSectionLayout'
import HandbookPage from '../pages/handbook/HandbookPage'
import { HandbookSectionLayout } from '../pages/handbook/HandbookSectionLayout'
import StudentHandbookDetailPage from '../pages/handbook/StudentHandbookDetailPage'
import ReportsPage from '../pages/reports/ReportsPage'
import StudentProgressReportPage from '../pages/reports/StudentProgressReportPage'
import ChurchStatisticsPage from '../pages/reports/ChurchStatisticsPage'
import StudentStatisticsPage from '../pages/reports/StudentStatisticsPage'
import TeacherStatisticsPage from '../pages/reports/TeacherStatisticsPage'
import { StatisticsSectionLayout } from '../pages/reports/StatisticsSectionLayout'
import GameTimePage from '../pages/game-time/GameTimePage'
import { GameTimeSectionLayout } from '../pages/game-time/GameTimeSectionLayout'
import GameTimeRevealPage from '../pages/game-time/GameTimeRevealPage'
import TeamActivityScorePage from '../pages/team-activity/TeamActivityScorePage'
import SettingsPage from '../pages/SettingsPage'
import NewsListPage from '../pages/news/NewsListPage'
import NewsDetailPage from '../pages/news/NewsDetailPage'
import NewsFormPage from '../pages/news/NewsFormPage'
import TeacherBoardGuard from '../pages/teachers/TeacherBoardGuard'
import TeacherBoardPage from '../pages/teachers/TeacherBoardPage'
import TeacherPostPage from '../pages/teachers/TeacherPostPage'
import TeacherPostFormPage from '../pages/teachers/TeacherPostFormPage'
import OfficerBoardGuard from '../pages/officers/OfficerBoardGuard'
import OfficerBoardPage from '../pages/officers/OfficerBoardPage'
import OfficerPostPage from '../pages/officers/OfficerPostPage'
import OfficerPostFormPage from '../pages/officers/OfficerPostFormPage'
import SessionStagePage from '../pages/session/SessionStagePage'
import SessionPresentPage from '../pages/session/SessionPresentPage'
import SessionAudiencePage from '../pages/session/SessionAudiencePage'
import NotFoundPage from '../pages/NotFoundPage'
import ErrorPage from '../pages/ErrorPage'

import {
  studentsLoader,
  dashboardLoader,
  attendanceLoader,
  gameTimeLoader,
  teamActivityScoreLoader,
  studentProgressReportLoader,
  churchStatisticsLoader,
  studentHandbookDetailLoader,
  handbookLoader,
  gameTimeRevealLoader
} from '../loaders'

const basePath = import.meta.env.VITE_BASE_PATH || (import.meta.env.DEV ? '/' : '/awana/')

export const router = createBrowserRouter(
  [
    {
      path: '/login',
      element: <LoginPage />,
    },
    {
      path: '/parent-signup',
      element: <ParentSignupPage />,
    },
    {
      path: '/',
      element: <App />,
      errorElement: <ErrorPage />,
      children: [
        {
          index: true,
          element: <Navigate to="/dashboard" replace />,
        },
        {
          path: 'dashboard',
          element: <DashboardPage />,
          loader: dashboardLoader,
        },
        {
          path: 'service',
          element: <ServicePage />,
        },
        {
          path: 'product',
          element: <ProductPage />,
        },
        {
          path: 'portfolio',
          element: <PortfolioPage />,
        },
        {
          path: 'analytics',
          element: <AnalyticsPage />,
        },
        {
          path: 'students',
          element: <StudentsPage />,
          loader: studentsLoader,
        },
        {
          path: 'students/:studentId',
          element: <StudentDetailPage />,
        },
        {
          element: <AttendanceSectionLayout />,
          children: [
            {
              path: 'attendance',
              element: <AttendancePage />,
              loader: attendanceLoader,
            },
            {
              path: 'attendance/teachers',
              element: <TeacherAttendancePage />,
            },
          ],
        },
        {
          element: <HandbookSectionLayout />,
          children: [
            {
              path: 'handbook',
              element: <HandbookPage />,
              loader: handbookLoader,
              shouldRevalidate: ({ currentUrl, nextUrl, defaultShouldRevalidate }) => {
                if (currentUrl.pathname === nextUrl.pathname) return false
                return defaultShouldRevalidate
              },
            },
            {
              path: 'team-activity-score',
              element: <TeamActivityScorePage />,
              loader: teamActivityScoreLoader,
            },
          ],
        },
        {
          path: 'handbook/:studentId',
          element: <StudentHandbookDetailPage />,
          loader: studentHandbookDetailLoader,
        },
        {
          path: 'reports',
          element: <ReportsPage />,
        },
        {
          path: 'reports/student-progress',
          element: <StudentProgressReportPage />,
          loader: studentProgressReportLoader,
        },
        {
          path: 'reports/student-progress/:studentId',
          element: <StudentProgressReportPage />,
          loader: studentProgressReportLoader,
        },
        {
          path: 'reports/church-statistics',
          element: <ChurchStatisticsPage />,
        },
        {
          element: <StatisticsSectionLayout />,
          children: [
            {
              path: 'reports/student-statistics',
              element: <StudentStatisticsPage />,
              loader: churchStatisticsLoader,
            },
            {
              path: 'reports/teacher-statistics',
              element: <TeacherStatisticsPage />,
            },
          ],
        },
        {
          element: <GameTimeSectionLayout />,
          children: [
            {
              path: 'game-time',
              element: <GameTimePage />,
              loader: gameTimeLoader,
            },
            {
              path: 'game-time/reveal',
              element: <GameTimeRevealPage />,
              loader: gameTimeRevealLoader,
            },
          ],
        },
        {
          path: 'settings',
          element: <SettingsPage />,
        },
        {
          path: 'parent-links',
          element: <Navigate to="/settings#parents" replace />,
        },
        {
          path: 'news',
          children: [
            { index: true, element: <NewsListPage /> },
            { path: 'new', element: <NewsFormPage /> },
            { path: ':newsId/edit', element: <NewsFormPage /> },
            { path: ':newsId', element: <NewsDetailPage /> },
          ],
        },
        {
          path: 'teachers-board',
          element: <TeacherBoardGuard />,
          children: [
            { index: true, element: <TeacherBoardPage /> },
            { path: 'new', element: <TeacherPostFormPage /> },
            { path: ':postId/edit', element: <TeacherPostFormPage /> },
            { path: ':postId', element: <TeacherPostPage /> },
          ],
        },
        {
          path: 'officers',
          element: <OfficerBoardGuard />,
          children: [
            { index: true, element: <OfficerBoardPage /> },
            { path: 'new', element: <OfficerPostFormPage /> },
            { path: ':postId/edit', element: <OfficerPostFormPage /> },
            { path: ':postId', element: <OfficerPostPage /> },
          ],
        },
        {
          path: 'session',
          element: <SessionStagePage />,
        },
        {
          path: 'session/present',
          element: <SessionPresentPage />,
        },
        {
          path: 'session/show',
          element: <SessionAudiencePage />,
        },
        {
          path: 'session/edit',
          element: <Navigate to="/session/present" replace />,
        },
        {
          path: '*',
          element: <NotFoundPage />,
        },
      ],
    },
  ],
  {
    basename: basePath.endsWith('/') ? basePath.slice(0, -1) : basePath,
  },
)
