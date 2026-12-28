import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { AdminUser } from '../models';

async function main() {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!email || !password || password.length < 12) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters)');
  await mongoose.connect(env.MONGODB_URI);
  await AdminUser.create({ name: 'Admin', email, passwordHash: await bcrypt.hash(password, 12) });
  console.log('Admin created');
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
