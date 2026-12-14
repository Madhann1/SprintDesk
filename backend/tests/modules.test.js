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
  process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/sprintdesk_test_modules';

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '1d' });

describe('Complete Project, Task & Bug Management Modules', () => {
  let admin;
  let pm1;
  let pm2;
  let dev1;
  let dev2;
  let adminToken;
  let pm1Token;
  let pm2Token;
  let dev1Token;
  let dev2Token;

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
      email: 'admin@mod.dev',
      password: 'Password@123',
      role: 'Admin',
    });
    pm1 = await User.create({
      name: 'PM One',
      email: 'pm1@mod.dev',
      password: 'Password@123',
      role: 'Project Manager',
    });
    pm2 = await User.create({
      name: 'PM Two',
      email: 'pm2@mod.dev',
      password: 'Password@123',
      role: 'Project Manager',
    });
    dev1 = await User.create({
      name: 'Dev One',
      email: 'dev1@mod.dev',
      password: 'Password@123',
      role: 'Developer',
    });
    dev2 = await User.create({
      name: 'Dev Two',
      email: 'dev2@mod.dev',
      password: 'Password@123',
      role: 'Developer',
    });

    adminToken = signToken(admin._id);
    pm1Token = signToken(pm1._id);
    pm2Token = signToken(pm2._id);
    dev1Token = signToken(dev1._id);
    dev2Token = signToken(dev2._id);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  test('Project CRUD, search/filter/pagination, permissions, and cascade deletion', async () => {
    // Create two projects
    const p1Res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({
        name: 'Alpha Platform',
        description: 'Cloud billing service',
        members: [dev1._id.toString()],
        startDate: '2026-01-01',
        dueDate: '2026-06-01',
        status: 'Active',
      });
    expect(p1Res.status).toBe(201);
    const p1Id = p1Res.body.data.project._id;

    const p2Res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Beta Analytics',
        description: 'Telemetry pipeline',
        manager: pm1._id.toString(),
        members: [dev1._id.toString()],
        startDate: '2026-02-01',
        dueDate: '2026-07-01',
        status: 'Planning',
      });
    expect(p2Res.status).toBe(201);

    // Search + Filter + Pagination
    const listRes = await request(app)
      .get('/api/projects?search=Alpha&status=Active&page=1&limit=1')
      .set('Authorization', `Bearer ${dev1Token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.projects).toHaveLength(1);
    expect(listRes.body.data.projects[0].name).toBe('Alpha Platform');
    expect(listRes.body.meta.total).toBe(1);

    // Non-member Dev2 cannot view Alpha Platform
    const forbiddenView = await request(app)
      .get(`/api/projects/${p1Id}`)
      .set('Authorization', `Bearer ${dev2Token}`);
    expect(forbiddenView.status).toBe(403);

    // Non-managing PM2 cannot update Alpha Platform
    const forbiddenUpdate = await request(app)
      .patch(`/api/projects/${p1Id}`)
      .set('Authorization', `Bearer ${pm2Token}`)
      .send({ status: 'Completed' });
    expect(forbiddenUpdate.status).toBe(403);

    // Managing PM1 updates via PATCH
    const updateRes = await request(app)
      .patch(`/api/projects/${p1Id}`)
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({ status: 'Completed' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.project.status).toBe('Completed');

    // Create task, comment, and bug under p1 to test cascade deletion
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({ title: 'Cleanup Task', project: p1Id, assignedTo: dev1._id.toString() });
    const taskId = taskRes.body.data.task._id;

    await request(app)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${dev1Token}`)
      .send({ content: 'Will be cascade deleted' });

    await request(app)
      .post('/api/bugs')
      .set('Authorization', `Bearer ${dev1Token}`)
      .send({ title: 'Cascade Bug', description: 'Bug under p1', project: p1Id });

    // Delete project cascades tasks, comments, and bugs
    const delRes = await request(app)
      .delete(`/api/projects/${p1Id}`)
      .set('Authorization', `Bearer ${pm1Token}`);
    expect(delRes.status).toBe(200);

    expect(await Project.findById(p1Id)).toBeNull();
    expect(await Task.countDocuments({ project: p1Id })).toBe(0);
    expect(await Bug.countDocuments({ project: p1Id })).toBe(0);
    expect(await Comment.countDocuments({ task: taskId })).toBe(0);
  });

  test('Task full CRUD, filtering, status workflow, comments, and RBAC', async () => {
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({
        name: 'Task Engine',
        description: 'Task workflow project',
        members: [dev1._id.toString()],
        startDate: '2026-01-01',
        dueDate: '2026-05-01',
      });
    const projectId = projRes.body.data.project._id;

    // Developer cannot create or delete tasks
    const devCreateTask = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${dev1Token}`)
      .send({ title: 'Unauthorized Task', project: projectId });
    expect(devCreateTask.status).toBe(403);

    // PM creates task
    const t1Res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({
        title: 'Build Search Endpoint',
        description: 'Support query filtering',
        project: projectId,
        assignedTo: dev1._id.toString(),
        priority: 'Critical',
        dueDate: '2026-03-10',
      });
    expect(t1Res.status).toBe(201);
    const taskId = t1Res.body.data.task._id;

    // Filter tasks by priority, search, and myTasks
    const filterRes = await request(app)
      .get('/api/tasks?priority=Critical&search=Search&myTasks=true&page=1&limit=5')
      .set('Authorization', `Bearer ${dev1Token}`);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data.tasks).toHaveLength(1);

    // PM edits task details
    const editRes = await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({ title: 'Build Search & Filter Endpoint', priority: 'High' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.task.priority).toBe('High');

    // Developer updates status + comments
    const statusRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${dev1Token}`)
      .send({ status: 'Done' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.task.status).toBe('Done');

    await request(app)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${dev1Token}`)
      .send({ content: 'Completed and verified.' });

    const detailRes = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${dev1Token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.comments).toHaveLength(1);
    expect(detailRes.body.data.activities.length).toBeGreaterThanOrEqual(2);

    // Developer cannot delete task; PM can
    const devDelRes = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${dev1Token}`);
    expect(devDelRes.status).toBe(403);

    const pmDelRes = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${pm1Token}`);
    expect(pmDelRes.status).toBe(200);
    expect(await Task.findById(taskId)).toBeNull();
  });

  test('Bug tracking full CRUD, assignment, severity, search/filter, details, and RBAC', async () => {
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({
        name: 'Bug Portal',
        description: 'Bug tracker verification',
        members: [dev1._id.toString()],
        startDate: '2026-01-01',
        dueDate: '2026-05-01',
      });
    const projectId = projRes.body.data.project._id;

    // Non-member Dev2 cannot report a bug in this project
    const nonMemberBug = await request(app)
      .post('/api/bugs')
      .set('Authorization', `Bearer ${dev2Token}`)
      .send({
        title: 'Blocked Bug',
        description: 'Not a member',
        project: projectId,
      });
    expect(nonMemberBug.status).toBe(403);

    // Member Dev1 reports a bug
    const createBugRes = await request(app)
      .post('/api/bugs')
      .set('Authorization', `Bearer ${dev1Token}`)
      .send({
        title: 'Memory leak in worker',
        description: 'RSS grows on batch import',
        project: projectId,
        severity: 'High',
      });
    expect(createBugRes.status).toBe(201);
    const bugId = createBugRes.body.data.bug._id;

    // PM assigns Dev2 (auto-adds Dev2 to project members) and elevates severity
    const assignRes = await request(app)
      .put(`/api/bugs/${bugId}`)
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({
        assignedTo: dev2._id.toString(),
        severity: 'Critical',
        status: 'Investigating',
      });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.bug.severity).toBe('Critical');
    expect(assignRes.body.data.bug.assignedTo._id).toBe(dev2._id.toString());

    // Assigned Dev2 updates status to Resolved
    const resolveRes = await request(app)
      .patch(`/api/bugs/${bugId}/status`)
      .set('Authorization', `Bearer ${dev2Token}`)
      .send({ status: 'Resolved' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.bug.status).toBe('Resolved');

    // Filter & search bugs
    const listRes = await request(app)
      .get('/api/bugs?severity=Critical&status=Resolved&search=Memory')
      .set('Authorization', `Bearer ${dev1Token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.bugs).toHaveLength(1);

    // Bug details includes activities
    const detailRes = await request(app)
      .get(`/api/bugs/${bugId}`)
      .set('Authorization', `Bearer ${dev2Token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.bug.title).toBe('Memory leak in worker');
    expect(detailRes.body.data.activities.length).toBeGreaterThanOrEqual(2);

    // Developer cannot delete bug; PM can
    const devDelRes = await request(app)
      .delete(`/api/bugs/${bugId}`)
      .set('Authorization', `Bearer ${dev1Token}`);
    expect(devDelRes.status).toBe(403);

    const pmDelRes = await request(app)
      .delete(`/api/bugs/${bugId}`)
      .set('Authorization', `Bearer ${pm1Token}`);
    expect(pmDelRes.status).toBe(200);
    expect(await Bug.findById(bugId)).toBeNull();
  });

  test('Task comments, full activity history (creation, assignment, status, comments), and dashboard analytics', async () => {
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({
        name: 'Analytics Core',
        description: 'Dashboard and activity tracking',
        members: [dev1._id.toString()],
        startDate: '2026-01-01',
        dueDate: '2026-12-30',
        status: 'Active',
      });
    const projectId = projRes.body.data.project._id;

    // 1. Create overdue done task and active assigned task
    const doneTaskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({
        title: 'Done Task',
        project: projectId,
        assignedTo: dev1._id.toString(),
        status: 'Done',
        dueDate: '2025-01-01',
      });
    expect(doneTaskRes.status).toBe(201);

    const activeTaskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({
        title: 'Overdue Active Task',
        project: projectId,
        assignedTo: dev1._id.toString(),
        priority: 'High',
        dueDate: '2025-05-01',
      });
    expect(activeTaskRes.status).toBe(201);
    const activeTaskId = activeTaskRes.body.data.task._id;

    // 2. Reassign active task to dev2 -> logs TASK_ASSIGNED
    const reassignRes = await request(app)
      .put(`/api/tasks/${activeTaskId}`)
      .set('Authorization', `Bearer ${pm1Token}`)
      .send({ assignedTo: dev2._id.toString() });
    expect(reassignRes.status).toBe(200);

    // 3. Status update by dev2 -> logs TASK_STATUS_UPDATED
    const statusRes = await request(app)
      .patch(`/api/tasks/${activeTaskId}/status`)
      .set('Authorization', `Bearer ${dev2Token}`)
      .send({ status: 'In Review' });
    expect(statusRes.status).toBe(200);

    // 4. Unauthorized user (pm2 not in project) blocked from commenting or viewing comments
    const unauthCommentRes = await request(app)
      .post(`/api/tasks/${activeTaskId}/comments`)
      .set('Authorization', `Bearer ${pm2Token}`)
      .send({ content: 'Should be blocked' });
    expect(unauthCommentRes.status).toBe(403);

    // 5. Dev2 adds comment -> stored in MongoDB & logged in Activity
    const commentRes = await request(app)
      .post(`/api/tasks/${activeTaskId}/comments`)
      .set('Authorization', `Bearer ${dev2Token}`)
      .send({ content: 'Ready for code review' });
    expect(commentRes.status).toBe(201);

    const commentsListRes = await request(app)
      .get(`/api/tasks/${activeTaskId}/comments`)
      .set('Authorization', `Bearer ${dev1Token}`);
    expect(commentsListRes.status).toBe(200);
    expect(commentsListRes.body.data.comments).toHaveLength(1);
    expect(commentsListRes.body.data.comments[0].content).toBe('Ready for code review');

    const taskActivities = await Activity.find({ task: activeTaskId }).lean();
    const actions = taskActivities.map((a) => a.action);
    expect(actions).toContain('TASK_CREATED');
    expect(actions).toContain('TASK_ASSIGNED');
    expect(actions).toContain('TASK_STATUS_UPDATED');
    expect(actions).toContain('COMMENT_ADDED');

    // 6. Verify Dashboard stats & recent activity reflect real MongoDB state
    const statsRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${pm1Token}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.summary).toEqual({
      totalProjects: 1,
      activeProjects: 1,
      totalTasks: 2,
      completedTasks: 1,
      pendingTasks: 1,
      overdueTasks: 1,
      openBugs: 0,
    });
    expect(statsRes.body.data.projectProgress[0].progress).toBe(50);
    expect(statsRes.body.data.upcomingDeadlines).toHaveLength(1);
    expect(statsRes.body.data.upcomingDeadlines[0].isOverdue).toBe(true);

    const activityRes = await request(app)
      .get('/api/dashboard/activity?limit=10')
      .set('Authorization', `Bearer ${pm1Token}`);
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.data.activities.length).toBeGreaterThanOrEqual(4);

    // 7. Special regex characters in search should not crash with 500
    const regexSearchRes = await request(app)
      .get('/api/tasks?search=test([a+b]')
      .set('Authorization', `Bearer ${pm1Token}`);
    expect(regexSearchRes.status).toBe(200);
    expect(regexSearchRes.body.data.tasks).toEqual([]);
  });
});
