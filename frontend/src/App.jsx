import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { LoadingState } from './components/ui.jsx'
import { ProtectedRoute, PublicOnly } from './components/RouteGuards.jsx'
import AppLayout from './layouts/AppLayout.jsx'

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'))
const AssistantPage = lazy(() => import('./pages/AssistantPage.jsx'))
const LearningPlanPage = lazy(() => import('./pages/LearningPlanPage.jsx'))
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.jsx'))
const MemoryPage = lazy(() => import('./pages/MemoryPage.jsx'))
const SessionsPage = lazy(() => import('./pages/SessionsPage.jsx'))
const SessionComparisonPage = lazy(() => import('./pages/SessionComparisonPage.jsx'))
const ActivityPage = lazy(() => import('./pages/ActivityPage.jsx'))
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'))
const WelcomePage = lazy(() => import('./pages/WelcomePage.jsx'))
const LoginPage = lazy(() => import('./pages/AuthPages.jsx').then((module) => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('./pages/AuthPages.jsx').then((module) => ({ default: module.RegisterPage })))

export default function App() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-7xl px-5 py-8"><LoadingState /></main>}>
      <Routes>
        <Route path="/" element={<WelcomePage />} />
        <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/learning-plan" element={<LearningPlanPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/memory" element={<MemoryPage />} />
          <Route path="/sessions" element={<SessionsPage />} />
          <Route path="/session-comparison" element={<SessionComparisonPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="/welcome" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
