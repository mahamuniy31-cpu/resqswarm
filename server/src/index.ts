import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { attachRoleContext } from './middleware/rbac.js';
import { apiRouter } from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.clientOrigin === '*' ? true : [env.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(attachRoleContext);

  app.use('/api', apiRouter);

  // Serve built React frontend when present (used in single-container Cloud Run / production deployments)
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  const clientIndexHtml = path.join(clientDistDir, 'index.html');
  if (fs.existsSync(clientIndexHtml)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(clientIndexHtml);
    });
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}

const isDirectEntry =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectEntry && process.env.NODE_ENV !== 'test') {
  const app = createApp();
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`ResQSwarm API listening on http://0.0.0.0:${env.port}`);
  });
}
