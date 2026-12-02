import { Suspense, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  ChevronDown,
  FileText,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import AskAi from './AskAi';
import LoadingSkeleton from './LoadingSkeleton';
import { useAuth } from '../context/AuthContext';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/products', label: 'Products & Inventory', icon: Package },
  { to: '/sales', label: 'Sales Data', icon: BarChart3 },
  { to: '/forecast', label: 'Demand & Forecast', icon: TrendingUp },
  { to: '/pricing', label: 'Pricing', icon: IndianRupee },
  { to: '/reports', label: 'Reports', icon: FileText },
];

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen">
      <aside
        className={`sticky top-0 h-screen shrink-0 border-r border-line bg-white p-3 transition-all ${collapsed ? 'w-16' : 'w-60'}`}
      >
        <div className="mb-6 mt-1 flex items-center gap-3 px-1">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-600 text-white">
            <IndianRupee size={18} />
          </span>
          {!collapsed && <span className="font-semibold text-slate-900">Team 12</span>}
        </div>
        <nav className="space-y-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              title={label}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-slate-100 text-primary-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <Icon size={18} className="shrink-0" />
              {!collapsed && label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-6 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar">
              <Menu size={20} />
            </button>
            <span className="font-semibold text-slate-900">Dynamic Pricing</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <details className="relative">
              <summary className="btn-secondary cursor-pointer list-none">
                <UserRound size={16} /> {user.name}
                <ChevronDown size={14} />
              </summary>
              <div className="absolute right-0 mt-1 w-56 rounded-lg border border-line bg-white p-3 shadow-lg">
                <p className="truncate text-slate-700">{user.email}</p>
                <p className="mb-3 text-xs capitalize text-slate-500">Role: {user.role}</p>
                <button className="btn-secondary w-full" onClick={logout}>
                  <LogOut size={16} /> Log out
                </button>
              </div>
            </details>
          </div>
        </header>
        <main className="p-6 pb-28">
          <Suspense fallback={<LoadingSkeleton rows={8} />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <AskAi />
    </div>
  );
}
