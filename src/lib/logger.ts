import pino from 'pino';

const isDevelopment = process.env.NODE_ENV === 'development';

const logger = pino({
  level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
  base: {
    app: 'the-gym-dietitian',
    environment: process.env.NODE_ENV,
  },
});

export default logger;
