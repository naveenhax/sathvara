import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import Layout from './components/Layout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Projects from './pages/Projects.jsx'
import Execute from './pages/Execute.jsx'
import Findings from './pages/Findings.jsx'
import Config from './pages/Config.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#111118',
            color: '#e8eaed',
            border: '1px solid rgba(255,255,255,0.08)',
            fontFamily: "'Rajdhani', sans-serif",
            fontWeight: 600,
          },
        }}
      />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/execute" element={<Execute />} />
          <Route path="/findings" element={<Findings />} />
          <Route path="/config" element={<Config />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
