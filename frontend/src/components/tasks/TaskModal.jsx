import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import { Button, FormInput, FormSelect, FormTextarea } from '../common/FormFields';
import { TASK_PRIORITIES, TASK_STATUSES } from '../../utils/constants';
import { toInputDate } from '../../utils/formatDate';
import { taskApi } from '../../api/taskApi';
import { extractErrorMessage } from '../../api/axiosInstance';
import { useToast } from '../../context/ToastContext';

export default function TaskModal({
  isOpen,
  onClose,
  onSaved,
  projects = [],
  users = [],
  defaultProjectId = '',
  task = null,
}) {
  const toast = useToast();
  const isEditing = Boolean(task);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    project: defaultProjectId || '',
    assignedTo: '',
    priority: 'Medium',
    status: 'Todo',
    dueDate: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (task) {
      setFormData({
        title: task.title || '',
        description: task.description || '',
        project: task.project?._id || task.project || defaultProjectId || '',
        assignedTo: task.assignedTo?._id || task.assignedTo || '',
        priority: task.priority || 'Medium',
        status: task.status || 'Todo',
        dueDate: toInputDate(task.dueDate),
      });
    } else {
      setFormData({
        title: '',
        description: '',
        project: defaultProjectId || projects[0]?._id || '',
        assignedTo: '',
        priority: 'Medium',
        status: 'Todo',
        dueDate: '',
      });
    }
    setErrors({});
  }, [isOpen, task, defaultProjectId, projects]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!formData.title.trim() || formData.title.trim().length < 2) {
      next.title = 'Task title must be at least 2 characters.';
    }
    if (!isEditing && !formData.project) {
      next.project = 'Please select a project.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        assignedTo: formData.assignedTo || null,
        priority: formData.priority,
        status: formData.status,
        dueDate: formData.dueDate || null,
      };
      if (!isEditing) {
        payload.project = formData.project;
      }

      const res = isEditing
        ? await taskApi.update(task._id, payload)
        : await taskApi.create(payload);

      toast.success(isEditing ? 'Task updated successfully.' : 'Task created successfully.');
      onSaved(res.data.task);
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save task.'));
    } finally {
      setSubmitting(false);
    }
  };

  const projectOptions = projects.map((p) => ({ value: p._id, label: p.name }));
  const assigneeOptions = users.map((u) => ({
    value: u._id,
    label: `${u.name} (${u.role})`,
  }));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Task' : 'Create New Task'}
      subtitle={isEditing ? 'Update task details, assignee, or priority.' : 'Assign work to a project and team member.'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormInput
          label="Task title"
          name="title"
          placeholder="e.g., Implement OAuth callback validation"
          value={formData.title}
          onChange={handleChange}
          error={errors.title}
        />

        <FormTextarea
          label="Description"
          name="description"
          rows={3}
          placeholder="Outline acceptance criteria, links, or technical notes..."
          value={formData.description}
          onChange={handleChange}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {!isEditing && (
            <FormSelect
              label="Project"
              name="project"
              placeholder="Select project"
              options={projectOptions}
              value={formData.project}
              onChange={handleChange}
              error={errors.project}
            />
          )}

          <FormSelect
            label="Assignee"
            name="assignedTo"
            placeholder="Unassigned"
            options={assigneeOptions}
            value={formData.assignedTo}
            onChange={handleChange}
          />

          <FormSelect
            label="Priority"
            name="priority"
            options={TASK_PRIORITIES}
            value={formData.priority}
            onChange={handleChange}
          />

          <FormSelect
            label="Status"
            name="status"
            options={TASK_STATUSES}
            value={formData.status}
            onChange={handleChange}
          />

          <FormInput
            label="Due date"
            name="dueDate"
            type="date"
            value={formData.dueDate}
            onChange={handleChange}
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
