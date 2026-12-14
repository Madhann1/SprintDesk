import React, { useCallback, useEffect, useState } from 'react';
import { Search, Shield, UserCheck, UserX } from 'lucide-react';
import { userApi } from '../api/userApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { USER_ROLES } from '../utils/constants';
import { formatDate } from '../utils/formatDate';
import { Badge } from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import DataTable from '../components/common/DataTable';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { FormInput, FormSelect } from '../components/common/FormFields';

export default function TeamMembersPage() {
  const { user: currentUser, isAdmin } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [statusTarget, setStatusTarget] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [filters, setFilters] = useState({
    search: '',
    role: '',
    isActive: '',
    page: 1,
  });

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await userApi.getAll({
        search: filters.search || undefined,
        role: filters.role || undefined,
        isActive: filters.isActive || undefined,
        page: filters.page,
        limit: 15,
      });
      setUsers(res.data?.users || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load team members.'));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleRoleChange = async (member, nextRole) => {
    if (member.role === nextRole) return;
    try {
      await userApi.update(member._id, { role: nextRole });
      setUsers((prev) =>
        prev.map((u) => (u._id === member._id ? { ...u, role: nextRole } : u))
      );
      toast.success(`Updated ${member.name}'s role to ${nextRole}.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update user role.'));
    }
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    setUpdatingStatus(true);
    const nextActive = !statusTarget.isActive;
    try {
      await userApi.updateStatus(statusTarget._id, nextActive);
      setUsers((prev) =>
        prev.map((u) => (u._id === statusTarget._id ? { ...u, isActive: nextActive } : u))
      );
      toast.success(
        `${statusTarget.name} has been ${nextActive ? 'activated' : 'deactivated'}.`
      );
      setStatusTarget(null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update account status.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Member',
      render: (member) => (
        <div className="flex items-center gap-3">
          <Avatar name={member.name} size="md" />
          <div>
            <p className="font-semibold text-slate-900">
              {member.name}
              {member._id === currentUser?._id && (
                <span className="ml-2 text-xs font-medium text-indigo-600">(You)</span>
              )}
            </p>
            <p className="text-xs text-slate-500">{member.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'jobTitle',
      label: 'Job Title',
      render: (member) => (
        <span className="text-slate-700">{member.jobTitle || '—'}</span>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (member) =>
        isAdmin && member._id !== currentUser?._id ? (
          <select
            value={member.role}
            onChange={(e) => handleRoleChange(member, e.target.value)}
            aria-label={`Change role for ${member.name}`}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        ) : (
          <Badge label={member.role} variant="role" />
        ),
    },
    {
      key: 'isActive',
      label: 'Status',
      render: (member) => (
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
            member.isActive
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-slate-100 text-slate-500'
          }`}
        >
          {member.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Joined',
      render: (member) => <span className="text-slate-500">{formatDate(member.createdAt)}</span>,
    },
    {
      key: 'actions',
      label: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (member) =>
        isAdmin && member._id !== currentUser?._id ? (
          <button
            type="button"
            onClick={() => setStatusTarget(member)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              member.isActive
                ? 'text-rose-600 hover:bg-rose-50'
                : 'text-emerald-600 hover:bg-emerald-50'
            }`}
          >
            {member.isActive ? (
              <>
                <UserX className="h-3.5 w-3.5" />
                Deactivate
              </>
            ) : (
              <>
                <UserCheck className="h-3.5 w-3.5" />
                Activate
              </>
            )}
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Team Members</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            View workspace members, assign roles, and manage account access.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700">
          <Shield className="h-4 w-4" />
          {isAdmin ? 'Admin Controls Enabled' : 'Read-Only Directory (PM)'}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
        <FormInput
          placeholder="Search name, email, or title..."
          icon={Search}
          value={filters.search}
          onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
        />
        <FormSelect
          placeholder="All roles"
          options={USER_ROLES}
          value={filters.role}
          onChange={(e) => setFilters((p) => ({ ...p, role: e.target.value, page: 1 }))}
        />
        <FormSelect
          placeholder="All statuses"
          options={[
            { value: 'true', label: 'Active' },
            { value: 'false', label: 'Inactive' },
          ]}
          value={filters.isActive}
          onChange={(e) => setFilters((p) => ({ ...p, isActive: e.target.value, page: 1 }))}
        />
      </div>

      <DataTable
        columns={columns}
        data={users}
        loading={loading}
        pagination={meta}
        onPageChange={(nextPage) => setFilters((p) => ({ ...p, page: nextPage }))}
        emptyTitle="No team members found"
        emptyDescription="Adjust your search or role filters to find users."
      />

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleToggleStatus}
        loading={updatingStatus}
        danger={Boolean(statusTarget?.isActive)}
        title={statusTarget?.isActive ? 'Deactivate Account' : 'Activate Account'}
        message={
          statusTarget?.isActive
            ? `Deactivate ${statusTarget?.name}'s account? They will no longer be able to sign in.`
            : `Re-activate ${statusTarget?.name}'s account and restore workspace access?`
        }
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
