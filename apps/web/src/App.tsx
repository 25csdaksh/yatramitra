import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { Button, Skeleton } from './components/ui/Primitives';

const HomePage = lazy(() => import('./pages/HomePage'));
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.VerifyEmailPage })));
const DestinationsPage = lazy(() => import('./pages/DestinationsPage').then((m) => ({ default: m.DestinationsPage })));
const DestinationDetailPage = lazy(() => import('./pages/DestinationsPage').then((m) => ({ default: m.DestinationDetailPage })));
const FlightsPage = lazy(() => import('./pages/FlightsPage'));
const HotelsPage = lazy(() => import('./pages/HotelsPage').then((m) => ({ default: m.HotelsPage })));
const HotelDetailPage = lazy(() => import('./pages/HotelsPage').then((m) => ({ default: m.HotelDetailPage })));
const TrainsPage = lazy(() => import('./pages/TrainsPage'));
const BusesPage = lazy(() => import('./pages/BusesPage'));
const CabsPage = lazy(() => import('./pages/CabsPage'));
const PackagesPage = lazy(() => import('./pages/PackagesPage').then((m) => ({ default: m.PackagesPage })));
const PackageDetailPage = lazy(() => import('./pages/PackagesPage').then((m) => ({ default: m.PackageDetailPage })));
const TripPlannerPage = lazy(() => import('./pages/TripPlannerPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function PageLoader() {
  return (
    <div className="ym-container py-14 space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="ym-container py-20 text-center space-y-4">
      <h1 className="font-heading text-5xl font-bold text-forest">404</h1>
      <p className="text-ink-muted">We couldn’t find that page on Yatra Mitra.</p>
      <Link to="/"><Button variant="primary">Back to Home</Button></Link>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen flex flex-col bg-muted text-ink overflow-x-hidden">
            <Navbar />
            <main className="flex-1">
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />

                  <Route path="/destinations" element={<DestinationsPage />} />
                  <Route path="/destinations/:slug" element={<DestinationDetailPage />} />

                  <Route path="/flights" element={<FlightsPage />} />
                  <Route path="/hotels" element={<HotelsPage />} />
                  <Route path="/hotels/:slugOrId" element={<HotelDetailPage />} />
                  <Route path="/trains" element={<TrainsPage />} />
                  <Route path="/buses" element={<BusesPage />} />
                  <Route path="/cabs" element={<CabsPage />} />
                  <Route path="/packages" element={<PackagesPage />} />
                  <Route path="/packages/:slugOrId" element={<PackageDetailPage />} />

                  <Route path="/trip-planner" element={<TripPlannerPage />} />

                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <DashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/dashboard/:section"
                    element={
                      <ProtectedRoute>
                        <DashboardPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute roles={['admin', 'super_admin']}>
                        <AdminDashboardPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
