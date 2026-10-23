import { createConfiguredApp } from './bootstrap.js';
import { loadConfig } from './config.js';

// Vercel entrypoint: Vercel runs the exported app as a function, so there is no listen() here.
// A bad configuration throws at cold start and the message shows in the function logs.
export default createConfiguredApp(loadConfig(process.env));
