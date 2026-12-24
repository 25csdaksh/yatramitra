import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Building2,
  Bus,
  Car,
  ChevronDown,
  Compass,
  Globe,
  Heart,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Palmtree,
  Plane,
  Settings,
  ShieldCheck,
  Sparkles,
  TrainFront,
  User,
  X,
} from 'lucide-react';
import { LANGUAGES, LANGUAGE_LABELS } from '@yatra-mitra/shared';
import { useAuth } from '../../context/AuthContext';

export function Navbar() {
  const { user, isAuthenticated, logout, language, setLanguage, t } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const navItems = [
    { to: '/flights', label: t.nav.flights, icon: Plane },
    { to: '/hotels', label: t.nav.hotels, icon: Building2 },
    { to: '/trains', label: t.nav.trains, icon: TrainFront },
    { to: '/buses', label: t.nav.buses, icon: Bus },
    { to: '/cabs', label: t.nav.cabs, icon: Car },
    { to: '/packages', label: t.nav.holidays, icon: Palmtree },
    { to: '/trip-planner', label: 'AI Trip Planner', icon: Sparkles },
  ];

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileOpen(false);
    navigate('/', { replace: true });
    await logout();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-border">
      <div className="ym-container">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0" onClick={() => setMobileOpen(false)}>
            <div className="h-9 w-9 rounded-xl bg-forest text-cream flex items-center justify-center shadow-sm">
              <Compass className="h-5 w-5 text-gold" />
            </div>
            <div className="leading-none">
              <span className="font-heading text-lg font-bold text-forest tracking-tight block">Yatra Mitra</span>
              <span className="text-[10px] text-ink-muted tracking-wide uppercase">INR · India</span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-0.5" aria-label="Main navigation">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap ${
                    isActive
                      ? 'bg-cream text-forest font-semibold'
                      : 'text-ink-muted hover:text-forest hover:bg-muted'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1 text-xs text-ink-muted bg-muted border border-border rounded-lg px-2 py-1.5">
              <Globe className="h-3.5 w-3.5 text-forest" />
              <select
                aria-label="Select language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as (typeof LANGUAGES)[number])}
                className="bg-transparent text-xs font-medium text-ink cursor-pointer focus:outline-none"
              >
                {LANGUAGES.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </label>

            {isAuthenticated && user ? (
              <>
                <Link
                  to="/dashboard/bookings"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-forest hover:bg-cream transition whitespace-nowrap"
                >
                  <Briefcase className="h-4 w-4" />
                  {t.nav.myTrips}
                </Link>

                {/* Profile Dropdown Menu */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    aria-expanded={profileOpen}
                    aria-haspopup="menu"
                    onClick={() => setProfileOpen((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-white text-sm font-medium text-ink hover:border-forest transition cursor-pointer"
                  >
                    <User className="h-4 w-4 text-forest" />
                    <span className="max-w-[100px] truncate">{user.fullName.split(' ')[0]}</span>
                    <ChevronDown className={`h-3.5 w-3.5 text-ink-muted transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {profileOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-60 rounded-2xl border border-border bg-white shadow-xl p-2 space-y-1 z-50"
                    >
                      <div className="px-3 py-2 border-b border-border/80">
                        <p className="text-sm font-semibold text-forest truncate">{user.fullName}</p>
                        <p className="text-xs text-ink-muted truncate">{user.email}</p>
                      </div>
                      <Link role="menuitem" to="/dashboard" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink hover:bg-cream hover:text-forest">
                        <LayoutDashboard className="h-4 w-4" /> Overview
                      </Link>
                      <Link role="menuitem" to="/dashboard/bookings" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink hover:bg-cream hover:text-forest">
                        <Briefcase className="h-4 w-4" /> My Bookings
                      </Link>
                      <Link role="menuitem" to="/dashboard/itineraries" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink hover:bg-cream hover:text-forest">
                        <Map className="h-4 w-4" /> My Itineraries
                      </Link>
                      <Link role="menuitem" to="/dashboard/saved" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink hover:bg-cream hover:text-forest">
                        <Heart className="h-4 w-4" /> Saved Places
                      </Link>
                      <Link role="menuitem" to="/dashboard/notifications" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink hover:bg-cream hover:text-forest">
                        <Bell className="h-4 w-4" /> Notifications
                      </Link>
                      <Link role="menuitem" to="/dashboard/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink hover:bg-cream hover:text-forest">
                        <Settings className="h-4 w-4" /> Profile & Settings
                      </Link>
                      {(user.role === 'admin' || user.role === 'super_admin') && (
                        <Link role="menuitem" to="/admin" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold bg-gold/15 text-[#7A5110] hover:bg-gold/25">
                          <ShieldCheck className="h-4 w-4" /> {t.nav.admin} Panel
                        </Link>
                      )}
                      <div className="pt-1 border-t border-border/80">
                        <button
                          role="menuitem"
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <LogOut className="h-4 w-4" /> Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-sm font-medium text-forest hover:bg-cream transition"
                >
                  {t.nav.login}
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-forest text-white hover:bg-forest-light transition shadow-sm"
                >
                  {t.nav.signup}
                </Link>
              </>
            )}
          </div>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            className="xl:hidden p-2 rounded-xl border border-border text-forest hover:bg-muted cursor-pointer"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-border bg-white px-4 py-4 space-y-3 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium ${
                    isActive ? 'bg-cream text-forest font-semibold' : 'bg-muted text-ink'
                  }`
                }
              >
                <Icon className="h-4 w-4 text-forest shrink-0" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}
          </div>
          <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
            <select
              aria-label="Select language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as (typeof LANGUAGES)[number])}
              className="rounded-lg border border-border px-2.5 py-2 text-xs font-medium bg-muted"
            >
              {LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
            {isAuthenticated && user ? (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-forest text-white text-sm font-medium"
                >
                  {t.nav.myTrips}
                </Link>
                {(user.role === 'admin' || user.role === 'super_admin') && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="px-3.5 py-2 rounded-xl bg-gold/20 text-forest text-sm font-medium"
                  >
                    {t.nav.admin}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="px-3 py-2 rounded-xl border border-border text-sm text-red-700 cursor-pointer"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="px-3.5 py-2 rounded-xl border border-border text-sm font-medium">
                  {t.nav.login}
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="px-4 py-2 rounded-xl bg-forest text-white text-sm font-semibold">
                  {t.nav.signup}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
