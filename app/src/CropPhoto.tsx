import { useEffect, useRef, useState, type PointerEvent, type CSSProperties } from 'react'
import { Crop, LoaderCircle } from 'lucide-react'
import { Dialog } from './ui.tsx'
import { analyzePhoto, type PhotoStep } from './scan.ts'
import type { PictureIssue } from './vision.ts'
import type { View } from './AnotherView.tsx'

const clamp = (value: number, limit: number) => Math.min(1 - limit, Math.max(limit, value))
export function CropPhoto({
  photo,
  close,
  apply,
  feedback,
  stages,
}: {
  photo: string
  close: () => void
  apply: (view: View) => void
  feedback: Record<PictureIssue, [string, string]>
  stages: Record<PhotoStep, string>
}) {
  const image = useRef<HTMLImageElement>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const [size, resize] = useState({ w: 0, h: 0 })
  const [stage, setStage] = useState<PhotoStep>()
  const [problem, setProblem] = useState('')
  const [portion, setPortion] = useState(0.77)
  const [point, setPoint] = useState({ x: 0.5, y: 0.5 })
  const edge = Math.min(size.w, size.h)
  const length = Math.min(edge, Math.max(120, Math.round(portion * edge)))
  const w = length / (size.w || 1),
    h = length / (size.h || 1)
  const x = clamp(point.x, w / 2),
    y = clamp(point.y, h / 2)
  function locate(e: PointerEvent<HTMLElement>) {
    if (stage || !e.isPrimary) return
    const box = e.currentTarget.getBoundingClientRect()
    setPoint({
      x: clamp((e.clientX - box.left) / box.width, w / 2),
      y: clamp((e.clientY - box.top) / box.height, h / 2),
    })
    setProblem('')
  }
  async function inspect() {
    if (!image.current || !edge || stage) return
    const task = new AbortController()
    controller.current = task
    const { signal } = task
    setProblem('')
    setStage('opening')
    try {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = length
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Missing canvas')
      ctx.drawImage(
        image.current,
        Math.round(size.w * x - length / 2),
        Math.round(size.h * y - length / 2),
        length,
        length,
        0,
        0,
        length,
        length,
      )
      const cropped = canvas.toDataURL('image/jpeg', 0.91)
      canvas.width = canvas.height = 1
      const result = await analyzePhoto(cropped, setStage, signal)
      if (signal.aborted) return
      if (!result.ok) {
        setProblem(feedback[result.reason].join('. '))
        return
      }
      apply({ photo: cropped, report: result.report })
    } catch {
      if (!signal.aborted)
        setProblem('This crop couldn’t be checked. Try a larger area or keep the original photo.')
    } finally {
      if (!signal.aborted) setStage(undefined)
    }
  }
  return (
    <Dialog title="Focus the photo" onClose={close} wide>
      <div className="crop-form">
        <p>Tap or drag to frame a single plant or the part of a leaf you want to check.</p>
        <button
          type="button"
          aria-label="Move frame on photo"
          aria-describedby="move-help"
          style={{ '--crop-aspect': String(size.w / (size.h || 1) || 1) } as CSSProperties}
          className="crop-frame"
          disabled={!!stage}
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId)
            locate(e)
          }}
          onPointerMove={e => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) locate(e)
          }}
          onKeyDown={e => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
            e.preventDefault()
            setPoint({
              x: clamp(x + (e.key === 'ArrowLeft' ? -0.05 : e.key === 'ArrowRight' ? 0.05 : 0), w / 2),
              y: clamp(y + (e.key === 'ArrowUp' ? -0.05 : e.key === 'ArrowDown' ? 0.05 : 0), h / 2),
            })
          }}
          onClick={e => {
            if (e.detail === 0) setPoint({ x: 0.5, y: 0.5 })
          }}
        >
          <img
            alt=""
            ref={image}
            src={photo}
            draggable={false}
            onLoad={e => resize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          />
          {edge > 0 && (
            <span
              className="focus-box"
              style={{
                left: (x - w / 2) * 100 + '%',
                top: (y - h / 2) * 100 + '%',
                width: w * 100 + '%',
                height: h * 100 + '%',
              }}
            />
          )}
        </button>
        <span id="move-help" className="visually-hidden">
          Arrow keys move the frame. Press Enter to center it.
        </span>
        <label>
          Frame size
          <input
            type="range"
            min={edge ? Math.max(18, Math.ceil(12000 / edge)) : 18}
            max="100"
            disabled={!!stage || !edge}
            value={Math.round((length * 100) / (edge || 1))}
            onChange={e => {
              setPortion(Number(e.target.value) / 100)
              setProblem('')
            }}
          />
        </label>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        <button className="btn full" onClick={() => void inspect()} disabled={!!stage || !edge}>
          {stage ? (
            <>
              <LoaderCircle className="spin" />
              {stages[stage]}
            </>
          ) : (
            <>
              <Crop />
              Check this area
            </>
          )}
        </button>
      </div>
    </Dialog>
  )
}
