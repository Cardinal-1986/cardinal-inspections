// sdk_resolve.mjs - a module resolve hook (registered by paths.mjs): '@anthropic-ai/sdk', imported by the repo's
// api/_describe.js, is resolved as if it were imported from this test package, so it comes from the package's own
// node_modules. No other name is touched.
const PKG = new URL('../../package.json', import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === '@anthropic-ai/sdk' || specifier.startsWith('@anthropic-ai/sdk/')) {
    return nextResolve(specifier, Object.assign({}, context, { parentURL: PKG }));
  }
  return nextResolve(specifier, context);
}
