import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Receipt,
  FileText,
  Users,
  Package,
  Boxes,
  Truck,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Flame,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/billing', label: 'New Billing (POS)', icon: Receipt },
  { to: '/invoices', label: 'Invoices & Payments', icon: FileText },
  { to: '/customers', label: 'Customers & Ledger', icon: Users },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/stock', label: 'Gas & Battery Stock', icon: Package },
  { to: '/operations', label: 'Purchases, Returns & Delivery', icon: Truck },
  { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings & Backup', icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-gradient-to-b from-blue-900 via-blue-800 to-blue-900 text-white">
      <div className="flex items-center gap-3 border-b border-blue-700/60 px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm">
          <Flame className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-base font-bold leading-tight tracking-tight">BlueFlame Billing</h1>
          <p className="text-xs text-blue-200">LPG & Battery Suite</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-white text-blue-800 shadow-sm'
                    : 'text-blue-100 hover:bg-blue-700/60 hover:text-white'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-blue-700/60 p-4">
        <div className="mb-3 flex items-center justify-between rounded-xl bg-blue-950/40 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <p className="text-xs uppercase tracking-wider text-blue-300">{user?.role}</p>
          </div>
          <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold uppercase">
            Active
          </span>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700/70 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-600"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-68 max-w-[80vw]">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-blue-100 hover:bg-blue-700"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-slate-700">
              LPG Gas Cylinder & Battery Billing Management
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="hidden rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-700 sm:inline-block">
              PostgreSQL Connected
            </span>
            <span className="font-medium text-slate-700">{new Date().toLocaleDateString('en-IN')}</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
