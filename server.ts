import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  AuthStore,
  type AccountRole,
  type PublicUserAccount,
} from './server/authStore';

interface AuthenticatedRequest extends Request {
  authUser?: PublicUserAccount;
  authToken?: string;
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.data');

export function createApp(authStore: AuthStore) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Basic security response headers for API routes
  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  function extractBearerToken(req: Request): string | null {
    const header = req.headers.authorization;
    if (!header || typeof header !== 'string') return null;
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    return match ? match[1].trim() : null;
  }

  function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
      });
      return;
    }

    const verified = authStore.verifySessionToken(token);
    if (!verified) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
      });
      return;
    }

    req.authUser = verified.user;
    req.authToken = token;
    next();
  }

  function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    requireAuth(req, res, () => {
      if (!req.authUser || req.authUser.role !== 'admin') {
        res.status(403).json({
          ok: false,
          code: 'FORBIDDEN',
          message: 'Chỉ Quản trị viên mới có quyền thực hiện thao tác này.',
        });
        return;
      }
      next();
    });
  }

  // Public auth status (never returns secrets)
  app.get('/api/auth/status', (_req, res) => {
    res.json({ ok: true, ...authStore.getAuthStatus() });
  });

  // One-time atomic first-run admin account claim when ADMIN_PASSWORD is not configured
  app.post('/api/auth/bootstrap-admin', (req, res) => {
    const body = req.body ?? {};
    const result = authStore.bootstrapFirstAdmin({
      lastName: typeof body.lastName === 'string' ? body.lastName : '',
      firstName: typeof body.firstName === 'string' ? body.firstName : '',
      phone: typeof body.phone === 'string' ? body.phone : '',
      email: typeof body.email === 'string' ? body.email : '',
      username: typeof body.username === 'string' ? body.username : '',
      password: typeof body.password === 'string' ? body.password : '',
    });

    if (!result.ok) {
      res.status(result.status).json(result);
      return;
    }
    res.status(201).json(result);
  });

  // Unified username + password authentication (resolves admin / teacher / parent from server)
  app.post('/api/auth/login', (req, res) => {
    const body = req.body ?? {};
    const result = authStore.authenticateLogin({
      username: typeof body.username === 'string' ? body.username : '',
      password: typeof body.password === 'string' ? body.password : '',
      expectedRole:
        typeof body.expectedRole === 'string' && body.expectedRole.length > 0
          ? (body.expectedRole as AccountRole)
          : undefined,
      clientKey: req.ip || 'local',
    });

    if (!result.ok) {
      res.status(result.status).json(result);
      return;
    }
    res.json(result);
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ ok: true, user: req.authUser });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      authStore.revokeSessionToken(token);
    }
    res.json({ ok: true });
  });

  // Admin-only user account management
  app.get('/api/admin/accounts', requireAdmin, (_req, res) => {
    res.json({ ok: true, accounts: authStore.listAccounts() });
  });

  app.post('/api/admin/accounts', requireAdmin, (req: AuthenticatedRequest, res) => {
    const body = req.body ?? {};
    const result = authStore.createAccount(
      {
        lastName: typeof body.lastName === 'string' ? body.lastName : '',
        firstName: typeof body.firstName === 'string' ? body.firstName : '',
        phone: typeof body.phone === 'string' ? body.phone : '',
        email: typeof body.email === 'string' ? body.email : '',
        username: typeof body.username === 'string' ? body.username : '',
        password: typeof body.password === 'string' ? body.password : '',
        role: body.role as AccountRole,
        linkedTeacherUid:
          typeof body.linkedTeacherUid === 'string' ? body.linkedTeacherUid : undefined,
        linkedStudentCode:
          typeof body.linkedStudentCode === 'string' ? body.linkedStudentCode : undefined,
      },
      req.authUser?.username ?? 'admin',
    );

    if (!result.ok) {
      res.status(result.status).json(result);
      return;
    }
    res.status(201).json(result);
  });

  app.patch('/api/admin/accounts/:id/status', requireAdmin, (req: AuthenticatedRequest, res) => {
    const accountId = String(req.params.id ?? '');
    const result = authStore.toggleAccountStatus(accountId, req.authUser?.id ?? '');
    if (!result.ok) {
      res.status(result.status).json(result);
      return;
    }
    res.json(result);
  });

  app.post(
    '/api/admin/accounts/:id/reset-password',
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const accountId = String(req.params.id ?? '');
      const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      const result = authStore.resetAccountPassword(accountId, newPassword);
      if (!result.ok) {
        res.status(result.status).json(result);
        return;
      }
      res.json(result);
    },
  );

  app.delete('/api/admin/accounts/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const accountId = String(req.params.id ?? '');
    const result = authStore.deleteAccount(accountId, req.authUser?.id ?? '');
    if (!result.ok) {
      res.status(result.status).json(result);
      return;
    }
    res.json(result);
  });

  // Catch-all for unknown API routes so they return JSON 404 instead of SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, message: 'API endpoint not found.' });
  });

  return app;
}

async function startServer() {
  const authStore = new AuthStore({
    dataDir: DATA_DIR,
    envAdminUsername: process.env.ADMIN_USERNAME,
    envAdminPassword: process.env.ADMIN_PASSWORD,
    sessionSecret: process.env.SESSION_SECRET,
  });

  const app = createApp(authStore);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduTrack VN server listening on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.VITEST !== 'true' && process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
