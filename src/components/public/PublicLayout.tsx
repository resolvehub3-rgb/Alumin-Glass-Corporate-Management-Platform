import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useBusiness } from '../../contexts/BusinessContext';

const MOBILE_NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About Us', end: false },
  { to: '/services', label: 'Services', end: false },
  { to: '/projects', label: 'Projects / Portfolio', end: false },
  { to: '/contact', label: 'Contact Us', end: false },
  { to: '/enquiry', label: 'Make an Enquiry', end: false },
  { to: '/request-site-visit', label: 'Request a Site Visit', end: false, primary: true },
] as const;

function BrandLogoMark({ className = 'w-8 h-8 sm:w-9 sm:h-9 shrink-0' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`${className} rounded-lg shadow-xs`}
    >
      <rect width="64" height="64" rx="14" fill="#1E293B" />
      <rect x="12" y="12" width="40" height="40" rx="6" stroke="#38BDF8" strokeWidth="3.2" />
      <line x1="32" y1="12" x2="32" y2="52" stroke="#94A3B8" strokeWidth="2.5" />
      <line x1="12" y1="32" x2="52" y2="32" stroke="#94A3B8" strokeWidth="2.5" />
      <rect x="17" y="17" width="10" height="10" rx="1.5" fill="#315B7D" />
      <rect x="37" y="37" width="10" height="10" rx="1.5" fill="#38BDF8" fillOpacity="0.88" />
    </svg>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const { settings } = useBusiness();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  const companyName = settings?.company_name?.trim() || 'Architectural Aluminium & Glass';

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-1 border-b-2 ${
      isActive
        ? 'text-[#315B7D] border-[#315B7D]'
        : 'text-[#1E293B] border-transparent hover:text-[#315B7D]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#1E293B] overflow-x-clip">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-8">
          <Link
            to="/"
            className="min-w-0 inline-flex items-center gap-2.5 text-[15px] sm:text-lg font-extrabold tracking-tight text-[#315B7D] whitespace-nowrap"
          >
            {settings?.logo_url ? (
              <img
                src={settings.logo_url}
                alt={companyName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg object-contain shrink-0"
              />
            ) : (
              <BrandLogoMark />
            )}
            <span className="truncate">{companyName}</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            <NavLink to="/services" className={navLinkClass}>
              Services
            </NavLink>
            <NavLink to="/projects" className={navLinkClass}>
              Projects
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/request-site-visit"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[#315B7D] hover:bg-[#254662] rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Request a Site Visit
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-overlay"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden relative p-2 rounded-md text-[#1E293B] hover:bg-[#F1F5F9] min-w-[44px] min-h-[44px] flex items-center justify-center transition-colors"
            >
              <Menu
                className={`w-5 h-5 transition-all duration-300 ${
                  mobileOpen ? 'opacity-0 rotate-90 scale-75' : 'opacity-100 rotate-0 scale-100'
                }`}
                aria-hidden="true"
              />
              <X
                className={`w-5 h-5 absolute transition-all duration-300 ${
                  mobileOpen ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75'
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Floating Drop-Down Overlay over Hero Section (no full white backdrop; separate card per link) */}
      <div
        id="mobile-nav-overlay"
        aria-hidden={!mobileOpen}
        className={`md:hidden fixed inset-x-0 top-16 bottom-0 z-30 transition-[visibility] duration-500 ${
          mobileOpen ? 'pointer-events-auto visible' : 'pointer-events-none invisible'
        }`}
      >
        {/* Subtle translucent scrim allowing hero section to show behind & between link cards */}
        <div
          onClick={() => setMobileOpen(false)}
          className={`absolute inset-0 bg-slate-950/35 backdrop-blur-[2px] transition-opacity duration-300 ${
            mobileOpen ? 'opacity-100' : 'opacity-0 delay-150'
          }`}
        />

        {/* Animated Drop / Close-Up Menu Container (transparent background) */}
        <nav
          aria-label="Mobile navigation"
          className="relative max-h-[calc(100dvh-4rem)] overflow-y-auto px-4 pt-3 pb-6 space-y-2.5"
        >
          {MOBILE_NAV_ITEMS.map((item, idx) => {
            const delayMs = mobileOpen
              ? idx * 35
              : (MOBILE_NAV_ITEMS.length - 1 - idx) * 28;
            const isPrimary = 'primary' in item && item.primary;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                tabIndex={mobileOpen ? 0 : -1}
                onClick={() => setMobileOpen(false)}
                style={{ transitionDelay: `${delayMs}ms` }}
                className={({ isActive }) =>
                  `flex items-center justify-between px-4 py-3.5 rounded-xl text-sm font-semibold border backdrop-blur-md shadow-[0_12px_26px_-10px_rgba(15,23,42,0.45)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    mobileOpen
                      ? 'translate-y-0 opacity-100 scale-100'
                      : '-translate-y-6 opacity-0 scale-95'
                  } ${
                    isPrimary
                      ? 'bg-[#315B7D] hover:bg-[#254662] text-white border-[#254662]'
                      : isActive
                        ? 'bg-[#1E293B]/95 text-white border-[#315B7D]'
                        : 'bg-white/95 hover:bg-white text-[#1E293B] border-slate-200/80'
                  }`
                }
              >
                <span>{item.label}</span>
                <ArrowRight className="w-4 h-4 shrink-0 opacity-75" aria-hidden="true" />
              </NavLink>
            );
          })}
        </nav>
      </div>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#1E293B] text-white border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-3">
            <h2 className="text-base font-bold tracking-tight text-white">{companyName}</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {settings?.tagline?.trim() ||
                'Precision architectural aluminium fabrication, curtain wall systems, and structural glazing.'}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Company
            </h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-white transition-colors">
                  Services
                </Link>
              </li>
              <li>
                <Link to="/projects" className="hover:text-white transition-colors">
                  Projects Portfolio
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Customer Actions
            </h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <Link to="/request-site-visit" className="hover:text-white transition-colors">
                  Request a Site Visit
                </Link>
              </li>
              <li>
                <Link to="/enquiry" className="hover:text-white transition-colors">
                  Make an Enquiry
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="hover:text-white transition-colors">
                  Management Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Office Details
            </h3>
            <div className="space-y-2 text-sm text-slate-300">
              <p>{settings?.physical_address?.trim() || 'Office address pending configuration'}</p>
              <p className="tabular-nums">
                {settings?.primary_phone?.trim() || 'Telephone pending configuration'}
              </p>
              <p>{settings?.email?.trim() || 'Email pending configuration'}</p>
              {settings?.working_hours?.trim() && <p>{settings.working_hours}</p>}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <p>
              &copy; {new Date().getFullYear()} {companyName}. All rights reserved.
            </p>
            <p>Developed by SamTecl_Digital</p>
            <p>Timezone: {settings?.timezone || 'Africa/Accra'}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
