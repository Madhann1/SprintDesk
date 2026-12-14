require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Task = require('../src/models/Task');
const Bug = require('../src/models/Bug');
const Comment = require('../src/models/Comment');
const Activity = require('../src/models/Activity');

const daysFromNow = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
};

const upsertUser = async (userData) => {
  let user = await User.findOne({ email: userData.email });
  if (!user) {
    user = await User.create(userData);
  }
  return user;
};

const seedDatabase = async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed script is restricted to development/testing environments.');
  }

  await connectDB();

  const admin = await upsertUser({
    name: 'Aarav Mehta',
    email: 'admin@sprintdesk.dev',
    password: 'Password@123',
    role: 'Admin',
    jobTitle: 'Engineering Director',
  });

  const pm = await upsertUser({
    name: 'Priya Nair',
    email: 'pm@sprintdesk.dev',
    password: 'Password@123',
    role: 'Project Manager',
    jobTitle: 'Technical Project Manager',
  });

  const dev1 = await upsertUser({
    name: 'Rohan Sharma',
    email: 'dev1@sprintdesk.dev',
    password: 'Password@123',
    role: 'Developer',
    jobTitle: 'Full-Stack Developer',
  });

  const dev2 = await upsertUser({
    name: 'Elena Kapoor',
    email: 'dev2@sprintdesk.dev',
    password: 'Password@123',
    role: 'Developer',
    jobTitle: 'Backend Engineer',
  });

  let project1 = await Project.findOne({ name: 'Cloud Billing Engine' });
  if (!project1) {
    project1 = await Project.create({
      name: 'Cloud Billing Engine',
      description:
        'Usage metering, invoice generation, and payment webhook pipeline for cloud tenants.',
      manager: pm._id,
      members: [pm._id, dev1._id, dev2._id],
      startDate: daysFromNow(-14),
      dueDate: daysFromNow(30),
      status: 'Active',
      createdBy: admin._id,
    });
  }

  let project2 = await Project.findOne({ name: 'Developer Portal v2' });
  if (!project2) {
    project2 = await Project.create({
      name: 'Developer Portal v2',
      description:
        'Self-service API key management, usage analytics dashboard, and interactive documentation.',
      manager: pm._id,
      members: [pm._id, dev1._id, dev2._id],
      startDate: daysFromNow(-7),
      dueDate: daysFromNow(45),
      status: 'Active',
      createdBy: admin._id,
    });
  }

  const sampleTasks = [
    {
      title: 'Implement JWT refresh & role guard middleware',
      description: 'Add token expiry handling and RBAC checks on protected billing endpoints.',
      project: project1._id,
      assignedTo: dev1._id,
      createdBy: pm._id,
      updatedBy: dev1._id,
      priority: 'Critical',
      status: 'Done',
      dueDate: daysFromNow(-2),
    },
    {
      title: 'Build usage aggregation cron worker',
      description: 'Aggregate hourly compute and storage metrics per organization into billing records.',
      project: project1._id,
      assignedTo: dev2._id,
      createdBy: pm._id,
      updatedBy: pm._id,
      priority: 'High',
      status: 'In Progress',
      dueDate: daysFromNow(4),
    },
    {
      title: 'Design invoice PDF export template',
      description: 'Create clean itemized PDF layout with tax breakdown and tenant metadata.',
      project: project1._id,
      assignedTo: dev1._id,
      createdBy: pm._id,
      updatedBy: pm._id,
      priority: 'Medium',
      status: 'In Review',
      dueDate: daysFromNow(2),
    },
    {
      title: 'Integrate Stripe webhook signature verification',
      description: 'Verify incoming webhook events and update invoice payment state idempotently.',
      project: project1._id,
      assignedTo: dev2._id,
      createdBy: pm._id,
      updatedBy: pm._id,
      priority: 'High',
      status: 'Todo',
      dueDate: daysFromNow(-1),
    },
    {
      title: 'Create API key scoping & revocation UI',
      description: 'Allow developers to create read/write scoped API keys with instant revocation.',
      project: project2._id,
      assignedTo: dev1._id,
      createdBy: pm._id,
      updatedBy: pm._id,
      priority: 'High',
      status: 'In Progress',
      dueDate: daysFromNow(6),
    },
    {
      title: 'Add latency & error rate charts',
      description: 'Display 7-day request volume and 5xx rate visualizations using Recharts.',
      project: project2._id,
      assignedTo: dev2._id,
      createdBy: pm._id,
      updatedBy: pm._id,
      priority: 'Medium',
      status: 'Todo',
      dueDate: daysFromNow(10),
    },
    {
      title: 'Write OpenAPI schema validation tests',
      description: 'Automate request/response validation tests for public developer endpoints.',
      project: project2._id,
      assignedTo: dev1._id,
      createdBy: pm._id,
      updatedBy: dev1._id,
      priority: 'Low',
      status: 'Done',
      dueDate: daysFromNow(-4),
    },
  ];

  const createdTasks = [];
  for (const taskData of sampleTasks) {
    let task = await Task.findOne({ title: taskData.title, project: taskData.project });
    if (!task) {
      task = await Task.create(taskData);
    }
    createdTasks.push(task);
  }

  const sampleBugs = [
    {
      title: 'Invoice total rounds down fractional cents',
      description: 'When metering sub-cent compute seconds, line item sum differs by $0.01 from total.',
      project: project1._id,
      reportedBy: dev1._id,
      assignedTo: dev2._id,
      severity: 'High',
      status: 'Investigating',
    },
    {
      title: 'API key copy button fails on Safari',
      description: 'Navigator clipboard call throws permission error when triggered inside modal.',
      project: project2._id,
      reportedBy: dev2._id,
      assignedTo: dev1._id,
      severity: 'Medium',
      status: 'Open',
    },
    {
      title: 'Webhook retry queue stalls on 504 timeout',
      description: 'Dead-letter fallback was skipped when upstream gateway timed out after 30s.',
      project: project1._id,
      reportedBy: pm._id,
      assignedTo: dev2._id,
      severity: 'Critical',
      status: 'Resolved',
    },
  ];

  for (const bugData of sampleBugs) {
    const exists = await Bug.findOne({ title: bugData.title, project: bugData.project });
    if (!exists) {
      await Bug.create(bugData);
    }
  }

  const commentCount = await Comment.countDocuments();
  if (commentCount === 0 && createdTasks.length > 1) {
    await Comment.create([
      {
        task: createdTasks[1]._id,
        author: pm._id,
        content: 'Please ensure hourly buckets align to UTC midnight to avoid timezone drift.',
      },
      {
        task: createdTasks[1]._id,
        author: dev2._id,
        content: 'Confirmed. Switched the aggregation pipeline to UTC truncation and added unit coverage.',
      },
    ]);
  }

  const activityCount = await Activity.countDocuments();
  if (activityCount === 0 && createdTasks.length > 0) {
    await Activity.create([
      {
        user: admin._id,
        action: 'PROJECT_CREATED',
        entityType: 'Project',
        entityId: project1._id,
        project: project1._id,
        description: `${admin.name} created project "${project1.name}"`,
      },
      {
        user: pm._id,
        action: 'TASK_CREATED',
        entityType: 'Task',
        entityId: createdTasks[1]._id,
        project: project1._id,
        task: createdTasks[1]._id,
        description: `${pm.name} created task "${createdTasks[1].title}"`,
      },
      {
        user: dev1._id,
        action: 'TASK_STATUS_UPDATED',
        entityType: 'Task',
        entityId: createdTasks[0]._id,
        project: project1._id,
        task: createdTasks[0]._id,
        description: `${dev1.name} moved task "${createdTasks[0].title}" from In Review to Done`,
      },
      {
        user: dev2._id,
        action: 'COMMENT_ADDED',
        entityType: 'Comment',
        entityId: createdTasks[1]._id,
        project: project1._id,
        task: createdTasks[1]._id,
        description: `${dev2.name} commented on "${createdTasks[1].title}"`,
      },
    ]);
  }

  console.log('SprintDesk demo seed completed successfully.');
};

if (require.main === module) {
  seedDatabase()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seed error:', err);
      await mongoose.disconnect();
      process.exit(1);
    });
}

module.exports = seedDatabase;
