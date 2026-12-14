export const USER_ROLES = ['Admin', 'Project Manager', 'Developer'];

export const PROJECT_STATUSES = ['Planning', 'Active', 'Completed', 'On Hold'];

export const TASK_STATUSES = ['Todo', 'In Progress', 'In Review', 'Done'];

export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

export const BUG_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

export const BUG_STATUSES = ['Open', 'Investigating', 'Resolved', 'Closed'];

export const STATUS_BADGE_STYLES = {
  Planning: 'bg-slate-100 text-slate-700 border-slate-200',
  Active: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'On Hold': 'bg-amber-50 text-amber-700 border-amber-200',
  Todo: 'bg-slate-100 text-slate-700 border-slate-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  'In Review': 'bg-violet-50 text-violet-700 border-violet-200',
  Done: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Open: 'bg-rose-50 text-rose-700 border-rose-200',
  Investigating: 'bg-amber-50 text-amber-700 border-amber-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Closed: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const PRIORITY_BADGE_STYLES = {
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
  Medium: 'bg-sky-50 text-sky-700 border-sky-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const ROLE_BADGE_STYLES = {
  Admin: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Project Manager': 'bg-violet-50 text-violet-700 border-violet-200',
  Developer: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};
