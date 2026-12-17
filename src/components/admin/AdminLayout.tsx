import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Calculator,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShieldCheck,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { filterVisibleNavRoutes } from '../../lib/permissions';
import { usePageSeo } from '../../lib/seo';

const ICON_MAP: Record<string, typeof LayoutDashboard> = {
  '/admin/dashboard': LayoutDashboard,
  '/admin/customers': Users,
  '/admin/enquiries': MessageSquare,
  '/admin/site-visits': CalendarClock,
  '/admin/inspections': ClipboardCheck,
  '/admin/materials': Package,
  '/admin/estimations': Calculator,
  '/admin/quotations': FileSpreadsheet,
  '/admin/payments': CreditCard,
  '/admin/projects': FolderKanban,
  '/admin/staff': UserCog,
  '/admin/permissions': ShieldCheck,
  '/admin/marketing': Megaphone,
  '/admin/notifications': Bell,
  '/admin/reports': BarChart3,
  '/admin/settings': Settings,
};

export function AdminLayout({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { profile, permissions, isOwner, signOut } = useAuth();
  const { settings } = useBusiness();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const companyName = settings?.company_name?.trim() || 'Management Portal';
  const navRoutes = filterVisibleNavRoutes(profile, permissions);

  usePageSeo({
    title: `${title} | ${companyName}`,
    description: 'Internal company operations and management portal.',
    noIndex: true,
  });

  const handleSignOut = async () => {
    await signOut();
    navigate('/admin/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#1E293B] text-white">
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-700/80 shrink-0">
        <Link to="/admin/dashboard" className="text-sm font-bold tracking-tight text-white truncate">
          {companyName}
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-300 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-3 border-b border-slate-700/80 text-xs">
        <p className="font-semibold text-white truncate">{profile?.full_name}</p>
        <p className="text-slate-400 mt-0.5">
          {isOwner ? 'Owner / Super Admin' : 'Senior Employee'}
        </p>
      </div>

      <nav aria-label="Portal navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navRoutes.map((item) => {
          const Icon = ICON_MAP[item.path] || LayoutDashboard;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#315B7D] text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-700/80 space-y-1">
        <Link
          to="/"
          className="block px-3 py-2 rounded-md text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          View Public Website
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white text-left"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-md text-[#1E293B] hover:bg-[#F1F5F9]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-[#1E293B] truncate">{title}</h1>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
