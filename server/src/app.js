import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getEnv } from './config/env.js';
import { getSupabaseAdmin } from './config/supabase.js';
import { createAdminCatalogRouter } from './routes/admin/catalog.js';
import { createAdminDashboardRouter } from './routes/admin/dashboard.js';
import { createAdminNotificationsRouter } from './routes/admin/notifications.js';
import { createAdminOperationsRouter } from './routes/admin/operations.js';
import { createAdminOrdersRouter } from './routes/admin/orders.js';
import { createAdminPaymentsRouter } from './routes/admin/payments.js';
import { createAdminAuthRouter } from './routes/adminAuth.js';
import { createAuthRouter } from './routes/auth.js';
import { createCartRouter } from './routes/cart.js';
import { createCustomerRouter } from './routes/customer.js';
import { createFeedbackRouter } from './routes/feedback.js';
import { createMenuRouter } from './routes/menu.js';
import { createOrdersRouter } from './routes/orders.js';
import { createStorefrontRouter } from './routes/storefront.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../../dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');

export function createApp({ supabaseAdmin: injectedSupabase, jwtSecret: injectedSecret } = {}) {
  const env = getEnv();
  const supabaseAdmin = injectedSupabase || getSupabaseAdmin();
  const jwtSecret = injectedSecret || env.jwtSecret;

  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          'img-src': ["'self'", 'data:', 'blob:', 'https:'],
          'connect-src': ["'self'", 'https:'],
        },
      },
    })
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (origin === env.frontendOrigin) return callback(null, true);
        if (
          (process.env.RENDER === 'true' || process.env.NODE_ENV === 'production') &&
          /^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'srn-foodscape-api' });
  });

  // Public & Customer Routes
  app.use('/api/store', createStorefrontRouter({ supabaseAdmin }));
  app.use('/api/auth', createAuthRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/menu', createMenuRouter({ supabaseAdmin }));
  app.use('/api/cart', createCartRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/orders', createOrdersRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/customer', createCustomerRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/feedback', createFeedbackRouter({ supabaseAdmin, jwtSecret }));

  // Protected Admin Portal Routes
  app.use('/api/admin/auth', createAdminAuthRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/admin/dashboard', createAdminDashboardRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/admin/orders', createAdminOrdersRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/admin/notifications', createAdminNotificationsRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/admin/payments', createAdminPaymentsRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/admin', createAdminCatalogRouter({ supabaseAdmin, jwtSecret }));
  app.use('/api/admin', createAdminOperationsRouter({ supabaseAdmin, jwtSecret }));

  // Ensure unknown /api/* routes return JSON 404 rather than SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  // Serve Vite production build when dist/ exists (single-service Render hosting)
  if (fs.existsSync(DIST_INDEX)) {
    app.use(express.static(DIST_DIR, { index: false }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(DIST_INDEX);
    });
  }

  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    res.status(status).json({
      error: status === 500 ? 'Internal server error' : err.message,
    });
  });

  return app;
}
