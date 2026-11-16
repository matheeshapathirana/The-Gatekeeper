import { createConfiguredApp } from './bootstrap.js';
import { loadConfig, type Config } from './config.js';

function readConfig(): Config {
  try {
    return loadConfig(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    console.error('Env Error');
    process.exit(1);
  }
}

const config = readConfig();

createConfiguredApp(config).listen(config.PORT, (error) => {
  if (error) {
    console.error(`Could not start the server on port ${config.PORT}:`, error.message);
    process.exit(1);
  }
  console.log(`API listening on http://localhost:${config.PORT}`);
});
