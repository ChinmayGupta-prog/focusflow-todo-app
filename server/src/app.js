import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import {User, Task} from './models.js';

export const app = express();
app.use(cors());
app.use(express.json({limit: '20kb'}));

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = user => ({id: String(user._id), email: user.email});
const tokenFor = user => jwt.sign({sub: String(user._id)}, process.env.JWT_SECRET, {expiresIn: '7d'});
const sendError = (res, status, message) => res.status(status).json({message});

// All task queries include the authenticated owner so task IDs cannot expose other accounts.
async function authenticate(req, res, next) {
  const token = /^Bearer (.+)$/i.exec(req.get('Authorization') || '')?.[1];
  if (!token) return sendError(res, 401, 'Authentication required');
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!mongoose.isValidObjectId(payload.sub)) return sendError(res, 401, 'Invalid token');
    const user = await User.findById(payload.sub);
    if (!user) return sendError(res, 401, 'Account no longer exists');
    req.user = user;
    next();
  } catch {
    return sendError(res, 401, 'Invalid or expired token');
  }
}

app.get('/health', (_req, res) => res.json({ok: true}));

app.post('/auth/register', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = req.body?.password;
    if (!emailPattern.test(email) || email.length > 254 || typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return sendError(res, 400, 'Enter a valid email and an 8–128 character password');
    }
    const user = await User.create({email, passwordHash: await bcrypt.hash(password, 12)});
    res.status(201).json({user: publicUser(user), token: tokenFor(user)});
  } catch (error) {
    if (error.code === 11000) return sendError(res, 409, 'Email is already registered');
    next(error);
  }
});

app.post('/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = req.body?.password;
    const user = await User.findOne({email});
    if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) {
      return sendError(res, 401, 'Invalid email or password');
    }
    res.json({user: publicUser(user), token: tokenFor(user)});
  } catch (error) { next(error); }
});

app.get('/auth/me', authenticate, (req, res) => res.json({user: publicUser(req.user)}));

function validTask(input) {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  const scheduledAt = new Date(input.scheduledAt);
  const deadline = new Date(input.deadline);
  if (!title || title.length > 120 || description.length > 1000 ||
      !['low', 'medium', 'high'].includes(input.priority) ||
      !Number.isFinite(scheduledAt.getTime()) || !Number.isFinite(deadline.getTime()) ||
      deadline < scheduledAt) return null;
  return {title, description, scheduledAt, deadline, priority: input.priority};
}

app.get('/tasks', authenticate, async (req, res, next) => {
  try {
    const tasks = await Task.find({owner: req.user._id}).sort({completed: 1, deadline: 1, createdAt: -1});
    res.json({tasks});
  } catch (error) { next(error); }
});

app.post('/tasks', authenticate, async (req, res, next) => {
  try {
    const fields = validTask(req.body || {});
    if (!fields) return sendError(res, 400, 'Check the title, dates, and priority');
    const task = await Task.create({...fields, owner: req.user._id});
    res.status(201).json({task});
  } catch (error) { next(error); }
});

app.patch('/tasks/:id', authenticate, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, 404, 'Task not found');
    if (typeof req.body?.completed !== 'boolean' || Object.keys(req.body).some(key => key !== 'completed')) {
      return sendError(res, 400, 'Only completed status can be updated');
    }
    const task = await Task.findOneAndUpdate(
      {_id: req.params.id, owner: req.user._id},
      {$set: {completed: req.body.completed}},
      {new: true},
    );
    if (!task) return sendError(res, 404, 'Task not found');
    res.json({task});
  } catch (error) { next(error); }
});

app.delete('/tasks/:id', authenticate, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, 404, 'Task not found');
    const task = await Task.findOneAndDelete({_id: req.params.id, owner: req.user._id});
    if (!task) return sendError(res, 404, 'Task not found');
    res.status(204).end();
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  sendError(res, 500, 'Something went wrong');
});
