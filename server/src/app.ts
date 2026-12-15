
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';

import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import resourceRoutes from './routes/resources';
import dashboardRoutes from './routes/dashboard';
import dataRoutes from './routes/data';
import notificationRoutes from './routes/notifications';
import governanceRoutes from './routes/governance';

import { notFound, errorHandler } from './middleware/errors';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');

  // Security middleware
  app.use(helmet());

  // Allowed frontend origins
  const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:4173',
    ...(process.env.CLIENT_ORIGIN
      ? process.env.CLIENT_ORIGIN
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
      : []),
  ];

  // CORS configuration
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests without an Origin header
        // (for example, health checks and server-to-server requests)
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Rate limiting
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'aeroopt-api',
      environment: process.env.NODE_ENV ?? 'development',
      timestamp: new Date().toISOString(),
    });
  });

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/data', dataRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/governance', governanceRoutes);

  // Error Handling
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
