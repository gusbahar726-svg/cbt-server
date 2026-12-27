import React, { useState } from 'react';
import {
  ShieldCheck,
  LayoutDashboard,
  BookOpenCheck,
  CalendarClock,
  Activity,
  BarChart3,
  Users,
  Smartphone,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

export function Layout({ user, activeTab, onTabChange, onLogout, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard, roles: ['admin', 'guru', 'pengawas'] },
    { id: 'banks', label: 'Bank Soal & Import', icon: BookOpenCheck, roles: ['admin', 'guru'] },
    { id: 'exams', label: 'Jadwal & Token Ujian', icon: CalendarClock, roles: ['admin', 'guru', 'pengawas'] },
    { id: 'monitor', label: 'Pengawas Live', icon: Activity, roles: ['admin', 'guru', 'pengawas'] },
    { id: 'reports', label: 'Nilai & Analisis', icon: BarChart3, roles: ['admin', 'guru', 'pengawas'] },
    { id: 'users', label: 'Peserta & Kartu', icon: Users, roles: ['admin', 'pengawas'] },
    { id: 'exambro', label: 'Exambro & SEB', icon: Smartphone, roles: ['admin', 'guru', 'pengawas'] },
  ].filter((item) => item.roles.includes(user.role));

  const roleLabels = {
    admin: 'Administrator',
    guru: 'Guru / Pembuat Soal',
    pengawas: 'Pengawas Ujian',
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-900/40">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight text-white">CBT Exambro</h1>
              <p className="text-xs text-slate-400">Anti-Curang • PWA + SEB</p>
            </div>
          </div>
          <button
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="mb-3 px-2">
            <p className="text-sm font-semibold text-white truncate">{user.nama}</p>
            <p className="text-xs text-slate-400">{roleLabels[user.role] || user.role}</p>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white text-sm font-medium transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between no-print">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-slate-800">CBT Exambro</span>
          </div>
          <span className="text-xs font-medium bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full">
            {roleLabels[user.role] || user.role}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
