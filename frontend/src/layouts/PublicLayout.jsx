import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Bot,
  Building2,
  FileHeart,
  HeartPulse,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function PublicLayout() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/hospitals', label: 'Find Hospitals', icon: Building2 },
    { to: '/ai-recommend', label: 'AI Recommender', icon: Sparkles },
    { to: '/schemes', label: 'Govt Schemes', icon: FileHeart },
    { to: '/assistant', label: 'JanaCare Assistant', icon: Bot },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-sm">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display font-extrabold text-lg text-navy-900 tracking-tight">
                JanaCare <span className="text-teal-600">AI</span>
              </span>
              <span className="hidden sm:block text-[10px] font-medium text-slate-500 -mt-1">
                Bengaluru Public Health Access
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-teal-50 text-teal-700 font-semibold'
                      : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
                  }`
                }
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition shadow-sm"
              >
                {isAdmin ? <ShieldCheck className="w-4 h-4 text-teal-400" /> : <LayoutDashboard className="w-4 h-4 text-teal-400" />}
                {isAdmin ? 'Admin Portal' : 'Citizen Dashboard'}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white text-sm font-semibold hover:opacity-95 transition shadow-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <item.icon className="w-4 h-4 text-teal-600" />
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-slate-100 flex gap-2">
              {isAuthenticated ? (
                <Link
                  to={isAdmin ? '/admin' : '/dashboard'}
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold"
                >
                  {isAdmin ? 'Admin Portal' : 'Dashboard'}
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 text-center py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 text-center py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-navy-950 text-slate-300 border-t border-navy-800 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center text-white">
                <HeartPulse className="w-5 h-5" />
              </div>
              <span className="font-display font-bold text-lg text-white">JanaCare AI</span>
            </div>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              Right Hospital. Right Treatment. Less Waiting. A citizen-first digital platform helping Bengaluru residents locate government hospitals, check facilities, book prototype OPD slots, and track public health schemes.
            </p>
            <p className="text-xs text-slate-500 mt-4">
              Notice: Facility locations reflect public Bengaluru government hospitals; OPD slots and waiting-time predictions are demonstration records and not live hospital HIS feeds.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Citizen Services</h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link to="/hospitals" className="hover:text-teal-400">Government Hospital Finder</Link></li>
              <li><Link to="/ai-recommend" className="hover:text-teal-400">AI Hospital Recommendations</Link></li>
              <li><Link to="/schemes" className="hover:text-teal-400">Healthcare Schemes</Link></li>
              <li><Link to="/book" className="hover:text-teal-400">Online Appointment Booking</Link></li>
              <li><Link to="/assistant" className="hover:text-teal-400">Multilingual AI Assistant</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Account & Governance</h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link to="/dashboard" className="hover:text-teal-400">Citizen Dashboard</Link></li>
              <li><Link to="/reminders" className="hover:text-teal-400">Saved Schemes & Reminders</Link></li>
              <li><Link to="/appointments" className="hover:text-teal-400">My Appointments</Link></li>
              <li><Link to="/admin" className="hover:text-teal-400">Administrator Portal</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-navy-800/80 py-4 text-center text-xs text-slate-500">
          JanaCare AI &bull; Bengaluru, Karnataka Healthcare Access Initiative &bull; Emergency Helpline: 108
        </div>
      </footer>
    </div>
  );
}
