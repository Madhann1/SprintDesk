import React, { useState } from 'react';
import { Briefcase, KeyRound, Mail, User } from 'lucide-react';
import { authApi } from '../api/authApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/formatDate';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import { Button, FormInput } from '../components/common/FormFields';

export default function ProfilePage() {
  const { user, updateUserSession } = useAuth();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    jobTitle: user?.jobTitle || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim() || profileForm.name.trim().length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await authApi.updateProfile({
        name: profileForm.name.trim(),
        jobTitle: profileForm.jobTitle.trim(),
      });
      updateUserSession(res.data.user);
      toast.success('Profile details updated.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!passwordForm.currentPassword) {
      nextErrors.currentPassword = 'Current password is required.';
    }
    if (!passwordForm.newPassword || passwordForm.newPassword.length < 6) {
      nextErrors.newPassword = 'New password must be at least 6 characters.';
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    setPasswordErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSavingPassword(true);
    try {
      await authApi.updateProfile({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to change password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={user?.name} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">{user?.name}</h2>
              <Badge label={user?.role || 'Developer'} variant="role" />
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <Mail className="h-4 w-4 text-slate-400" />
              {user?.email}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Member since {formatDate(user?.createdAt)}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Personal Information" subtitle="Update your display name and job title">
          <form onSubmit={handleProfileSave} className="space-y-4">
            <FormInput
              label="Full name"
              icon={User}
              value={profileForm.name}
              onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
            />
            <FormInput
              label="Email address"
              icon={Mail}
              value={user?.email || ''}
              disabled
              hint="Email addresses are managed by your workspace administrator."
            />
            <FormInput
              label="Job title"
              icon={Briefcase}
              placeholder="e.g., Full-Stack Engineer"
              value={profileForm.jobTitle}
              onChange={(e) => setProfileForm((p) => ({ ...p, jobTitle: e.target.value }))}
            />
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={savingProfile}>
                Save Profile
              </Button>
            </div>
          </form>
        </Card>

        <Card title="Security & Password" subtitle="Update your SprintDesk account password">
          <form onSubmit={handlePasswordSave} className="space-y-4">
            <FormInput
              label="Current password"
              type="password"
              icon={KeyRound}
              value={passwordForm.currentPassword}
              onChange={(e) => {
                setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }));
                setPasswordErrors((err) => ({ ...err, currentPassword: '' }));
              }}
              error={passwordErrors.currentPassword}
            />
            <FormInput
              label="New password"
              type="password"
              icon={KeyRound}
              placeholder="Minimum 6 characters"
              value={passwordForm.newPassword}
              onChange={(e) => {
                setPasswordForm((p) => ({ ...p, newPassword: e.target.value }));
                setPasswordErrors((err) => ({ ...err, newPassword: '' }));
              }}
              error={passwordErrors.newPassword}
            />
            <FormInput
              label="Confirm new password"
              type="password"
              icon={KeyRound}
              value={passwordForm.confirmPassword}
              onChange={(e) => {
                setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }));
                setPasswordErrors((err) => ({ ...err, confirmPassword: '' }));
              }}
              error={passwordErrors.confirmPassword}
            />
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={savingPassword}>
                Update Password
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
