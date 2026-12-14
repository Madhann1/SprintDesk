const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_sprintdesk';

const app = require('../src/app');
const User = require('../src/models/User');

const TEST_MONGO_URI =
  process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/sprintdesk_test_auth';

describe('Authentication & Security API', () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  test('POST /api/auth/register registers a new user with hashed password and Developer role', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alex Developer',
      email: 'alex@sprintdesk.test',
      password: 'Password@123',
      role: 'Admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('alex@sprintdesk.test');
    expect(res.body.data.user.role).toBe('Developer');
    expect(res.body.data.user.password).toBeUndefined();

    const dbUser = await User.findOne({ email: 'alex@sprintdesk.test' }).select('+password');
    expect(dbUser.password).not.toBe('Password@123');
  });

  test('POST /api/auth/register rejects duplicate email with 409', async () => {
    await User.create({
      name: 'Existing User',
      email: 'dup@sprintdesk.test',
      password: 'Password@123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Another User',
      email: 'dup@sprintdesk.test',
      password: 'Password@123',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/auth/register rejects invalid inputs with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/auth/login succeeds with valid credentials', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@sprintdesk.test',
      password: 'Password@123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'login@sprintdesk.test',
      password: 'Password@123',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('login@sprintdesk.test');
  });

  test('POST /api/auth/login rejects invalid password with 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'wrongpass@sprintdesk.test',
      password: 'Password@123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'wrongpass@sprintdesk.test',
      password: 'WrongPassword',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/auth/me rejects missing, invalid, and expired tokens with 401', async () => {
    const noTokenRes = await request(app).get('/api/auth/me');
    expect(noTokenRes.status).toBe(401);

    const badTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badTokenRes.status).toBe(401);

    const expiredToken = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString() },
      process.env.JWT_SECRET,
      { expiresIn: '-1s' }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
  });
});
