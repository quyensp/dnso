import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './index.css'
import { invariantsRun, validateFixtures } from './mock/validateFixtures'

if (import.meta.env.DEV) {
  const violations = validateFixtures()
  if (violations.length > 0) violations.forEach((v) => console.error(`[validateFixtures] ${v}`))
  else console.info(`[validateFixtures] OK: ${invariantsRun} invariant sạch`)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
