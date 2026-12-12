import { useEffect, useRef, useState } from 'react'
import { Users, X } from 'lucide-react'
import { WifiCounter } from '../counter/CrowdCounter'
import { detect } from '../counter/detector'
import type { Park } from './park'
export function ParkPanel({ park }: { park: Park }) {
  const { sample: s, setCamera, setWifi } = park
  const [open, show] = useState(false)
  const [video, start] = useState<'demo' | 'camera'>()
  const [error, fail] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!video || !canvas.current) return
    const stop = detect(video, canvas.current, setCamera, (message) => {
      fail(message)
      start(undefined)
    })
    return () => {
      stop()
      setCamera(null)
    }
  }, [video, setCamera])
  useEffect(
    () => () => {
      setCamera(null)
      setWifi(null)
    },
    [setCamera, setWifi],
  )
  function close() {
    show(false)
    start(undefined)
    setWifi(null)
    fail('')
  }
  const synthetic = s.cameraLabel === 'Synthetic' && s.wifiLabel === 'Synthetic'
  return (
    <>
      {!open ? (
        <button className="park-chip" onClick={() => show(true)}>
          <Users size={16} />
          Park · {s.percent}% <small>{synthetic ? 'Synthetic' : 'Sources'}</small>
        </button>
      ) : (
        <section
          className="park-panel stack"
          aria-label="Park crowd"
          onKeyDown={(e) => {
            if (e.key === 'Escape') close()
          }}
        >
          <div className="row apart">
            <strong>Kanakakkunnu grounds</strong>
            <button className="btn" onClick={close} aria-label="Close park sensors">
              <X size={16} />
            </button>
          </div>
          <div className="row apart">
            <b>
              {s.total} / {s.capacity} visitors
            </b>
            <strong>
              {s.percent}% · {s.level}
            </strong>
          </div>
          <div className="park-zones">
            <div>
              Camera zone<b>{s.camera}</b>
              {video === 'demo' && s.cameraLabel === 'YOLOX' ? 'YOLOX · clip' : s.cameraLabel}
            </div>
            <div>
              Outside camera<b>{s.wifi}</b>Wi-Fi · {s.wifiLabel}
            </div>
          </div>
          <small>
            Outdoor positions are illustrative. Indoor counts use QR gates. Closing stops local inputs.
          </small>
          <div className="row wrap">
            {video ? (
              <button className="btn" onClick={() => start(undefined)}>
                Stop YOLOX
              </button>
            ) : (
              <>
                {(['demo', 'camera'] as const).map((v) => (
                  <button
                    className="btn"
                    key={v}
                    onClick={() => {
                      fail('')
                      start(v)
                    }}
                  >
                    {v === 'demo' ? 'Run YOLOX clip' : 'Use camera'}
                  </button>
                ))}
              </>
            )}
          </div>
          {video && <canvas ref={canvas} style={{ width: '100%', maxHeight: 160, objectFit: 'contain' }} />}
          {error && <small role="alert">{error}</small>}
          <details>
            <summary>Wi-Fi · uncovered area only</summary>
            <p>Use a dedicated access point outside camera coverage to avoid counting people twice.</p>
            <WifiCounter capacity={s.capacity - s.cameraCap} onEstimate={setWifi} />
          </details>
        </section>
      )}
    </>
  )
}
