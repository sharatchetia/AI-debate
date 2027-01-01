import React from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import { Screen } from './Arena'
import { request } from './request'
import './index.css'
import './stage.css'
const path = location.pathname.replace(/\/$/, '')
const App =
  path === '/screen'
    ? Screen
    : path === '/audience'
      ? React.lazy(() => import('./Audience'))
      : React.lazy(() => import('./App'))
createRoot(document.getElementById('root')).render(
  <MotionConfig reducedMotion="user">
    <React.Suspense fallback={null}>
      <App api={request} />
    </React.Suspense>
  </MotionConfig>,
)
