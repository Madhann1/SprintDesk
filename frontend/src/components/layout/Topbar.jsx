import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Avatar from '../common/Avatar';

const ROUTE_TITLES = [
  { prefix: '/dashboard', title: 'Dashboard', subtitle: 'Overview of projects, tasks, and engineering velocity' },
  { prefix: '/projects/', title: 'Project Details', subtitle: 'Scope, members, tasks, and bugs for this project' },
  { prefix: '/projects', title: 'Projects', subtitle: 'Plan and track active team initiatives' },
  { prefix: '/tasks/', title: 'Task Details', subtitle: 'Specifications, status updates, comments, and history' },
  { prefix: '/tasks', title: 'Tasks', subtitle: 'Manage deliverables across your accessible projects' },
  { prefix: '/kanban', title: 'Kanban Board', subtitle: 'Move tasks across workflow stages' },
  { prefix: '/bugs/', title: 'Bug Details', subtitle: 'Inspect defect reproduction steps, assignment, and history' },
  { prefix: '/bugs', title: 'Bug Tracker', subtitle: 'Triage, assign, and resolve reported defects' },
  { prefix: '/team', title: 'Team Members', subtitle: 'Manage workspace users, roles, and account status' },
  { prefix: '/profile', title: 'User Profile', subtitle: 'Manage your personal info and security settings' },
];

export default function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const currentMeta =
    ROUTE_TITLES.find((item) => pathname.startsWith(item.prefix)) || ROUTE_TITLES[0];

  const handleLogout = () => {
    logout();
    toast.info('You have been signed out.');
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
            {currentMeta.title}
          </h1>
          <p className="hidden truncate text-xs text-slate-500 sm:block">
            {currentMeta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Link
          to="/profile"
          className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 transition-colors hover:bg-slate-50"
        >
          <Avatar name={user?.name} size="sm" />
          <div className="hidden text-left md:block">
            <p className="text-xs font-semibold text-slate-900 leading-tight">{user?.name}</p>
            <p className="text-[11px] text-slate-500 leading-tight">{user?.role}</p>
          </div>
          <User className="h-3.5 w-3.5 text-slate-400 md:hidden" />
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
