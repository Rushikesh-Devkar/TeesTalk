import mongoose from 'mongoose';
import { env } from './config/env';
import { app } from './app';

async function start() {
  await mongoose.connect(env.MONGODB_URI);
  app.listen(env.PORT, () => console.log(`API running on port ${env.PORT}`));
}

start().catch((err) => {
  console.error('Startup failed:', err.message);
  process.exit(1);
});
