import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { attachRoleContext } from './middleware/rbac.js';
import { apiRouter } from './routes/api.js';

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

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}

import { fileURLToPath } from 'node:url';

const isDirectEntry =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectEntry && process.env.NODE_ENV !== 'test') {
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`ResQSwarm API listening on http://localhost:${env.port}`);
  });
}
