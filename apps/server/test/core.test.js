import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
process.env.RESEND_API_KEY = 'test';

const sentCodes = [];
const sentPushes = [];
vi.mock('../src/services/email.service.js', () => ({
  sendOtpEmail: vi.fn(async (email, code) => sentCodes.push({ email, code })),
}));
vi.mock('../src/services/push.service.js', () => ({
  sendExpoPush: vi.fn(async (tokens, title, body, data) => sentPushes.push({ tokens, title, body, data })),
}));

let mongod;
let app;
let User;
let Circle;
let Otp;
let Alert;
let LastLocation;
let Place;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  ({ app } = await import('../src/server.js'));
  ({ default: User } = await import('../src/models/user.model.js'));
  ({ default: Circle } = await import('../src/models/circle.model.js'));
  ({ default: Otp } = await import('../src/models/otp.model.js'));
  ({ default: Alert } = await import('../src/models/alert.model.js'));
  ({ default: LastLocation } = await import('../src/models/last-location.model.js'));
  ({ default: Place } = await import('../src/models/place.model.js'));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  sentCodes.length = 0;
  sentPushes.length = 0;
  await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})));
});

describe('notification preferences', () => {
  it('persists category settings and enforces them for join and place pushes without muting SOS', async () => {
    const owner = await registerAndVerify('owner@example.com');
    const member = await registerAndVerify('member@example.com');
    const defaults = await request(app)
      .get('/api/v1/users/me/notification-preferences')
      .set('Authorization', `Bearer ${owner.token}`)
      .expect(200);
    expect(defaults.body.data.preferences).toEqual({ placeAlerts: true, joinAlerts: true });

    const created = await request(app)
      .post('/api/v1/circles')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Family' })
      .expect(201);
    const circleId = created.body.data.circle._id;
    await request(app)
      .patch('/api/v1/users/me/notification-preferences')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ joinAlerts: false })
      .expect(200);
    await User.updateOne({ _id: owner.user._id }, { $set: { pushTokens: ['ExpoPushToken[owner]'] } });
    await User.updateOne({ _id: member.user._id }, {
      $set: {
        pushTokens: ['ExpoPushToken[member]'],
        'notificationPreferences.placeAlerts': false,
      },
    });

    await request(app)
      .post('/api/v1/circles/join')
      .set('Authorization', `Bearer ${member.token}`)
      .send({ code: created.body.data.circle.inviteCode })
      .expect(200);
    expect(sentPushes.at(-1).tokens).toEqual([]);

    await request(app)
      .post(`/api/v1/circles/${circleId}/places`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Home', latitude: 6.5, longitude: 3.3, radius: 500 })
      .expect(201);
    await request(app)
      .post('/api/v1/locations')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ latitude: 6.5001, longitude: 3.3001 })
      .expect(200);
    expect(sentPushes.at(-1).tokens).toEqual([]);

    await request(app)
      .patch('/api/v1/users/me/notification-preferences')
      .set('Authorization', `Bearer ${member.token}`)
      .send({ placeAlerts: true })
      .expect(200);
    await request(app)
      .post(`/api/v1/circles/${circleId}/places`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'School', latitude: 6.51, longitude: 3.31, radius: 500 })
      .expect(201);
    await request(app)
      .post('/api/v1/locations')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ latitude: 6.51, longitude: 3.31 })
      .expect(200);
    expect(sentPushes.some((push) => push.tokens.includes('ExpoPushToken[member]'))).toBe(true);

    await request(app)
      .patch('/api/v1/users/me/notification-preferences')
      .set('Authorization', `Bearer ${member.token}`)
      .send({ placeAlerts: false, joinAlerts: false })
      .expect(200);
    await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ circleId, latitude: 6.5, longitude: 3.3 })
      .expect(201);
    expect(sentPushes.at(-1).tokens).toEqual(['ExpoPushToken[member]']);
  });
});

async function registerAndVerify(email = 'a@example.com') {
  await request(app).post('/api/v1/auth/register').send({ name: 'Alpha', email, password: 'Password123', phone: '' }).expect(201);
  const code = sentCodes.at(-1).code;
  const verify = await request(app).post('/api/v1/auth/verify').send({ email, code }).expect(200);
  return { token: verify.body.data.token, user: await User.findOne({ email }) };
}

