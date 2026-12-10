import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { LoadingState } from './components/ui.jsx'
import AppLayout from './layouts/AppLayout.jsx'

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'))
const AssistantPage = lazy(() => import('./pages/AssistantPage.jsx'))
const LearningPlanPage = lazy(() => import('./pages/LearningPlanPage.jsx'))
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.jsx'))
const MemoryPage = lazy(() => import('./pages/MemoryPage.jsx'))
const SessionsPage = lazy(() => import('./pages/SessionsPage.jsx'))
const ActivityPage = lazy(() => import('./pages/ActivityPage.jsx'))
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'))
const WelcomePage = lazy(() => import('./pages/WelcomePage.jsx'))

export default function App() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-7xl px-5 py-8"><LoadingState /></main>}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="dashboard" element={<Navigate to="/" replace />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="learning-plan" element={<LearningPlanPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="memory" element={<MemoryPage />} />
          <Route path="sessions" element={<SessionsPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="welcome" element={<WelcomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
