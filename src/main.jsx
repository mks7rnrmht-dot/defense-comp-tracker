import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/themes.css'
import './styles/app.css'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import App from './App.jsx'

if (!window.kivotactMoving) {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
}