describe('auth', () => {
  it('registers, verifies and authenticates a user', async () => {
    const { token, user } = await registerAndVerify();
    expect(token).toBeTruthy();
    expect(user.isVerified).toBe(true);
    const me = await request(app).get('/api/v1/users/me').set('Authorization', `Bearer ${token}`).expect(200);
    expect(me.body.data.user.email).toBe('a@example.com');
  });

  it('rejects login for an unverified email', async () => {
    await request(app).post('/api/v1/auth/register').send({ name: 'Alpha', email: 'b@example.com', password: 'Password123' }).expect(201);
    await request(app).post('/api/v1/auth/login').send({ email: 'b@example.com', password: 'Password123' }).expect(403);
  });
});

describe('circles and sharing privacy', () => {
  it('blocks non-admin member management and non-members', async () => {
    const a = await registerAndVerify('a@example.com');
    const b = await registerAndVerify('b@example.com');
    const created = await request(app).post('/api/v1/circles').set('Authorization', `Bearer ${a.token}`).send({ name: 'Family' }).expect(201);
    const circleId = created.body.data.circle._id;
    await request(app).post('/api/v1/circles/join').set('Authorization', `Bearer ${b.token}`).send({ code: created.body.data.circle.inviteCode }).expect(200);
    await request(app).post(`/api/v1/circles/${circleId}/invite`).set('Authorization', `Bearer ${b.token}`).expect(403);
    await request(app).get(`/api/v1/circles/${circleId}`).set('Authorization', `Bearer ${new mongoose.Types.ObjectId()}`).expect(401);
  });

  it('never exposes paused or expired member locations', async () => {
    const a = await registerAndVerify('a@example.com');
    const created = await request(app).post('/api/v1/circles').set('Authorization', `Bearer ${a.token}`).send({ name: 'Family' }).expect(201);
    const circleId = created.body.data.circle._id;
    await request(app).patch(`/api/v1/circles/${circleId}/sharing`).set('Authorization', `Bearer ${a.token}`).send({ enabled: false, duration: 'off' }).expect(200);
    const submitted = await request(app).post('/api/v1/locations').set('Authorization', `Bearer ${a.token}`).send({ latitude: 6.5, longitude: 3.3 }).expect(200);
    expect(submitted.body.data.location).toBeNull();
    expect(await LastLocation.findOne({ user: a.user._id })).toBeNull();
    const locations = await request(app).get(`/api/v1/circles/${circleId}/locations`).set('Authorization', `Bearer ${a.token}`).expect(200);
    expect(locations.body.data.locations).toHaveLength(0);
  });

  it('removes the retained location when the last circle sharing is paused', async () => {
    const a = await registerAndVerify();
    const created = await request(app).post('/api/v1/circles').set('Authorization', `Bearer ${a.token}`).send({ name: 'Family' }).expect(201);
    const circleId = created.body.data.circle._id;
    await request(app).post('/api/v1/locations').set('Authorization', `Bearer ${a.token}`).send({ latitude: 6.5, longitude: 3.3 }).expect(200);
    expect(await LastLocation.findOne({ user: a.user._id })).not.toBeNull();
    await request(app).patch(`/api/v1/circles/${circleId}/sharing`).set('Authorization', `Bearer ${a.token}`).send({ enabled: false, duration: 'off' }).expect(200);
    expect(await LastLocation.findOne({ user: a.user._id })).toBeNull();
  });

  it('keeps location retention while another circle still shares', async () => {
    const a = await registerAndVerify();
    const first = await request(app).post('/api/v1/circles').set('Authorization', `Bearer ${a.token}`).send({ name: 'Family' }).expect(201);
    const second = await request(app).post('/api/v1/circles').set('Authorization', `Bearer ${a.token}`).send({ name: 'Friends' }).expect(201);
    await request(app).post('/api/v1/locations').set('Authorization', `Bearer ${a.token}`).send({ latitude: 6.5, longitude: 3.3 }).expect(200);
    await request(app).patch(`/api/v1/circles/${first.body.data.circle._id}/sharing`).set('Authorization', `Bearer ${a.token}`).send({ enabled: false, duration: 'off' }).expect(200);
    expect(await LastLocation.findOne({ user: a.user._id })).not.toBeNull();
    await request(app).patch(`/api/v1/circles/${second.body.data.circle._id}/sharing`).set('Authorization', `Bearer ${a.token}`).send({ enabled: false, duration: 'off' }).expect(200);
    expect(await LastLocation.findOne({ user: a.user._id })).toBeNull();
  });

  it('does not evaluate place alerts from paused location samples', async () => {
    const a = await registerAndVerify();
    const created = await request(app).post('/api/v1/circles').set('Authorization', `Bearer ${a.token}`).send({ name: 'Family' }).expect(201);
    const circleId = created.body.data.circle._id;
    await request(app).post(`/api/v1/circles/${circleId}/places`).set('Authorization', `Bearer ${a.token}`).send({
      name: 'Home', latitude: 6.5, longitude: 3.3, radius: 500, arrival: true, departure: true,
    }).expect(201);
    await request(app).patch(`/api/v1/circles/${circleId}/sharing`).set('Authorization', `Bearer ${a.token}`).send({ enabled: false, duration: 'off' }).expect(200);
    await request(app).post('/api/v1/locations').set('Authorization', `Bearer ${a.token}`).send({ latitude: 6.5001, longitude: 3.3001 }).expect(200);
    expect(await Alert.countDocuments({ type: { $in: ['arrive', 'leave'] } })).toBe(0);
  });
});

