import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { isAbsolute, join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

function verifyCheckout(checkout) {
  const binary = process.platform==='win32' ? join(process.env.ProgramFiles,'Git','cmd','git.exe') : 'git';
  const git = (...args) => execFileSync(binary, ['--no-optional-locks', '-C', checkout, ...args], { encoding: 'utf8' }).trim();
  assert(realpathSync(git('rev-parse', '--show-toplevel')) === checkout, 'Expected a Resonance checkout root');
  assert(!git('status', '--porcelain', '--untracked-files=no'), 'Use a checkout with no tracked edits');
  return git('rev-parse', 'HEAD');
}

export function within(directory, path) {
  const suffix = relative(directory, path);
  return suffix !== '..' && !suffix.startsWith(`..${sep}`) && !isAbsolute(suffix);
}

export function registerCheckoutExports(checkout, dependencyCheckout) {
  const packages = new Map(['core', 'node', 'relay'].map(name => {
    const root = join(checkout, 'packages', name);
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    assert(manifest.name === `@resonance/${name}`, 'Unexpected Resonance package manifest');
    return [manifest.name, { root, exports: manifest.exports }];
  }));
  const workspaceUrl = pathToFileURL(`${checkout}${sep}`).href;
  const dependencyRoot = pathToFileURL(`${dependencyCheckout}${sep}`).href;

  // Node's TypeScript loader needs the checkout's emitted-JS specifiers resolved back to source.
  // Select workspace entry points only through their package exports. Resolve external dependencies
  // in the prepared installation, even when its own workspace package links point elsewhere.
  return registerHooks({
    resolve(specifier, context, next) {
      if (specifier.startsWith('@resonance/')) {
        const [scope, name, ...subpath] = specifier.split('/');
        const entry = packages.get(`${scope}/${name}`);
        const key = subpath.length ? `./${subpath.join('/')}` : '.';
        const target = entry?.exports?.[key];
        assert(typeof target === 'string' && target.startsWith('./'), `Missing Resonance export ${specifier}`);
        const file = realpathSync(join(entry.root, target));
        assert(within(entry.root, file), 'Resonance export must stay within its package');
        return next(pathToFileURL(file).href, context);
      }
      if (!context.parentURL?.startsWith(workspaceUrl) || specifier.startsWith('node:')) {
        return next(specifier, context);
      }
      if (specifier.startsWith('.')) {
        if (specifier.endsWith('.js')) {
          const target = new URL(specifier.replace(/\.js$/, '.ts'), context.parentURL);
          if (existsSync(target)) return next(target.href, context);
        }
        return next(specifier, context);
      }
      if (specifier.includes(':') || isAbsolute(specifier)) return next(specifier, context);
      // Preserve workspace-local dependencies (core uses a different
      // @noble/hashes version from the hoisted copy at the root).
      const parentURL = dependencyRoot + context.parentURL.slice(workspaceUrl.length);
      return next(specifier, { ...context, parentURL });
    },
  });
}

export const desktopRevision = 'bfa248da85b1784ba3713c9a0b7d2c5bbe7143be'

export function prepareCheckout(checkout, dependencies, expected) {
  const revision = verifyCheckout(checkout);
  if (expected) assert(revision === expected, 'Unsupported Resonance checkout. Re-run the compatibility probe before upgrading.')
  assert(existsSync(join(dependencies, 'node_modules')), 'Dependencies unavailable. Supply a prepared dependency checkout as the second argument.');
  assert(readFileSync(join(checkout, 'package-lock.json')).equals(readFileSync(join(dependencies, 'package-lock.json'))),
    'Dependency checkout lockfile differs from target checkout');

  return { revision, hooks: registerCheckoutExports(checkout, dependencies) }
}

export async function packages(checkout, dependencies, expected) {
  const { revision, hooks } = prepareCheckout(checkout, dependencies, expected)
  try {
    const [core, node, relay] = await Promise.all([import('@resonance/core'), import('@resonance/node'), import('@resonance/relay')]);
    return { core, node, relay, revision }
  } finally {
    hooks.deregister()
  }
}
