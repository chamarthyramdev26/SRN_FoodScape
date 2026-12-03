import { assertServerEnv } from './config/env.js';
import { createApp } from './app.js';

const env = assertServerEnv();
const app = createApp();

app.listen(env.port, '0.0.0.0', () => {
  console.log(`SRN FOODSCAPE server listening on http://0.0.0.0:${env.port}`);
});