describe('geofences, SOS and deletion', () => {
  it('creates an arrival alert inside a place', async () => {
    const a = await registerAndVerify('a@example.com');
    const created = await request(app).post('/api/v1/circles').set('Authorization', `Bearer ${a.token}`).send({ name: 'Family' }).expect(201);
    const circleId = created.body.data.circle._id;
    await request(app).post(`/api/v1/circles/${circleId}/places`).set('Authorization', `Bearer ${a.token}`).send({
      name: 'Home', latitude: 6.5, longitude: 3.3, radius: 500, arrival: true, departure: true,
    }).expect(201);
    await request(app).post('/api/v1/locations').set('Authorization', `Bearer ${a.token}`).send({ latitude: 6.5001, longitude: 3.3001 }).expect(200);
    expect(await Alert.countDocuments({ type: 'arrive' })).toBe(1);
  });

  it('creates and resolves SOS', async () => {
    const a = await registerAndVerify('a@example.com');
    const created = await request(app).post('/api/v1/circles').set('Authorization', `Bearer ${a.token}`).send({ name: 'Family' }).expect(201);
    const circleId = created.body.data.circle._id;
    await request(app).patch(`/api/v1/circles/${circleId}/sharing`).set('Authorization', `Bearer ${a.token}`).send({ enabled: false, duration: 'off' }).expect(200);
    const sos = await request(app).post('/api/v1/sos').set('Authorization', `Bearer ${a.token}`).send({ circleId, latitude: 6.5, longitude: 3.3 }).expect(201);
    const activeLocations = await request(app).get(`/api/v1/circles/${circleId}/locations`).set('Authorization', `Bearer ${a.token}`).expect(200);
    expect(activeLocations.body.data.locations).toHaveLength(1);
    expect(activeLocations.body.data.locations[0].latitude).toBe(6.5);
    await request(app).post('/api/v1/locations').set('Authorization', `Bearer ${a.token}`).send({ latitude: 6.51, longitude: 3.31 }).expect(200);
    const movedSos = await Alert.findById(sos.body.data.alert._id);
    expect(movedSos.location.coordinates).toEqual([3.31, 6.51]);
    await request(app).patch(`/api/v1/sos/${sos.body.data.alert._id}/resolve`).set('Authorization', `Bearer ${a.token}`).expect(200);
    expect((await Alert.findById(sos.body.data.alert._id)).status).toBe('resolved');
    const resolvedLocations = await request(app).get(`/api/v1/circles/${circleId}/locations`).set('Authorization', `Bearer ${a.token}`).expect(200);
    expect(resolvedLocations.body.data.locations).toHaveLength(0);
  });

  it('deletes account only with correct password', async () => {
    const a = await registerAndVerify('a@example.com');
    await request(app).delete('/api/v1/users/me').set('Authorization', `Bearer ${a.token}`).send({ password: 'wrong' }).expect(401);
    await request(app).delete('/api/v1/users/me').set('Authorization', `Bearer ${a.token}`).send({ password: 'Password123' }).expect(200);
    expect(await User.findById(a.user.id)).toBeNull();
  });

  it('deletes place and alert data when account deletion empties a circle', async () => {
    const a = await registerAndVerify();
    const created = await request(app).post('/api/v1/circles').set('Authorization', `Bearer ${a.token}`).send({ name: 'Family' }).expect(201);
    const circleId = created.body.data.circle._id;
    await request(app).post(`/api/v1/circles/${circleId}/places`).set('Authorization', `Bearer ${a.token}`).send({
      name: 'Home', latitude: 6.5, longitude: 3.3, radius: 500,
    }).expect(201);
    await Alert.create({ circle: circleId, user: a.user._id, type: 'join', expiresAt: new Date(Date.now() + 60_000) });
    await request(app).delete('/api/v1/users/me').set('Authorization', `Bearer ${a.token}`).send({ password: 'Password123' }).expect(200);
    expect(await Place.countDocuments({ circle: circleId })).toBe(0);
    expect(await Alert.countDocuments({ circle: circleId })).toBe(0);
  });
});
