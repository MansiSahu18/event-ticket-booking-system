import { AuthProvider } from './context/AuthContext.js'
import { RouterProvider, useRouter } from './context/RouterContext.js'
import { ToastProvider } from './context/ToastContext.js'
import { MainLayout } from './layouts/MainLayout.js'
import { AdminDashboardPage } from './pages/AdminDashboardPage.js'
import { DiscoveryPage } from './pages/DiscoveryPage.js'
import { EventDetailsPage } from './pages/EventDetailsPage.js'
import { LoginPage } from './pages/LoginPage.js'
import { MyBookingsPage } from './pages/MyBookingsPage.js'
import { RegisterPage } from './pages/RegisterPage.js'

function AppRoutes() {
  const { path, navigate } = useRouter()

  const eventMatch = path.match(/^\/events\/([^/]+)$/)
  if (eventMatch) {
    return <EventDetailsPage eventId={decodeURIComponent(eventMatch[1])} />
  }

  switch (path) {
    case '/':
      return <DiscoveryPage />
    case '/login':
      return <LoginPage />
    case '/register':
      return <RegisterPage />
    case '/bookings':
      return <MyBookingsPage />
    case '/admin':
      return <AdminDashboardPage />
    default:
      return (
        <div className="mx-auto max-w-md px-4 py-20 text-center">
          <h1 className="font-serif text-4xl text-stone-900">Page not found</h1>
          <p className="mt-2 text-sm text-stone-600">
            The route <code className="font-mono">{path}</code> does not exist.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-6 rounded-lg bg-[#293128] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Back to Discovery
          </button>
        </div>
      )
  }
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <RouterProvider>
          <MainLayout>
            <AppRoutes />
          </MainLayout>
        </RouterProvider>
      </AuthProvider>
    </ToastProvider>
  )
}

export default App
