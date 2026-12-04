const assert = require('node:assert/strict');
const {
  getAllowedOrigins,
  validateEnvironment,
} = require('../src/config/validateEnv');

const trackedNames = [
  'NODE_ENV', 'APP_ENV', 'JWT_SECRET', 'SESSION_SECRET', 'AUDIT_LOG_SECRET', 'PHONE_OTP_SECRET',
  'CLIENT_URL', 'ALLOWED_ORIGINS', 'GOOGLE_CLIENT_ID', 'DATABASE_ENGINE', 'DATABASE_PATH', 'DATABASE_URL', 'POSTGRES_SSL',
  'OBJECT_STORAGE_DRIVER', 'UPLOADS_DIR', 'PERSISTENT_STORAGE_ROOT', 'CMI_STORE_KEY', 'CMI_CLIENT_ID', 'BACKEND_URL',
  'SMS_PROVIDER', 'TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_MESSAGING_SERVICE_SID', 'TWILIO_FROM_NUMBER',
  'FEATURE_FLAGS',
];

const originalEnvironment = Object.fromEntries(trackedNames.map((name) => [name, process.env[name]]));

const withEnvironment = (values, callback) => {
  for (const name of trackedNames) {
    if (values[name] === undefined) delete process.env[name];
    else process.env[name] = values[name];
  }
  try {
    callback();
  } finally {
    for (const name of trackedNames) {
      if (originalEnvironment[name] === undefined) delete process.env[name];
      else process.env[name] = originalEnvironment[name];
    }
  }
};

const deploymentEnvironment = (overrides = {}) => ({
  NODE_ENV: 'production',
  APP_ENV: 'staging',
  JWT_SECRET: 'a'.repeat(48),
  SESSION_SECRET: 'b'.repeat(48),
  AUDIT_LOG_SECRET: 'c'.repeat(48),
  PHONE_OTP_SECRET: 'd'.repeat(48),
  CLIENT_URL: 'https://staging.rifkando.example',
  ALLOWED_ORIGINS: 'https://staging.rifkando.example',
  GOOGLE_CLIENT_ID: 'staging-client.apps.googleusercontent.com',
  DATABASE_ENGINE: 'sqlite',
  DATABASE_PATH: '/var/data/rifkandi.db',
  PERSISTENT_STORAGE_ROOT: '/var/data',
  DATABASE_URL: undefined,
  POSTGRES_SSL: undefined,
  OBJECT_STORAGE_DRIVER: 'local',
  UPLOADS_DIR: '/var/data/uploads',
  CMI_STORE_KEY: undefined,
  CMI_CLIENT_ID: undefined,
  BACKEND_URL: undefined,
  FEATURE_FLAGS: undefined,
  SMS_PROVIDER: 'twilio',
  TWILIO_ACCOUNT_SID: 'ACtestaccount',
  TWILIO_AUTH_TOKEN: 'test-auth-token',
  TWILIO_MESSAGING_SERVICE_SID: 'MGtestservice',
  TWILIO_FROM_NUMBER: undefined,
  ...overrides,
});

withEnvironment(deploymentEnvironment(), () => {
  assert.doesNotThrow(validateEnvironment);
  assert.deepEqual(getAllowedOrigins(), ['https://staging.rifkando.example']);
});

withEnvironment(deploymentEnvironment({ NODE_ENV: 'development' }), () => {
  assert.throws(validateEnvironment, /requires NODE_ENV=production/);
});

withEnvironment(deploymentEnvironment({ SESSION_SECRET: 'a'.repeat(48) }), () => {
  assert.throws(validateEnvironment, /must be different values/);
});

withEnvironment(deploymentEnvironment({ SMS_PROVIDER: undefined }), () => {
  assert.doesNotThrow(validateEnvironment);
});

withEnvironment(deploymentEnvironment({ SMS_PROVIDER: 'unsupported' }), () => {
  assert.throws(validateEnvironment, /SMS_PROVIDER/);
});

withEnvironment(deploymentEnvironment({ TWILIO_ACCOUNT_SID: undefined }), () => {
  assert.throws(validateEnvironment, /Twilio SMS configuration is incomplete/);
});

withEnvironment(deploymentEnvironment({ CLIENT_URL: 'http://staging.rifkando.example' }), () => {
  assert.throws(validateEnvironment, /must use HTTPS/);
});

withEnvironment(deploymentEnvironment({ APP_ENV: 'preview' }), () => {
  assert.throws(validateEnvironment, /APP_ENV must be one of/);
});

withEnvironment(deploymentEnvironment({
  DATABASE_ENGINE: 'postgres',
  DATABASE_PATH: undefined,
  DATABASE_URL: 'postgresql://rifkando:strong-password@postgres.example/rifkando_staging',
  POSTGRES_SSL: 'true',
}), () => {
  assert.doesNotThrow(validateEnvironment);
});

withEnvironment(deploymentEnvironment({ DATABASE_ENGINE: 'postgres', DATABASE_PATH: undefined }), () => {
  assert.throws(validateEnvironment, /DATABASE_URL is required/);
});

if (process.platform === 'win32') withEnvironment(deploymentEnvironment({
  PERSISTENT_STORAGE_ROOT: 'C:\\rifkando-data',
  DATABASE_PATH: 'C:\\rifkando-data\\rifkandi.db',
  UPLOADS_DIR: 'C:\\rifkando-data\\uploads',
}), () => {
  assert.doesNotThrow(validateEnvironment);
});

withEnvironment(deploymentEnvironment({ UPLOADS_DIR: '/tmp/rifkando-uploads' }), () => {
  assert.throws(validateEnvironment, /UPLOADS_DIR must be located inside PERSISTENT_STORAGE_ROOT/);
});

console.log('Environment configuration smoke test passed.');
