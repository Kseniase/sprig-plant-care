import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, ScanLine, Sprout } from 'lucide-react'
import { Dialog } from './ui.tsx'
import { CameraButtons } from './PhotoTools.tsx'
import { analyzePhoto, preparePhoto, type PhotoStep } from './scan.ts'
import type { PhotoReport, PictureIssue } from './vision.ts'

export type ViewKind = 'leaf' | 'whole'
export type View = { photo: string; report: PhotoReport }
export function AnotherView({
  initial,
  close,
  add,
  previous,
  feedback,
  stages,
}: {
  initial: ViewKind
  close: () => void
  add: (kind: ViewKind, v: View) => void
  previous: (string | undefined)[]
  feedback: Record<PictureIssue, [string, string]>
  stages: Record<PhotoStep, string>
}) {
  const [kind, setKind] = useState(initial)
  const [stage, setStage] = useState<PhotoStep>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState<File>()
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  async function read(file: File) {
    controller.current?.abort()
    const task = new AbortController()
    controller.current = task
    const { signal } = task
    setError('')
    setStage('opening')
    setRetry(undefined)
    try {
      const photo = await preparePhoto(file)
      if (signal.aborted) return
      if (previous.includes(photo)) {
        setError('That’s the same photo. Try a different angle or distance.')
        return
      }
      const reading = await analyzePhoto(photo, setStage, signal)
      if (signal.aborted) return
      if (!reading.ok) {
        setError(feedback[reading.reason].join('. '))
        return
      }
      add(kind, { photo, report: reading.report })
    } catch (err) {
      if (signal.aborted) return
      setError(
        err instanceof Error && /choose|photo|MB|JPEG/i.test(err.message)
          ? err.message
          : 'This view couldn’t be checked. Try again or keep your first photo.',
      )
      setRetry(file)
    } finally {
      if (!signal.aborted) setStage(undefined)
    }
  }
  const changing = !!previous[1]
  return (
    <Dialog title={changing ? 'Replace one view' : 'Add a second photo'} onClose={close}>
      <div className="add-view">
        <p>Choose the view you’re adding. Use the same plant in both photos.</p>
        <div className="photo-tabs" role="group" aria-label="View to add">
          <button aria-pressed={kind === 'whole'} onClick={() => setKind('whole')} disabled={!!stage}>
            <Sprout size={19} /> Whole plant
          </button>
          <button aria-pressed={kind === 'leaf'} onClick={() => setKind('leaf')} disabled={!!stage}>
            <ScanLine size={19} /> Leaf detail
          </button>
        </div>
        <p className="hint">
          {kind === 'whole'
            ? 'Fit the whole plant in the frame, including the stems. This helps identify it.'
            : 'Fill the frame with the affected leaf and a little healthy tissue. Sprig will mark this photo.'}
        </p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {stage ? (
          <p className="reading-view" role="status">
            <LoaderCircle size={22} className="spin" />
            {stages[stage]}
          </p>
        ) : (
          <>
            {retry && (
              <button className="btn full" onClick={() => void read(retry)}>
                Try again
              </button>
            )}
            <CameraButtons pick={file => void read(file)} />
          </>
        )}
      </div>
    </Dialog>
  )
}
