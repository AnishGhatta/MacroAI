import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import AppErrorBoundary from './components/ui/AppErrorBoundary.tsx'
import { ThemeProvider } from './theme/ThemeProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <AppErrorBoundary onReset={() => window.location.reload()} resetLabel="Reload">
        <App />
      </AppErrorBoundary>
    </ThemeProvider>
  </StrictMode>,
)
