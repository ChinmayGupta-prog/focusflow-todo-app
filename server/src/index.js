import 'dotenv/config';
import mongoose from 'mongoose';
import {app} from './app.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'replace-with-a-long-random-secret') {
  throw new Error('Set a secure JWT_SECRET in server/.env');
}

await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/todo_app');
const port = Number(process.env.PORT) || 4000;
app.listen(port, '0.0.0.0', () => console.log(`API listening on port ${port}`));
