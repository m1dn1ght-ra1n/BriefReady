import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './layouts/AppLayout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import CreateBrief from './pages/CreateBrief';
import AnalysisResults from './pages/AnalysisResults';
import GeneratedBrief from './pages/GeneratedBrief';
import MyProjects from './pages/MyProjects';
import SettingsPage from './pages/SettingsPage';
import ClientPortal from './pages/ClientPortal';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/portal/:token" element={<ClientPortal />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/create" element={<CreateBrief />} />
        <Route path="/projects" element={<MyProjects />} />
        <Route path="/projects/:requestId/analysis" element={<AnalysisResults />} />
        <Route path="/projects/:requestId/brief" element={<GeneratedBrief />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
