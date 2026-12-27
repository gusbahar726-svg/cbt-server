import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, getAuthToken, getStoredUser, setAuth } from './api.js';
import { Toast } from './components/Toast.jsx';
import { Layout } from './components/Layout.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { AdminDashboard } from './pages/AdminDashboard.jsx';
import { BankSoalPage } from './pages/BankSoalPage.jsx';
import { ExamsPage } from './pages/ExamsPage.jsx';
import { MonitorPage } from './pages/MonitorPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { UsersPage } from './pages/UsersPage.jsx';
import { ExambroGuidePage } from './pages/ExambroGuidePage.jsx';
import { StudentExamPage } from './pages/StudentExamPage.jsx';

export default function App() {
  const [user, setUser] = useState(getStoredUser());
  const [activeTab, setActiveTab] = useState('dashboard');
  const [toast, setToast] = useState(null);
  const [bootExamId, setBootExamId] = useState(null);
  const [bootToken, setBootToken] = useState('');

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!getAuthToken()) return;
    apiFetch('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setAuth(getAuthToken(), res.user);
      })
      .catch(() => {
        setAuth('', null);
        setUser(null);
      });
  }, []);

  const handleLoginSuccess = (loggedUser, examId, examToken) => {
    setUser(loggedUser);
    setBootExamId(examId || null);
    setBootToken(examToken || '');
    setActiveTab('dashboard');
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuth('', null);
    setUser(null);
    setBootExamId(null);
    setBootToken('');
  };

  if (!user) {
    return (
      <>
        <LoginPage onLoginSuccess={handleLoginSuccess} notify={notify} />
        <Toast toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  if (user.role === 'siswa') {
    return (
      <>
        <StudentExamPage
          user={user}
          initialExamId={bootExamId}
          initialToken={bootToken}
          onLogout={handleLogout}
          notify={notify}
        />
        <Toast toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  return (
    <>
      <Layout
        user={user}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onLogout={handleLogout}
      >
        {activeTab === 'dashboard' && <AdminDashboard user={user} onNavigate={setActiveTab} />}
        {activeTab === 'banks' && <BankSoalPage notify={notify} />}
        {activeTab === 'exams' && <ExamsPage user={user} notify={notify} />}
        {activeTab === 'monitor' && <MonitorPage notify={notify} />}
        {activeTab === 'reports' && <ReportsPage notify={notify} />}
        {activeTab === 'users' && <UsersPage user={user} notify={notify} />}
        {activeTab === 'exambro' && <ExambroGuidePage notify={notify} />}
      </Layout>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
