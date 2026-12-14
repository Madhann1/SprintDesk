import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import ProjectsPage from '../pages/ProjectsPage';
import TasksPage from '../pages/TasksPage';
import KanbanBoardPage from '../pages/KanbanBoardPage';
import BugTrackerPage from '../pages/BugTrackerPage';
import BugDetailsPage from '../pages/BugDetailsPage';
import TaskDetailsPage from '../pages/TaskDetailsPage';
import TeamMembersPage from '../pages/TeamMembersPage';
import ProfilePage from '../pages/ProfilePage';
import { authApi } from '../api/authApi';
import { projectApi } from '../api/projectApi';
import { taskApi } from '../api/taskApi';
import { bugApi } from '../api/bugApi';
import { userApi } from '../api/userApi';

vi.mock('../api/authApi', () => ({
  authApi: { login: vi.fn(), register: vi.fn(), getMe: vi.fn(), updateProfile: vi.fn() },
}));
vi.mock('../api/projectApi', () => ({
  projectApi: { getAll: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('../api/taskApi', () => ({
  taskApi: { getAll: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn(), updateStatus: vi.fn(), remove: vi.fn(), getComments: vi.fn(), addComment: vi.fn() },
}));
vi.mock('../api/bugApi', () => ({
  bugApi: { getAll: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn(), updateStatus: vi.fn(), remove: vi.fn() },
}));
vi.mock('../api/userApi', () => ({
  userApi: { getAll: vi.fn(), getById: vi.fn(), update: vi.fn(), updateStatus: vi.fn() },
}));

function renderPage(ui, userRole = 'Admin') {
  const mockUser = { _id: 'u1', name: 'Madhan Admin', email: 'admin@sprintdesk.dev', role: userRole, jobTitle: 'Lead', createdAt: '2026-01-01' };
  localStorage.setItem('sprintdesk_token', 'tok');
  localStorage.setItem('sprintdesk_user', JSON.stringify(mockUser));
  authApi.getMe.mockResolvedValue({ data: { user: mockUser } });

  return render(
    <MemoryRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="*" element={ui} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Core SprintDesk Feature Pages', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('renders ProjectsPage with project cards and progress', async () => {
    projectApi.getAll.mockResolvedValue({
      data: {
        projects: [
          {
            _id: 'p1',
            name: 'Cloud Infrastructure',
            description: 'Core platform tasks',
            status: 'Active',
            manager: { _id: 'u1', name: 'Madhan Admin' },
            members: ['u1'],
            dueDate: '2026-12-30',
            taskStats: { totalTasks: 4, completedTasks: 2 },
          },
        ],
      },
      meta: { total: 1, page: 1, totalPages: 1 },
    });
    userApi.getAll.mockResolvedValue({ data: { users: [] } });

    renderPage(<ProjectsPage />);
    await waitFor(() => {
      expect(screen.getByText('Cloud Infrastructure')).toBeInTheDocument();
    });
    expect(screen.getByText('50% (2/4)')).toBeInTheDocument();
  });

  it('renders TasksPage and allows inline status change', async () => {
    const user = userEvent.setup();
    projectApi.getAll.mockResolvedValue({ data: { projects: [] } });
    userApi.getAll.mockResolvedValue({ data: { users: [] } });
    taskApi.getAll.mockResolvedValue({
      data: {
        tasks: [
          {
            _id: 't1',
            title: 'Implement Rate Limiter',
            project: { _id: 'p1', name: 'API', manager: 'u1' },
            priority: 'High',
            status: 'Todo',
            dueDate: '2026-12-25',
          },
        ],
      },
      meta: { total: 1, page: 1, totalPages: 1 },
    });
    taskApi.updateStatus.mockResolvedValue({ data: { task: { _id: 't1', status: 'In Progress' } } });

    renderPage(<TasksPage />);
    await waitFor(() => {
      expect(screen.getByText('Implement Rate Limiter')).toBeInTheDocument();
    });

    const select = screen.getByLabelText('Change status for Implement Rate Limiter');
    await user.selectOptions(select, 'In Progress');
    expect(taskApi.updateStatus).toHaveBeenCalledWith('t1', 'In Progress');
  });

  it('renders KanbanBoardPage columns, updates card status, and updates BugTrackerPage status', async () => {
    const user = userEvent.setup();
    projectApi.getAll.mockResolvedValue({ data: { projects: [] } });
    userApi.getAll.mockResolvedValue({ data: { users: [] } });
    taskApi.getAll.mockResolvedValue({
      data: { tasks: [{ _id: 't2', title: 'Kanban Card 1', priority: 'Medium', status: 'In Review', project: { name: 'Core' } }] },
    });
    taskApi.updateStatus.mockResolvedValue({ data: { task: { _id: 't2', status: 'Done' } } });

    const { unmount } = renderPage(<KanbanBoardPage />);
    await waitFor(() => {
      expect(screen.getByText('Kanban Card 1')).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'In Review' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Move Kanban Card 1'), 'Done');
    expect(taskApi.updateStatus).toHaveBeenCalledWith('t2', 'Done');
    unmount();

    bugApi.getAll.mockResolvedValue({
      data: {
        bugs: [{ _id: 'b1', title: 'CORS Header Bug', description: 'Preflight fails', project: { name: 'Core', manager: 'u1' }, severity: 'Critical', status: 'Open', createdAt: '2026-12-10' }],
      },
      meta: { total: 1, page: 1, totalPages: 1 },
    });
    bugApi.updateStatus.mockResolvedValue({ data: { bug: { _id: 'b1', status: 'Investigating' } } });
    renderPage(<BugTrackerPage />);
    await waitFor(() => {
      expect(screen.getByText('CORS Header Bug')).toBeInTheDocument();
    });
    await user.selectOptions(screen.getByLabelText('Change status for CORS Header Bug'), 'Investigating');
    expect(bugApi.updateStatus).toHaveBeenCalledWith('b1', 'Investigating');
  });

  it('renders TeamMembersPage and ProfilePage', async () => {
    userApi.getAll.mockResolvedValue({
      data: {
        users: [{ _id: 'u2', name: 'Dev Sam', email: 'sam@sprintdesk.dev', role: 'Developer', isActive: true, jobTitle: 'Backend Dev', createdAt: '2026-12-01' }],
      },
      meta: { total: 1, page: 1, totalPages: 1 },
    });

    const { unmount } = renderPage(<TeamMembersPage />);
    await waitFor(() => {
      expect(screen.getByText('Dev Sam')).toBeInTheDocument();
    });
    unmount();

    renderPage(<ProfilePage />);
    expect(screen.getByDisplayValue('Madhan Admin')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save profile/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /update password/i })).toBeInTheDocument();
  });

  it('renders TaskDetailsPage and BugDetailsPage with metadata and actions', async () => {
    projectApi.getAll.mockResolvedValue({ data: { projects: [] } });
    userApi.getAll.mockResolvedValue({ data: { users: [] } });
    taskApi.getById
      .mockResolvedValueOnce({
        data: {
          task: {
            _id: 't10',
            title: 'Deploy Redis Cache',
            description: 'Configure cluster failover',
            priority: 'High',
            status: 'In Progress',
            project: { _id: 'p1', name: 'Infra', manager: 'u1' },
            createdBy: { name: 'Madhan Admin' },
            createdAt: '2026-12-01T10:00:00Z',
          },
          comments: [{ _id: 'c1', content: 'Testing failover now', author: { name: 'Dev', role: 'Developer' }, createdAt: '2026-12-02T10:00:00Z' }],
          activities: [{ _id: 'a1', description: 'Task created', createdAt: '2026-12-01T10:00:00Z' }],
        },
      })
      .mockResolvedValueOnce({
        data: {
          task: {
            _id: 't10',
            title: 'Deploy Redis Cache',
            description: 'Configure cluster failover',
            priority: 'High',
            status: 'In Progress',
            project: { _id: 'p1', name: 'Infra', manager: 'u1' },
            createdBy: { name: 'Madhan Admin' },
            createdAt: '2026-12-01T10:00:00Z',
          },
          comments: [
            { _id: 'c1', content: 'Testing failover now', author: { name: 'Dev', role: 'Developer' }, createdAt: '2026-12-02T10:00:00Z' },
            { _id: 'c2', content: 'Verified latency under load', author: { name: 'Madhan Admin', role: 'Admin' }, createdAt: '2026-12-02T12:00:00Z' },
          ],
          activities: [{ _id: 'a2', description: 'Madhan Admin commented on "Deploy Redis Cache"', createdAt: '2026-12-02T12:00:00Z' }],
        },
      });

    const { unmount } = renderPage(<TaskDetailsPage />);
    await waitFor(() => {
      expect(screen.getByText('Deploy Redis Cache')).toBeInTheDocument();
    });
    expect(screen.getByText('Testing failover now')).toBeInTheDocument();

    const user = userEvent.setup();
    taskApi.addComment.mockResolvedValueOnce({
      data: {
        comment: {
          _id: 'c2',
          content: 'Verified latency under load',
          author: { name: 'Madhan Admin', role: 'Admin' },
          createdAt: '2026-12-02T12:00:00Z',
        },
      },
    });
    await user.type(screen.getByLabelText(/add a comment/i), 'Verified latency under load');
    await user.click(screen.getByRole('button', { name: /post comment/i }));
    await waitFor(() => {
      expect(taskApi.addComment).toHaveBeenCalledWith('t10', 'Verified latency under load');
    });
    expect(screen.getByText('Verified latency under load')).toBeInTheDocument();
    unmount();

    bugApi.getById.mockResolvedValue({
      data: {
        bug: {
          _id: 'b10',
          title: 'Token refresh race condition',
          description: 'Two parallel 401s trigger duplicate refresh calls',
          severity: 'Critical',
          status: 'Open',
          project: { _id: 'p1', name: 'Infra', manager: 'u1' },
          reportedBy: { _id: 'u1', name: 'Madhan Admin', email: 'admin@sprintdesk.dev' },
          createdAt: '2026-12-03T10:00:00Z',
          updatedAt: '2026-12-03T10:00:00Z',
        },
        activities: [{ _id: 'a2', description: 'Madhan Admin reported bug', createdAt: '2026-12-03T10:00:00Z' }],
      },
    });

    renderPage(<BugDetailsPage />);
    await waitFor(() => {
      expect(screen.getByText('Token refresh race condition')).toBeInTheDocument();
    });
    expect(screen.getByText(/Two parallel 401s/i)).toBeInTheDocument();
  });
});
