import dns from 'node:dns';
import mongoose from 'mongoose';

const PUBLIC_DNS_FALLBACK = ['8.8.8.8', '1.1.1.1'];
const LOOPBACK_DNS = new Set(['127.0.0.1', '::1']);

/**
 * Ensure Node's c-ares resolver can resolve mongodb+srv:// SRV/TXT records.
 * On Windows, Node may default to loopback DNS (127.0.0.1), causing querySrv ECONNREFUSED.
 */
const ensureSrvDnsResolution = async (mongoUri) => {
  if (!mongoUri.startsWith('mongodb+srv://')) return;

  const currentServers = dns.getServers();
  const onlyLoopback =
    currentServers.length > 0 && currentServers.every((ip) => LOOPBACK_DNS.has(ip));

  if (onlyLoopback) {
    dns.setServers(PUBLIC_DNS_FALLBACK);
    return;
  }

  try {
    const hostPart = mongoUri.slice('mongodb+srv://'.length).split('@').pop().split('/')[0];
    const hostname = hostPart.split(':')[0];
    if (hostname) {
      await dns.promises.resolveSrv(`_mongodb._tcp.${hostname}`);
    }
  } catch (err) {
    if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEOUT') {
      dns.setServers(PUBLIC_DNS_FALLBACK);
    }
  }
};

/**
 * Connect to MongoDB using Mongoose with explicit configuration and error handling.
 * Throws if MONGODB_URI is missing or the initial connection fails.
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI environment variable is not defined');
  }

  await ensureSrvDnsResolution(mongoUri);

  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (err) => {
    console.error(`MongoDB runtime error: ${err.message}`);
  });

  mongoose.connection.on('connected', () => {
    console.log('MongoDB connected');
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('MongoDB reconnected');
  });

  const conn = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

export default connectDB;
