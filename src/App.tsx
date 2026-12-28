import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SiteProvider } from './context/SiteContext';
import { ToastProvider } from './context/ToastContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

import { HomePage } from './pages/public/HomePage';
import { ServicesPage } from './pages/public/ServicesPage';
import { ServiceDetailPage } from './pages/public/ServiceDetailPage';
import { JobsPage } from './pages/public/JobsPage';
import { JobDetailPage } from './pages/public/JobDetailPage';
import { UpdatesPage } from './pages/public/UpdatesPage';
import { ChatbotPage } from './pages/public/ChatbotPage';
import { CustomerDashboardPage } from './pages/customer/CustomerDashboardPage';

import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminHomeBuilderPage } from './pages/admin/AdminHomeBuilderPage';
import { AdminChatbotFlowsPage } from './pages/admin/AdminChatbotFlowsPage';
import { AdminServicesPage } from './pages/admin/AdminServicesPage';
import { AdminJobsPage } from './pages/admin/AdminJobsPage';
import { AdminUpdatesPage } from './pages/admin/AdminUpdatesPage';
import { AdminApplicationsPage } from './pages/admin/AdminApplicationsPage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminDocumentsPage } from './pages/admin/AdminDocumentsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminLogsPage } from './pages/admin/AdminLogsPage';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <SiteProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Website & Customer Portal */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/services" element={<ServicesPage />} />
                <Route path="/services/:slugOrId" element={<ServiceDetailPage />} />
                <Route path="/jobs" element={<JobsPage />} />
                <Route path="/jobs/:slugOrId" element={<JobDetailPage />} />
                <Route path="/updates" element={<UpdatesPage />} />
                <Route path="/chatbot" element={<ChatbotPage />} />
                <Route path="/account" element={<CustomerDashboardPage />} />
              </Route>

              {/* Admin CMS */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireRole="staff">
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminOverviewPage />} />
                <Route
                  path="home"
                  element={
                    <ProtectedRoute requireRole="admin">
                      <AdminHomeBuilderPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="flows"
                  element={
                    <ProtectedRoute requireRole="admin">
                      <AdminChatbotFlowsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="services"
                  element={
                    <ProtectedRoute requireRole="admin">
                      <AdminServicesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="jobs"
                  element={
                    <ProtectedRoute requireRole="admin">
                      <AdminJobsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="updates"
                  element={
                    <ProtectedRoute requireRole="admin">
                      <AdminUpdatesPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="applications" element={<AdminApplicationsPage />} />
                <Route path="customers" element={<AdminCustomersPage />} />
                <Route path="documents" element={<AdminDocumentsPage />} />
                <Route
                  path="settings"
                  element={
                    <ProtectedRoute requireRole="admin">
                      <AdminSettingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="logs"
                  element={
                    <ProtectedRoute requireRole="admin">
                      <AdminLogsPage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </SiteProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
