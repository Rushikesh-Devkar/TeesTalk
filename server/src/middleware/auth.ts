import type { RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './error';
import { AdminUser, User } from '../models';

type Role = 'customer' | 'admin';
const cookie = (role: Role) => `${role}_token`;
const base = { httpOnly: true, sameSite: 'lax' as const, secure: env.NODE_ENV === 'production' };

export function signIn(res: Response, id: string, role: Role) {
  const token = jwt.sign({ id, role }, env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie(cookie(role), token, { ...base, maxAge: 7 * 86400_000 });
}
export const signOut = (res: Response, role: Role) => res.clearCookie(cookie(role), base);

export const requireAuth = (role: Role): RequestHandler => async (req, res, next) => {
  try {
    let data: { id: string; role: Role };
    try { data = jwt.verify(req.cookies[cookie(role)], env.JWT_SECRET) as typeof data; }
    catch { throw new AppError(401, 'Please log in'); }
    if (data.role !== role) throw new AppError(403, 'Not allowed');
    const account = role === 'admin' ? await AdminUser.findById(data.id) : await User.findById(data.id);
    if (!account || ('isBlocked' in account && account.isBlocked)) throw new AppError(401, 'Please log in');
    res.locals.account = account;
    next();
  } catch (err) { next(err); }
};
