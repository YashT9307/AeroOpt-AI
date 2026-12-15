import dotenv from "dotenv";
import path from "path";

dotenv.config({
  path: path.resolve(process.cwd(), "../.env"),
});
import { createApp } from './app';
import { connectDatabase } from './config/database';

const port = Number(process.env.PORT ?? 5000);

async function start() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) throw new Error('MONGODB_URI is not configured');
  await connectDatabase(mongoUri);
  const app = createApp();
  app.listen(port, () => console.log(`AeroOpt API listening on http://localhost:${port}`));
}

start().catch((error: unknown) => {
  console.error('Failed to start API:', error);
  process.exit(1);
});
