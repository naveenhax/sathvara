import { useEffect, useRef, useState } from 'react'
import { scanSocket, getScanLogs } from '../api/client.js'

const MAX_LINES = 10000

export default function LiveTerminal({ scanId, onComplete }) {
  const [lines, setLines] = useState([])
  const [connected, setConnected] = useState(false)
  const bodyRef = useRef(null)
  const wsRef = useRef(null)

  useEffect(() => {
    if (!scanId) return
    
    setLines([]) // Clear old logs when viewing a new scan
    setConnected(false)
    let isMounted = true
    
    getScanLogs(scanId, 0, MAX_LINES).then(res => {
      if (isMounted && res.data?.data?.logs?.length > 0) {
        setLines(res.data.data.logs)
      }
    }).catch(console.error)

    const ws = scanSocket(scanId)
    wsRef.current = ws

    ws.onopen = () => setConnected(true)
    ws.onclose = () => setConnected(false)
    ws.onerror = () => setConnected(false)

    ws.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data)
        setLines(prev => {
          const next = [...prev, data]
          return next.length > MAX_LINES ? next.slice(-MAX_LINES) : next
        })

        if (['scan_complete', 'scan_error', 'scan_stopped', 'status_update', 'phase'].includes(data.event)) {
          onComplete?.(data)
        }
      } catch (err) {
        console.error('WS parse error:', err)
      }
    }

    return () => {
      ws.close()
    }
  }, [scanId])

  // Auto-scroll
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    }
  }, [lines])

  const getLineClass = (line) => {
    if (line.event === 'phase') return 'terminal-line phase'
    if (line.line?.includes('[ERROR]') || line.line?.includes('[TIMEOUT]') || line.line?.includes('❌')) return 'terminal-line error'
    if (line.line?.includes('[SKIP]')) return 'terminal-line skip'
    return 'terminal-line'
  }

  const downloadLogs = () => {
    const text = lines.map(l => `[${l.timestamp || ''}] ${l.line}`).join('\n')
    const blob = new Blob([text], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `scan_${scanId}_logs.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="terminal">
      <div className="terminal-header">
        <div className="terminal-dots">
          <span className="terminal-dot red"></span>
          <span className="terminal-dot yellow"></span>
          <span className="terminal-dot green"></span>
        </div>
        <span className="terminal-title">
          {connected ? `LIVE — scan:${scanId?.slice(0, 8)}` : scanId ? 'DISCONNECTED' : 'AWAITING SCAN'}
        </span>
        <div style={{ display: 'flex', gap: '8px' }}>
          {lines.length > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={downloadLogs}>↓ Logs</button>
          )}
          {lines.length > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={() => setLines([])}>Clear</button>
          )}
        </div>
      </div>
      <div className="terminal-body" ref={bodyRef}>
        {lines.length === 0 ? (
          <div style={{ color: 'var(--text-muted)' }}>
            <span style={{ color: 'var(--ice-primary)' }}>⚡ SATHVARA</span> — Ready for orders.
            <span className="terminal-cursor"></span>
          </div>
        ) : (
          lines.map((l, i) => (
            <div key={i} className={getLineClass(l)}>{l.line}</div>
          ))
        )}
        {lines.length > 0 && connected && <span className="terminal-cursor"></span>}
      </div>
    </div>
  )
}
