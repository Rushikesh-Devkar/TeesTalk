import 'dotenv/config';
import { z } from 'zod';

const optionalCoordinate = (minimum: number, maximum: number) => z.preprocess(
  (value) => value === '' ? undefined : value,
  z.coerce.number().min(minimum).max(maximum).optional(),
);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET needs 32+ characters'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  CASHFREE_APP_ID: z.string().optional(),
  CASHFREE_SECRET_KEY: z.string().optional(),
  CASHFREE_WEBHOOK_SECRET: z.string().optional(),
  CASHFREE_MODE: z.enum(['sandbox', 'production']).default('sandbox'),
  COD_RADIUS_CENTER_LAT: optionalCoordinate(-90, 90),
  COD_RADIUS_CENTER_LNG: optionalCoordinate(-180, 180),
});

export const env = schema.parse(process.env);
