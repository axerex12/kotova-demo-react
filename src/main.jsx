import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted brand fonts (as kotova.fi does): no request to an outside font service.
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/700.css'
import '@fontsource/nunito-sans/700.css'
import '@fontsource/nunito-sans/900.css'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
