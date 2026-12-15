import { render } from 'preact'
import './index.css'
import { App } from './ui/App'
import { ErrorBoundary } from './ui/ErrorBoundary'

render(<ErrorBoundary><App /></ErrorBoundary>, document.getElementById('app')!)
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
