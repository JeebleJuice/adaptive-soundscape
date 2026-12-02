import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { recordings } from './textures.mjs'

const routes = new Map([
  ['/', ['index.html', 'text/html']],
  ['/sound-credits.html', ['sound-credits.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/audio.mjs', ['audio.mjs', 'text/javascript']],
  ['/state.mjs', ['state.mjs', 'text/javascript']],
  ['/visuals.mjs', ['visuals.mjs', 'text/javascript']],
  ['/scenes.mjs', ['scenes.mjs', 'text/javascript']],
  ['/textures.mjs', ['textures.mjs', 'text/javascript']],
  ['/scenes.json', ['../app/src/main/resources/soundscape-scenes.json', 'application/json']],
])
for (const { file } of Object.values(recordings)) {
  routes.set(`/sounds/${file}`, [`sounds/${file}`, file.endsWith('.ogg') ? 'audio/ogg' : 'audio/mpeg'])
}

export function createPreviewServer() {
  return createServer(async (request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end()
      return
    }
    const route = routes.get(request.url.split('?')[0])
    if (!route) {
      response.writeHead(404).end()
      return
    }
    try {
      const [file, type] = route
      const body = await readFile(new URL(file, import.meta.url))
      response.writeHead(200, {
        'Content-Type': type.startsWith('audio/') ? type : type + '; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      response.end(request.method === 'HEAD' ? undefined : body)
    } catch (error) {
      console.error(error.message)
      response.writeHead(500).end('Could not load preview file')
    }
  })
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.PORT ?? 4173)
  const server = createPreviewServer()
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? 'Port in use. Try PORT=4174 npm run dev.' : error.message)
    process.exitCode = 1
  })
  server.listen(port, '127.0.0.1', () => console.log(`Adaptive Soundscape · http://127.0.0.1:${server.address().port}`))
}
