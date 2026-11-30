import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const routes = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css']],
  ['/dist/pour.js', ['dist/pour.js', 'text/javascript']],
  ...['instrument-serif-regular', 'instrument-serif-italic', 'hanken-grotesk-latin'].map(name => ['/assets/' + name + '.woff2', ['assets/' + name + '.woff2', 'font/woff2']]),
  ['/assets/shake.webp', ['assets/shake.webp', 'image/webp']],
  ['/assets/pour.mp4', ['assets/pour.mp4', 'video/mp4']],
  ...['ganache','monthly','coffee-gym'].map(name => ['/assets/' + name + '.webp', ['assets/' + name + '.webp','image/webp']]),
  ...['dm-mono-medium','barlow-condensed','pinyon-script'].map(name => ['/assets/' + name + '.ttf', ['assets/' + name + '.ttf','font/ttf']]),
  ['/assets/bodoni-moda-roman.ttf',['assets/bodoni-moda-roman.ttf','font/ttf']],
  ['/assets/scene.webp', ['assets/scene.webp', 'image/webp']],
  ['/assets/hero.webp', ['assets/hero.webp', 'image/webp']],
  ['/assets/room.webp', ['assets/room.webp', 'image/webp']],
]);

for (const name of ['journey', 'progress', ...['animate','debounce','dimensions','emitter','lenis','maths','virtual-scroll'].map(file => 'lenis/' + file)]) {
  routes.set('/dist/' + name + '.js', ['dist/' + name + '.js', 'text/javascript']);
}
for (const name of ['gsap.min.js','ScrollTrigger.min.js','lenis.css']) {
  routes.set('/assets/' + name, ['assets/' + name, name.endsWith('.css') ? 'text/css' : 'text/javascript']);
}
const server = createServer(async (request, response) => {
  const route = routes.get(request.url.split('?')[0]);
  if (!route) {
    response.writeHead(404).end();
    return;
  }
  const [file, contentType] = route;
  try {
    const bytes = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' }).end(bytes);
  } catch {
    response.writeHead(503).end('Asset unavailable. Check the compiler output.');
  }
});

const host = ts.createWatchCompilerHost('tsconfig.json', {}, ts.sys);
const watcher = ts.createWatchProgram(host);
let port = Number(process.env.PORT || 5173);
const listen = () => server.listen(port, '127.0.0.1');
server.on('error', error => {
  if (error.code === 'EADDRINUSE' && !process.env.PORT && port < 5183) {
    port++;
    listen();
    return;
  }
  watcher.close();
  throw error;
});
server.on('listening', () => console.log('SkipAndSavor: http://127.0.0.1:' + port));
listen();







