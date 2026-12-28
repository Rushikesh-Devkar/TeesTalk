import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { AdminUser } from '../models';

async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) throw new Error('Email aur 12+ character password set karo');
  await mongoose.connect(env.MONGODB_URI);
  await AdminUser.updateOne({ email }, { name: 'Admin', passwordHash: await bcrypt.hash(password, 12) }, { upsert: true });
  console.log('Admin password set');
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
