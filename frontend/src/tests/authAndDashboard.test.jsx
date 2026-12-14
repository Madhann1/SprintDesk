import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import DashboardPage from '../pages/DashboardPage';
import ProtectedRoute from '../routes/ProtectedRoute';
import DashboardLayout from '../components/layout/DashboardLayout';
import { authApi } from '../api/authApi';
import { dashboardApi } from '../api/dashboardApi';

vi.mock('../api/authApi', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    getMe: vi.fn(),
    updateProfile: vi.fn(),
  },
}));

vi.mock('../api/dashboardApi', () => ({
  dashboardApi: {
    getStats: vi.fn(),
    getActivity: vi.fn(),
  },
}));

function renderWithProviders(initialEntry, routes) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <AuthProvider>{routes}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Login, Registration, and Dashboard flows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('validates login inputs and handles invalid credentials', async () => {
    const user = userEvent.setup();
    authApi.login.mockRejectedValueOnce({
      response: { data: { message: 'Invalid email or password.' } },
    });

    renderWithProviders(
      '/login',
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>Dashboard Target</div>} />
      </Routes>
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'test@sprintdesk.dev');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password.');
    });
  });

  it('logs in via authApi and navigates to dashboard', async () => {
    const user = userEvent.setup();
    const mockUser = { _id: 'u1', name: 'Madhan', email: 'madhan@sprintdesk.dev', role: 'Developer' };
    authApi.login.mockResolvedValueOnce({ data: { token: 'jwt-token-123', user: mockUser } });
    authApi.getMe.mockResolvedValueOnce({ data: { user: mockUser } });

    renderWithProviders(
      '/login',
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>Welcome Dashboard</div>} />
      </Routes>
    );

    await user.type(screen.getByLabelText(/email address/i), 'madhan@sprintdesk.dev');
    await user.type(screen.getByLabelText(/password/i), 'Password@123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Welcome Dashboard')).toBeInTheDocument();
    });
    expect(localStorage.getItem('sprintdesk_token')).toBe('jwt-token-123');
  });

  it('registers a new user and persists session', async () => {
    const user = userEvent.setup();
    const mockUser = { _id: 'u2', name: 'Jane Doe', email: 'jane@sprintdesk.dev', role: 'Developer' };
    authApi.register.mockResolvedValueOnce({ data: { token: 'reg-jwt', user: mockUser } });
    authApi.getMe.mockResolvedValueOnce({ data: { user: mockUser } });

    renderWithProviders(
      '/register',
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<div>Registered Dashboard</div>} />
      </Routes>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Jane Doe');
    await user.type(screen.getByLabelText(/work email/i), 'jane@sprintdesk.dev');
    await user.type(screen.getByLabelText(/^password$/i), 'Password@123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password@123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText('Registered Dashboard')).toBeInTheDocument();
    });
    expect(authApi.register).toHaveBeenCalledWith({
      name: 'Jane Doe',
      email: 'jane@sprintdesk.dev',
      password: 'Password@123',
      jobTitle: '',
    });
  });

  it('renders Dashboard stats, project progress, and recent activity', async () => {
    const mockUser = { _id: 'u1', name: 'Madhan', email: 'madhan@sprintdesk.dev', role: 'Admin' };
    localStorage.setItem('sprintdesk_token', 'valid-token');
    localStorage.setItem('sprintdesk_user', JSON.stringify(mockUser));
    authApi.getMe.mockResolvedValueOnce({ data: { user: mockUser } });

    dashboardApi.getStats.mockResolvedValueOnce({
      data: {
        summary: {
          totalProjects: 3,
          activeProjects: 2,
          totalTasks: 12,
          completedTasks: 5,
          pendingTasks: 7,
          overdueTasks: 1,
          openBugs: 2,
        },
        taskStatusDistribution: [
          { status: 'Todo', count: 4 },
          { status: 'In Progress', count: 3 },
          { status: 'Done', count: 5 },
        ],
        projectProgress: [
          { _id: 'p1', name: 'Frigga Cloud Core', status: 'Active', totalTasks: 6, completedTasks: 3, progress: 50 },
        ],
        recentTasks: [
          { _id: 't1', title: 'Setup JWT Auth', project: { name: 'Frigga Cloud Core' }, priority: 'High', status: 'Done', dueDate: '2026-12-20' },
        ],
        upcomingDeadlines: [],
      },
    });
    dashboardApi.getActivity.mockResolvedValueOnce({
      data: {
        activities: [
          { _id: 'a1', description: 'Madhan created task "Setup JWT Auth"', createdAt: '2026-12-14T10:00:00Z' },
        ],
      },
    });

    renderWithProviders(
      '/dashboard',
      <Routes>
        <Route path="/dashboard" element={<DashboardPage />} />
      </Routes>
    );

    await waitFor(() => {
      expect(screen.getByText('Welcome back, Madhan')).toBeInTheDocument();
    });
    expect(screen.getByText('Total Projects')).toBeInTheDocument();
    expect(screen.getByText('Total Tasks')).toBeInTheDocument();
    expect(screen.getByText('Completed Tasks')).toBeInTheDocument();
    expect(screen.getByText('Pending Tasks')).toBeInTheDocument();
    expect(screen.getByText('Overdue Tasks')).toBeInTheDocument();
    expect(screen.getByText('Open Bugs')).toBeInTheDocument();
    expect(screen.getAllByText('Frigga Cloud Core').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Setup JWT Auth')).toBeInTheDocument();
    expect(screen.getByText(/Madhan created task/i)).toBeInTheDocument();
  });

  it('displays duplicate registration error (409) on RegisterPage', async () => {
    const user = userEvent.setup();
    authApi.register.mockRejectedValueOnce({
      response: { status: 409, data: { message: 'An account with this email already exists.' } },
    });

    renderWithProviders(
      '/register',
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
      </Routes>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Dup User');
    await user.type(screen.getByLabelText(/work email/i), 'dup@sprintdesk.dev');
    await user.type(screen.getByLabelText(/^password$/i), 'Password@123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password@123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('An account with this email already exists.');
    });
  });

  it('enforces ProtectedRoute redirects, role-based route guard, and Sign Out logout', async () => {
    const user = userEvent.setup();

    // 1. Unauthenticated visit to /dashboard redirects to /login
    const { unmount } = renderWithProviders(
      '/dashboard',
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<div>Private Dashboard</div>} />
        </Route>
      </Routes>
    );
    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    unmount();

    // 2. Developer cannot access /team (allowedRoles: Admin, Project Manager) -> redirected to /dashboard
    const devUser = { _id: 'd1', name: 'Dev User', email: 'dev@sprintdesk.dev', role: 'Developer' };
    localStorage.setItem('sprintdesk_token', 'dev-jwt');
    localStorage.setItem('sprintdesk_user', JSON.stringify(devUser));
    authApi.getMe.mockResolvedValue({ data: { user: devUser } });
    dashboardApi.getStats.mockResolvedValue({ data: { summary: {}, taskStatusDistribution: [], projectProgress: [], recentTasks: [], upcomingDeadlines: [] } });
    dashboardApi.getActivity.mockResolvedValue({ data: { activities: [] } });

    renderWithProviders(
      '/team',
      <Routes>
        <Route path="/login" element={<div>Signed Out Login</div>} />
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route element={<ProtectedRoute allowedRoles={['Admin', 'Project Manager']} />}>
              <Route path="/team" element={<div>Team Admin View</div>} />
            </Route>
          </Route>
        </Route>
      </Routes>
    );

    await waitFor(() => {
      expect(screen.getByText('Welcome back, Dev User')).toBeInTheDocument();
    });
    expect(screen.queryByText('Team Admin View')).not.toBeInTheDocument();

    // 3. Clicking Sign Out clears localStorage and navigates to /login
    await user.click(screen.getByRole('button', { name: /sign out/i }));
    await waitFor(() => {
      expect(screen.getByText('Signed Out Login')).toBeInTheDocument();
    });
    expect(localStorage.getItem('sprintdesk_token')).toBeNull();
    expect(localStorage.getItem('sprintdesk_user')).toBeNull();
  });
});
