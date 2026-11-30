// Install the same UMD build that the game page loads before its ES modules.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.rxjs = require('../../game/vendor/rxjs.umd.min.js');
