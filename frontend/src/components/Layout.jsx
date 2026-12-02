import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  FileText,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  TrendingUp,
} from 'lucide-react';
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
  // Remove each path from this check as its page gets real data.
  const isSample = !['/products', '/sales', '/forecast', '/pricing'].includes(useLocation().pathname);

  return (
    <div className="flex min-h-screen">
      <aside
        className={`sticky top-0 h-screen shrink-0 border-r border-line bg-white p-3 transition-all ${collapsed ? 'w-16' : 'w-60'}`}
      >
        <nav className="space-y-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              title={label}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-50'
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
            {isSample && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">Sample data</span>}
            <span className="text-slate-500">
              {user.name} · {user.role}
            </span>
            <button className="btn-secondary" onClick={logout}>
              <LogOut size={16} /> Log out
            </button>
          </div>
        </header>
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
