import { size, type Box } from './count'

export type Source = 'demo' | 'camera' | { kind: 'camera'; deviceId?: string } | File

// Keep exactly one frame in flight. Paint its boxes on that same frame so
// slow devices never accumulate video or put old boxes over moving people.
export function detect(
  source: Source,
  canvas: HTMLCanvasElement,
  result: (count: number) => void,
  fail: (message: string) => void,
) {
  const video = document.createElement('video')
  video.playsInline = video.muted = video.loop = true
  const frame = document.createElement('canvas')
  const input = document.createElement('canvas')
  const abort = new AbortController()
  let stream: MediaStream | undefined
  let objectURL: string | undefined
  let timer: number | undefined
  let worker: Worker | undefined
  let media: HTMLVideoElement | HTMLImageElement = video

  function stop() {
    abort.abort()
    worker?.terminate()
    clearTimeout(timer)
    stream?.getTracks().forEach((track) => track.stop())
    video.pause()
    video.srcObject = null
    video.removeAttribute('src')
    video.load()
    if (objectURL) URL.revokeObjectURL(objectURL)
    canvas.width = 0
  }
  function error(message: string) {
    if (abort.signal.aborted) return
    stop()
    fail(message)
  }
  function sample() {
    if (abort.signal.aborted) return
    try {
      const width = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth
      const height = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight
      if (!width || !height) throw Error()
      const scale = Math.min(1, 960 / Math.max(width, height))
      frame.width = Math.max(1, Math.round(width * scale))
      frame.height = Math.max(1, Math.round(height * scale))
      frame.getContext('2d')!.drawImage(media, 0, 0, frame.width, frame.height)
      const ratio = size / Math.max(width, height)
      input.width = Math.max(1, Math.round(width * ratio))
      input.height = Math.max(1, Math.round(height * ratio))
      const ctx = input.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(frame, 0, 0, input.width, input.height)
      const pixels = ctx.getImageData(0, 0, input.width, input.height)
      worker!.postMessage(pixels, [pixels.data.buffer])
    } catch {
      error('Unable to read this frame. Try the demo.')
    }
  }
  const isCamera = source === 'camera' || (typeof source === 'object' && !(source instanceof File) && source.kind === 'camera')

  async function start() {
    if (source instanceof File && !source.type.startsWith('video/')) {
      media = new Image()
      media.src = objectURL = URL.createObjectURL(source)
      await media.decode()
    } else {
      if (source instanceof File) {
        video.src = objectURL = URL.createObjectURL(source)
      } else if (source === 'demo') {
        const response = await fetch('/counter/demo.webm', { signal: abort.signal })
        if (!response.ok) throw Error()
        const blob = await response.blob()
        if (abort.signal.aborted) return
        video.src = objectURL = URL.createObjectURL(blob)
      } else {
        const deviceId = typeof source === 'object' ? source.deviceId : undefined
        stream = await navigator.mediaDevices.getUserMedia({
          video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' },
          audio: false,
        })
        if (abort.signal.aborted) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        stream.getVideoTracks()[0].onended = () => error('Camera disconnected.')
        video.srcObject = stream
      }
      video.onerror = () => error('Video playback failed. Try a supported browser.')
      await video.play()
    }
    if (abort.signal.aborted) return
    worker = new Worker(new URL('./yolo.worker.ts', import.meta.url), { type: 'module' })
    const modelError = () =>
      error('Could not load or run YOLOX. Check the local model and WebAssembly support.')
    worker.onerror = modelError
    worker.onmessage = ({ data }: MessageEvent<Box[] | null>) => {
      if (abort.signal.aborted) return
      if (!data) return modelError()
      canvas.width = frame.width
      canvas.height = frame.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(frame, 0, 0)
      ctx.scale(frame.width / input.width, frame.height / input.height)
      ctx.strokeStyle = '#4bffd0'
      ctx.lineWidth = 1.2
      ctx.shadowColor = '#002c26'
      ctx.shadowBlur = 2
      for (const box of data) ctx.strokeRect(box.x, box.y, box.width, box.height)
      result(data.length)
      if (media === video) timer = window.setTimeout(sample, 120)
      else worker?.terminate()
    }
    sample()
  }
  void start().catch(() =>
    error(
      isCamera
        ? 'Camera unavailable. Allow access on HTTPS or localhost, or play the demo.'
        : 'Could not open the media. Try a different file or reload the demo.',
    ),
  )
  return stop
}
