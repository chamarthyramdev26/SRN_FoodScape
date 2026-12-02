import { assertServerEnv } from './config/env.js';
import { createApp } from './app.js';

const env = assertServerEnv();
const app = createApp();

app.listen(env.port, () => {
  console.log(`SRN FOODSCAPE API server listening on http://localhost:${env.port}`);
});
