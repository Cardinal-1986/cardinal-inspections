// register.mjs - for scripts that import api/_describe.js directly (not through this lib):
//   node --import <package>/tests/lib/register.mjs some_script.mjs
// It only loads paths.mjs, which registers the '@anthropic-ai/sdk' resolve hook.
import './paths.mjs';
