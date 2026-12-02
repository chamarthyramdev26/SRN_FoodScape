import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getEnv } from './config/env.js';
import { getSupabaseAdmin } from './config/supabase.js';
import { createAuthRouter } from './routes/auth.js';
import { createCartRouter } from './routes/cart.js';
import { createCustomerRouter } from './routes/customer.js';
import { createFeedbackRouter } from './routes/feedback.js';
import { createMenuRouter } from './routes/menu.js';
import { createOrdersRouter } from './routes/orders.js';

export function createApp({ supabaseAdmin: injectedSupabase, jwtSecret: injectedSecret } = {}) {
  const env = getEnv();
  const supabaseAdmin = injectedSupabase || getSupabaseAdmin();
  const jwtSecret = injectedSecret || env.jwtSecret;

  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.frontendOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'srn-foodscape-api' });
  });

  app.use('/api/auth', createAuthRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/menu', createMenuRouter({ supabaseAdmin }));
  app.use('/api/cart', createCartRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/orders', createOrdersRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/customer', createCustomerRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/feedback', createFeedbackRouter({ supabaseAdmin, jwtSecret }));

  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    res.status(status).json({
      error: status === 500 ? 'Internal server error' : err.message,
    });
  });

  return app;
}
