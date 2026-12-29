import { createRoot } from 'react-dom/client'
import App from './App'
import { profile } from './data/profile'
import './index.css'

document.title = `${profile.name}, ${profile.role}`
createRoot(document.getElementById('root')!).render(<App />)
