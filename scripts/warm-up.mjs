// Warms up a freshly started Toolshop before the tests run.
// The UI is an Angular dev server that builds each lazy module (auth, account, checkout, …) on its first request,
// ~10 s each on a cold container, and the first API requests were slow too (`GET /users/me` ~20 s): the first tests
// timed out on them. This requests every lazy module listed in main.js and the API endpoints every page calls, once.
import process from 'node:process';

const { fetch, URL } = globalThis;
const baseUrl = process.env.BASE_URL ?? 'http://localhost:4200';
const apiUrl = process.env.API_URL ?? 'http://localhost:8091';

// Any answer is fine (a guest gets 401 from /users/me): the point is that each one has been served once.
async function request(url, method = 'GET', body = undefined) {
  const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
  const response = await fetch(url, { method, headers, body: body && JSON.stringify(body) });
  return response.text();
}

const started = Date.now();
const main = await request(new URL('/main.js', baseUrl));
// main.js loads lazy modules with `import("/auth.module-<hash>.js")`; the hashes change with every build.
const modules = [...main.matchAll(/import\("(\/[^"]+\.js)"\)/g)].map(([, path]) => path);
await Promise.all(modules.map((path) => request(new URL(path, baseUrl))));
await request(new URL('/users/me', apiUrl));
await request(new URL('/brands', apiUrl));
await request(new URL('/categories/tree', apiUrl), 'QUERY', {});
await request(new URL('/products', apiUrl), 'QUERY', {});
await request(new URL('/products/search', apiUrl), 'QUERY', { q: 'pliers' });
process.stdout.write(
  `Warmed up ${modules.length} lazy modules and the API in ${Math.round((Date.now() - started) / 1000)} s\n`,
);
