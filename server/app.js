import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import env from './config/env.js';
import { redirectShortCode } from './controllers/url.controller.js';
import { asyncHandler } from './middleware/asyncHandler.js';
import { AppError, errorHandler, notFound } from './middleware/errorHandler.js';
import healthRouter from './routes/health.routes.js';
import urlRouter from './routes/url.routes.js';

const app = express();
const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (request, response, next) => next(new AppError('Too many API requests, please try again later', 429, 'RATE_LIMITED'))
});
const redirectRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (request, response, next) => next(new AppError('Too many redirect requests, please try again later', 429, 'RATE_LIMITED'))
});

app.disable('x-powered-by');
app.set('trust proxy', env.isProduction ? 1 : false);
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || env.clientUrls.includes(origin)) {
      return callback(null, true);
    }
    return callback(new AppError('Origin is not allowed', 403, 'CORS_NOT_ALLOWED'));
  },
  methods: ['GET', 'POST', 'DELETE'],
  allowedHeaders: ['Content-Type']
}));
app.use(express.json({ limit: '10kb' }));
app.use('/api', apiRateLimiter);

app.get('/', (request, response) => {
  response.json({
    success: true,
    data: { message: 'URL Shortener API' }
  });
});

app.use('/api/health', healthRouter);
app.use('/api/urls', urlRouter);
app.get('/:shortCode', redirectRateLimiter, asyncHandler(redirectShortCode));
app.use(notFound);
app.use(errorHandler);

export default app;
