import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import PublicLayout from './layouts/PublicLayout';
import AppLayout from './layouts/AppLayout';
import ProtectedRoute from './components/auth/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import CitizenDashboardPage from './pages/CitizenDashboardPage';
import HospitalFinderPage from './pages/HospitalFinderPage';
import HospitalDetailPage from './pages/HospitalDetailPage';
import AIRecommendPage from './pages/AIRecommendPage';
import BookingPage from './pages/BookingPage';
import MyAppointmentsPage from './pages/MyAppointmentsPage';
import SchemesPage from './pages/SchemesPage';
import SchemeDetailPage from './pages/SchemeDetailPage';
import SavedSchemesRemindersPage from './pages/SavedSchemesRemindersPage';
import AssistantPage from './pages/AssistantPage';
import ProfilePage from './pages/ProfilePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminHospitalsPage from './pages/AdminHospitalsPage';
import AdminAppointmentsPage from './pages/AdminAppointmentsPage';
import AdminSchemesPage from './pages/AdminSchemesPage';
import AdminAnalyticsPage from './pages/AdminAnalyticsPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public & Discovery Pages */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/hospitals" element={<HospitalFinderPage />} />
              <Route path="/hospitals/:id" element={<HospitalDetailPage />} />
              <Route path="/ai-recommend" element={<AIRecommendPage />} />
              <Route path="/schemes" element={<SchemesPage />} />
              <Route path="/schemes/:id" element={<SchemeDetailPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
            </Route>

            {/* Protected Citizen Portal */}
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<CitizenDashboardPage />} />
              <Route path="/book" element={<BookingPage />} />
              <Route path="/appointments" element={<MyAppointmentsPage />} />
              <Route path="/reminders" element={<SavedSchemesRemindersPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            {/* Protected Admin Operations Portal */}
            <Route
              element={
                <ProtectedRoute adminOnly>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/hospitals" element={<AdminHospitalsPage />} />
              <Route path="/admin/appointments" element={<AdminAppointmentsPage />} />
              <Route path="/admin/schemes" element={<AdminSchemesPage />} />
              <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
