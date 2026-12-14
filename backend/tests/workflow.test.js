const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_sprintdesk';

const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Task = require('../src/models/Task');
const Bug = require('../src/models/Bug');
const Comment = require('../src/models/Comment');
const Activity = require('../src/models/Activity');

const TEST_MONGO_URI =
  process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/sprintdesk_test_workflow';

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '1d' });

describe('Projects, Tasks, Bugs, Comments & RBAC Workflows', () => {
  let admin;
  let pm;
  let dev;
  let adminToken;
  let pmToken;
  let devToken;

  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
      Bug.deleteMany({}),
      Comment.deleteMany({}),
      Activity.deleteMany({}),
    ]);

    admin = await User.create({
      name: 'Admin User',
      email: 'admin@test.dev',
      password: 'Password@123',
      role: 'Admin',
    });
    pm = await User.create({
      name: 'Manager User',
      email: 'pm@test.dev',
      password: 'Password@123',
      role: 'Project Manager',
    });
    dev = await User.create({
      name: 'Dev User',
      email: 'dev@test.dev',
      password: 'Password@123',
      role: 'Developer',
    });

    adminToken = signToken(admin._id);
    pmToken = signToken(pm._id);
    devToken = signToken(dev._id);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  test('Role-based access blocks Developers from creating projects or updating user roles', async () => {
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        name: 'Unauthorized Project',
        description: 'Should fail',
        startDate: '2026-01-01',
        dueDate: '2026-02-01',
      });
    expect(projRes.status).toBe(403);

    const roleRes = await request(app)
      .patch(`/api/users/${dev._id}`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ role: 'Admin' });
    expect(roleRes.status).toBe(403);

    const selfRoleRes = await request(app)
      .patch(`/api/users/${admin._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'Developer' });
    expect(selfRoleRes.status).toBe(403);
  });

  test('PM creates project, creates task, Developer updates status & comments, and stats reflect DB state', async () => {
    const projectRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${pmToken}`)
      .send({
        name: 'SprintDesk API',
        description: 'Backend API development',
        members: [dev._id.toString()],
        startDate: '2026-01-01',
        dueDate: '2026-03-01',
        status: 'Active',
      });

    expect(projectRes.status).toBe(201);
    const projectId = projectRes.body.data.project._id;

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pmToken}`)
      .send({
        title: 'Build Kanban Status Endpoint',
        description: 'Support PATCH /api/tasks/:id/status',
        project: projectId,
        assignedTo: dev._id.toString(),
        priority: 'High',
        dueDate: '2026-02-15',
      });

    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.task._id;

    const statusRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ status: 'In Progress' });

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.task.status).toBe('In Progress');

    const dbTask = await Task.findById(taskId);
    expect(dbTask.status).toBe('In Progress');

    const commentRes = await request(app)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ content: 'Started working on validation middleware.' });

    expect(commentRes.status).toBe(201);
    expect(commentRes.body.data.comment.content).toContain('Started working');

    const bugRes = await request(app)
      .post('/api/bugs')
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        title: 'Pagination offset mismatch',
        description: 'Page 2 returns duplicate item',
        project: projectId,
        severity: 'Medium',
      });

    expect(bugRes.status).toBe(201);
    expect(bugRes.body.data.bug.status).toBe('Open');

    const statsRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${devToken}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.summary.totalProjects).toBe(1);
    expect(statsRes.body.data.summary.totalTasks).toBe(1);
    expect(statsRes.body.data.summary.pendingTasks).toBe(1);
    expect(statsRes.body.data.summary.openBugs).toBe(1);
  });

  test('Invalid request payloads and malformed IDs return 400 validation errors', async () => {
    const badTaskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pmToken}`)
      .send({
        title: 'X',
        project: 'not-a-valid-object-id',
      });

    expect(badTaskRes.status).toBe(400);
    expect(badTaskRes.body.success).toBe(false);
  });
});
