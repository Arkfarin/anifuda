import {createRoot} from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './globals.css'
import './insights.css'
import App from './ui'

createRoot(document.getElementById('root')!).render(<App />)
