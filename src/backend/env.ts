import { type StorageStatus } from './persistence.ts';

export interface ProductionReadinessReport {
  nodeEnv: string;
  isProduction: boolean;
  readyForProduction: boolean;
  secrets: {
    GEMINI_API_KEY: boolean;
    MONGODB_URI: boolean;
    FOUNDEROPS_ADMIN_PASSCODE: boolean;
    SESSION_SECRET: boolean;
  };
  missingSecrets: string[];
  storageReady: boolean;
  geminiReady: boolean;
  blockers: string[];
}

function isSecretConfigured(name: string, minLength = 1): boolean {
  const raw = process.env[name];
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('MY_')) return false;
  return trimmed.length >= minLength;
}

export function validateProductionReadiness(storageStatus?: StorageStatus): ProductionReadinessReport {
  const nodeEnv = (process.env.NODE_ENV || 'development').trim();
  const isProduction = nodeEnv === 'production';

  const secrets = {
    GEMINI_API_KEY: isSecretConfigured('GEMINI_API_KEY', 10),
    MONGODB_URI: isSecretConfigured('MONGODB_URI', 12),
    FOUNDEROPS_ADMIN_PASSCODE: isSecretConfigured('FOUNDEROPS_ADMIN_PASSCODE', 8),
    SESSION_SECRET: isSecretConfigured('SESSION_SECRET', 16),
  };

  const missingSecrets = (Object.entries(secrets) as Array<[string, boolean]>)
    .filter(([, ok]) => !ok)
    .map(([key]) => key);

  const storageReady = storageStatus
    ? storageStatus.storageEngine === 'mongodb' && storageStatus.mongoConnected
    : secrets.MONGODB_URI;
  const geminiReady = secrets.GEMINI_API_KEY;

  const blockers: string[] = [];
  if (isProduction) {
    try {
      const origin = new URL(process.env.APP_URL || '');
      if (origin.protocol !== 'https:' || origin.href !== origin.origin + '/' || origin.username || origin.password) {
        throw new Error();
      }
    } catch {
      blockers.push('APP_URL must be an HTTPS origin in production.');
    }
  }
  if (!secrets.MONGODB_URI) {
    blockers.push('MONGODB_URI is not configured (MongoDB Atlas required in production).');
  } else if (storageStatus && !storageStatus.mongoConnected) {
    blockers.push(`MongoDB Atlas connection failed: ${storageStatus.mongoError || 'unreachable'}.`);
  }
  if (!secrets.GEMINI_API_KEY) {
    blockers.push('GEMINI_API_KEY is not configured.');
  }
  if (!secrets.FOUNDEROPS_ADMIN_PASSCODE) {
    blockers.push('FOUNDEROPS_ADMIN_PASSCODE is not configured (min 8 chars required in production).');
  }
  if (!secrets.SESSION_SECRET) {
    blockers.push('SESSION_SECRET is not configured (min 16 chars required in production).');
  }

  return {
    nodeEnv,
    isProduction,
    readyForProduction: blockers.length === 0,
    secrets,
    missingSecrets,
    storageReady,
    geminiReady,
    blockers,
  };
}

export function assertProductionReadyOrThrow(storageStatus: StorageStatus): ProductionReadinessReport {
  const report = validateProductionReadiness(storageStatus);
  if (report.isProduction && !report.readyForProduction) {
    throw new Error(
      `PRODUCTION_FAIL_CLOSED: Refusing to start in production mode with missing/unverified dependencies: ${report.blockers.join(' | ')}`
    );
  }
  return report;
}
