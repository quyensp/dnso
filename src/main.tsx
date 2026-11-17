import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './index.css'
import { invariantsRun, validateFixtures } from './mock/validateFixtures'
import { checkNaming } from './features/files/naming.check'

if (import.meta.env.DEV) {
  const violations = validateFixtures()
  if (violations.length > 0) violations.forEach((v) => console.error(`[validateFixtures] ${v}`))
  else console.info(`[validateFixtures] OK: ${invariantsRun} invariant sạch`)
  // R-150: kiểm nhanh quy tắc đặt tên file.
  const naming = checkNaming()
  if (naming.failures.length > 0) naming.failures.forEach((f) => console.error(`[naming] ${f}`))
  else console.info(`[naming] OK: ${naming.cases} ca đặt tên đúng quy tắc v02`)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
