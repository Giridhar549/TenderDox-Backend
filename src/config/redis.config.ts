import { ConnectionOptions } from 'bullmq';
import dotenv from 'dotenv';

dotenv.config();

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

// Parse redis URL into ConnectionOptions
let redisConnection: ConnectionOptions;

try {
  const url = new URL(redisUrl);
  redisConnection = {
    host: url.hostname || 'localhost',
    port: parseInt(url.port || '6379', 10),
    username: url.username || undefined,
    password: url.password || undefined,
    maxRetriesPerRequest: null, // Critical requirement for BullMQ
  };
} catch (e) {
  console.error('Invalid REDIS_URL, falling back to default localhost redis connection.');
  redisConnection = {
    host: 'localhost',
    port: 6379,
    maxRetriesPerRequest: null,
  };
}

export { redisConnection };
export default redisConnection;
