/* =====================================================
   FILE: src/PennyWise.Web/src/App.jsx
   PURPOSE: Router configuration and Protected Layout logic.
   ===================================================== */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import Onboarding from './pages/Onboarding';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Budgeting from './pages/Budgeting';
import Savings from './pages/Savings';
import Income from './pages/Income';
import Profile from './pages/Profile';
import SharedSpaces from './pages/SharedSpaces';
import Insights from './pages/Insights';
import { useEffect } from 'react';
import { ToastProvider } from './components/Toast';
import Report from './pages/Report';

// A simple wrapper to protect routes and apply the Sidebar layout
function ProtectedLayout({ children }) {
  const token = localStorage.getItem('pw_token');
  if (!token) return <Navigate to="/" />;
  return <Layout>{children}</Layout>;
}

function ProtectedBare({ children }) {
  const token = localStorage.getItem('pw_token');
  if (!token) return <Navigate to="/" />;
  return children;
}

function App() {

  useEffect(() => {
    // Wake up the Azure backend as soon as the app loads
    const apiUrl = import.meta.env.VITE_API_URL || '';
    fetch(`${apiUrl}/health`).catch(() => { });
  }, []);

  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          {/* PUBLIC ROUTES */}
          <Route path="/" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* PROTECTED ROUTES */}
          <Route path="/onboarding" element={<ProtectedLayout><Onboarding /></ProtectedLayout>} />

          <Route path="/dashboard" element={<ProtectedLayout><Dashboard /></ProtectedLayout>} />
          <Route path="/transactions" element={<ProtectedLayout><Transactions /></ProtectedLayout>} />
          <Route path="/budgeting" element={<ProtectedLayout><Budgeting /></ProtectedLayout>} />
          <Route path="/savings" element={<ProtectedLayout><Savings /></ProtectedLayout>} />
          <Route path="/income" element={<ProtectedLayout><Income /></ProtectedLayout>} />
          <Route path="/shared" element={<ProtectedLayout><SharedSpaces /></ProtectedLayout>} />
          <Route path="/profile" element={<ProtectedLayout><Profile /></ProtectedLayout>} />
          <Route path="/insights" element={<ProtectedLayout><Insights /></ProtectedLayout>} />
          <Route path="/report" element={<ProtectedBare><Report /></ProtectedBare>} />

          {/* FALLBACK */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;