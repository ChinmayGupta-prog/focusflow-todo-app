import test, {after, before} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {MongoMemoryServer} from 'mongodb-memory-server';
import request from 'supertest';
import {app} from '../src/app.js';

let mongo;
before(async () => {
  process.env.JWT_SECRET = 'test-secret-that-is-only-used-in-the-test-suite';
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});
after(async () => {await mongoose.disconnect(); await mongo?.stop();});

test('registration, login, task lifecycle, and account isolation', async () => {
  const first = await request(app).post('/auth/register').send({email: 'ONE@example.com', password: 'password123'}).expect(201);
  assert.equal(first.body.user.email, 'one@example.com');
  assert.equal((await request(app).post('/auth/login').send({email: 'one@example.com', password: 'password123'}).expect(200)).body.user.id, first.body.user.id);
  await request(app).post('/auth/register').send({email: 'one@example.com', password: 'password123'}).expect(409);
  await request(app).post('/auth/login').send({email: 'one@example.com', password: 'wrongpass'}).expect(401);
  const second = await request(app).post('/auth/register').send({email: 'two@example.com', password: 'password123'}).expect(201);

  const body = {title: 'Ship assignment', description: 'Review final checks', scheduledAt: '2026-10-01T09:00:00.000Z', deadline: '2026-10-01T17:00:00.000Z', priority: 'high'};
  await request(app).post('/tasks').set('Authorization', `Bearer ${first.body.token}`).send({...body, deadline: '2026-09-30T17:00:00.000Z'}).expect(400);
  const created = await request(app).post('/tasks').set('Authorization', `Bearer ${first.body.token}`).send(body).expect(201);
  const id = created.body.task._id;
  assert.equal(created.body.task.completed, false);
  assert.equal((await request(app).get('/tasks').set('Authorization', `Bearer ${first.body.token}`).expect(200)).body.tasks.length, 1);
  assert.equal((await request(app).get('/tasks').set('Authorization', `Bearer ${second.body.token}`).expect(200)).body.tasks.length, 0);
  await request(app).patch(`/tasks/${id}`).set('Authorization', `Bearer ${second.body.token}`).send({completed: true}).expect(404);
  await request(app).delete(`/tasks/${id}`).set('Authorization', `Bearer ${second.body.token}`).expect(404);
  const updated = await request(app).patch(`/tasks/${id}`).set('Authorization', `Bearer ${first.body.token}`).send({completed: true}).expect(200);
  assert.equal(updated.body.task.completed, true);
  await request(app).delete(`/tasks/${id}`).set('Authorization', `Bearer ${first.body.token}`).expect(204);
  assert.equal((await request(app).get('/tasks').set('Authorization', `Bearer ${first.body.token}`).expect(200)).body.tasks.length, 0);
  await request(app).get('/tasks').expect(401);
});
