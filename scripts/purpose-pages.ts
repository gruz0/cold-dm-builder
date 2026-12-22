import { type Plugin, runnerImport } from 'vite'

const MODULE = '/src/build-pages.tsx'
type BuildPages = typeof import('../src/build-pages')

// Writes a page for each purpose (hiring/index.html and so on) and the sitemap, all from src/pages.ts.
// The development server answers the same addresses.
export function purposePages(): Plugin {
  let base = '/'
  let root = ''

  return {
    name: 'purpose-pages',
    enforce: 'post',
    configResolved(config) {
      base = config.base
      root = config.root
    },
    async transformIndexHtml(html, { server, originalUrl }) {
      if (!server) return html
      const { renderAt } = (await server.ssrLoadModule(MODULE)) as BuildPages
      return renderAt(html, new URL(originalUrl ?? '/', 'http://localhost').pathname, base)
    },
    async generateBundle(_, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') throw new Error('The build has no index.html to make the purpose pages from.')
      const { module } = await runnerImport<BuildPages>(root + MODULE, { root, configFile: false })
      const { 'index.html': home, ...files } = module.renderFiles(String(index.source), base)
      index.source = home
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
