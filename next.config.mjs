const pages = process.env.PAGES_PATH
export default {
  devIndicators: false,
  turbopack: { root: process.cwd() },
  poweredByHeader: false,
  ...(pages ? { output: 'export', basePath: pages, trailingSlash: true } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: pages || '' },
}
