import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { AdminUser, User } from '../models';
import { AppError } from '../middleware/error';
import { requireAuth, signIn, signOut } from '../middleware/auth';
import { handle } from '../utils/http';

export const auth = Router();
const limit = rateLimit({ windowMs: 15 * 60_000, limit: 20 });
const login = z.object({ email: z.string().email().toLowerCase(), password: z.string().min(8).max(72) });
const register = login.extend({
  name: z.string().trim().min(2),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'),
});

auth.post('/register', limit, handle(async (req, res) => {
  const { password, ...data } = register.parse(req.body);
  const user = await User.create({ ...data, passwordHash: await bcrypt.hash(password, 12) });
  signIn(res, user.id, 'customer');
  res.status(201).json({ id: user.id, name: user.name, email: user.email });
}));

for (const role of ['customer', 'admin'] as const) {
  const prefix = role === 'admin' ? '/admin' : '';
  auth.post(`${prefix}/login`, limit, handle(async (req, res) => {
    const { email, password } = login.parse(req.body);
    const query = { email };
    const account = role === 'admin'
      ? await AdminUser.findOne(query).select('+passwordHash')
      : await User.findOne({ ...query, isBlocked: false }).select('+passwordHash');
    if (!account || !(await bcrypt.compare(password, account.passwordHash))) throw new AppError(401, 'Wrong email or password');
    signIn(res, account.id, role);
    res.json({ id: account.id, name: account.name, email: account.email });
  }));
  auth.post(`${prefix}/logout`, (_req, res) => { signOut(res, role); res.status(204).end(); });
  auth.get(`${prefix}/me`, requireAuth(role), (_req, res) => {
    const { id, name, email } = res.locals.account;
    res.json({ id, name, email });
  });
}
