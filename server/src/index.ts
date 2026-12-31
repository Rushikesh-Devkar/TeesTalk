import mongoose from 'mongoose';
import { env } from './config/env';
import { app } from './app';
import { releaseExpiredCashfreeCheckouts } from './routes/shop';
import { syncCategories } from './scripts/syncCategories';

async function start() {
  await mongoose.connect(env.MONGODB_URI);
  await syncCategories();
  app.listen(env.PORT, () => console.log(`API running on port ${env.PORT}`));
  const reconciliation = setInterval(() => {
    releaseExpiredCashfreeCheckouts().catch((err) => console.error('Cashfree reconciliation failed:', err));
  }, 60_000);
  reconciliation.unref();
}

start().catch((err) => {
  console.error('Startup failed:', err.message);
  process.exit(1);
});
