import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import type { Plugin } from 'vite'
import { createBarcodeLookupMiddleware } from './server/barcodeLookup.ts'
import { applyLocalSecurityHeaders } from './server/localApiGuard.ts'
import { createMealParseMiddleware, openaiApiKeyFromEnv } from './server/mealParse.ts'
import { createMealPhotoMiddleware } from './server/mealPhoto.ts'
import { createUsdaFoodMiddleware, usdaApiKeyFromEnv } from './server/usdaProxy.ts'

function usdaFoodProxy(apiKey: string): Plugin {
  const middleware = createUsdaFoodMiddleware({ apiKey })
  return {
    name: 'usda-food-proxy',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

function mealParseProxy(apiKey: string): Plugin {
  const middleware = createMealParseMiddleware({ apiKey })
  return {
    name: 'meal-parse-proxy',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

function mealPhotoProxy(apiKey: string): Plugin {
  const middleware = createMealPhotoMiddleware({ apiKey })
  return {
    name: 'meal-photo-proxy',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

function barcodeLookupProxy(): Plugin {
  const middleware = createBarcodeLookupMiddleware()
  return {
    name: 'barcode-lookup-proxy',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

function localSecurityHeaders(): Plugin {
  const middleware = (
    _req: unknown,
    res: { setHeader: (name: string, value: string) => void },
    next: () => void,
  ) => {
    applyLocalSecurityHeaders(res as never)
    next()
  }
  return {
    name: 'local-security-headers',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const usdaKey = usdaApiKeyFromEnv({
    ...env,
    USDA_FDC_API_KEY: process.env.USDA_FDC_API_KEY ?? env.USDA_FDC_API_KEY ?? '',
  })
  const openaiKey = openaiApiKeyFromEnv({
    ...env,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY ?? env.OPENAI_API_KEY ?? '',
  })

  return {
    plugins: [
      react(),
      tailwindcss(),
      localSecurityHeaders(),
      usdaFoodProxy(usdaKey),
      barcodeLookupProxy(),
      mealParseProxy(openaiKey),
      mealPhotoProxy(openaiKey),
    ],
    server: {
      cors: false,
    },
    preview: {
      cors: false,
    },
  }
})
