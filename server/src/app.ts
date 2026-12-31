import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { auth } from './routes/auth';
import { homeSettings } from './routes/homeSettings';
import { showcase } from './routes/showcase';
import { admin, catalog } from './routes/catalog';
import { adminCustomers, adminOrders, shop } from './routes/shop';
import { env } from './config/env';
import { errorHandler, notFound } from './middleware/error';

export const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: { directives: {
  'img-src': ["'self'", 'data:', 'https:'],
  'script-src': ["'self'", 'https://sdk.cashfree.com'],
  'frame-src': ["'self'", 'https://*.cashfree.com'],
  'connect-src': ["'self'", 'https://api.cloudinary.com', 'https://*.cashfree.com'],
} } }));
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({
  limit: '100kb',
  verify: (req, _res, body) => { (req as typeof req & { rawBody?: Buffer }).rawBody = Buffer.from(body); },
}));
app.use(cookieParser());
app.use('/api', rateLimit({ windowMs: 15 * 60_000, limit: 300 }));

app.get('/api/v1/health', (_req, res) => {
  res.json({ ok: true, database: mongoose.connection.readyState === 1 });
});
app.use('/api/v1/auth', auth);
app.use('/api/v1/home-settings', homeSettings);
app.use('/api/v1/showcase', showcase);
app.use('/api/v1/admin/orders', adminOrders);
app.use('/api/v1/admin/customers', adminCustomers);
app.use('/api/v1/admin', admin);
app.use('/api/v1/admin/home-settings', homeSettings);
app.use('/api/v1', shop);
app.use('/api/v1', catalog);
app.use('/api', notFound);

if (env.NODE_ENV === 'production') {
  const dist = path.resolve(__dirname, '../../client/dist');
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.use(errorHandler);
