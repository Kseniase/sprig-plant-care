import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowUpRight,
  Camera,
  Crop,
  Images,
  LockKeyhole,
  Maximize2,
  ScanLine,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { asset, Dialog, useApp } from './ui.tsx'
import type { Mark, PhotoReport, VisualSign } from './vision.ts'
import type { Sign } from './garden.ts'

export function CameraButtons({ pick, retake = false }: { pick: (file: File) => void; retake?: boolean }) {
  const camera = useRef<HTMLInputElement>(null),
    library = useRef<HTMLInputElement>(null)
  function select(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = ''
    if (file) pick(file)
  }
  return (
    <div className="capture-actions">
      <input
        hidden
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Use the back camera"
        onChange={e => select(e.currentTarget)}
      />
      <input
        hidden
        ref={library}
        type="file"
        accept="image/*"
        aria-label="Select from photo library"
        onChange={e => select(e.currentTarget)}
      />
      <button className="btn capture" onClick={() => camera.current?.click()}>
        <Camera />
        {retake ? 'Retake photo' : 'Take photo'}
      </button>
      <button className="btn soft choose" onClick={() => library.current?.click()}>
        <Images />
        Choose photo
      </button>
    </div>
  )
}
export function PhotoHero() {
  const { scan, go } = useApp()
  return (
    <section className="photo-hero" aria-labelledby="photo-start">
      <div className="hero-shot">
        <img
          className="hero-foliage"
          src={asset('sample-monstera.webp')}
          fetchPriority="high"
          alt="A yellow leaf on a green Monstera"
        />
        <div className="photo-shadow" />
        <div className="focus-corners" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <button className="sample-link" onClick={() => scan('sample')}>
          <ScanLine size={17} />
          Try sample
          <ArrowUpRight size={15} />
        </button>
        <div className="photo-message">
          <h1 id="photo-start">
            What’s wrong
            <br />
            with my plant?
          </h1>
          <p>Show the whole plant, then a leaf.</p>
        </div>
      </div>
      <CameraButtons pick={file => scan(file)} />
      <div className="camera-foot">
        <span>
          <LockKeyhole size={14} />
          Photos stay on this device
        </span>
        <button className="text-btn" onClick={() => go('symptoms')}>
          No photo?
        </button>
      </div>
    </section>
  )
}
export const visualTitle: Record<VisualSign, string> = {
  yellow: 'Yellowing',
  brown: 'Brown areas',
  spots: 'Leaf spots',
}
export function markTitle(mark: Mark) {
  if (mark.pattern === 'pale') return 'Pale patch'
  if (mark.pattern === 'texture') return 'Area to inspect'
  if (mark.sign === 'spots') return 'Dark spots'
  return visualTitle[mark.sign]
}
export const markDetail = (m: Mark) => {
  if (m.sign === 'yellow')
    return m.pattern === 'broad'
      ? 'A large area looks yellow. If this is new, check whether it starts on the oldest leaves or affects several at once.'
      : 'This patch looks yellow. Compare it with the leaf’s usual markings, especially on a variegated plant.'
  if (m.sign === 'brown')
    return m.pattern === 'edge'
      ? 'This area runs along an edge. Feel the tip to check whether it’s dry and crisp or still soft.'
      : 'A brown patch stands out. Look at both sides and check whether the patch is spreading.'
  if (m.pattern === 'pale')
    return 'Compare this pale patch with the other leaves. Is there a new powdery coating, or does the same color repeat naturally?'
  if (m.pattern === 'texture')
    return 'The surface here looks different from the rest of the leaf. Check it in daylight for small spots or a change in texture.'
  return m.pattern === 'speckles'
    ? 'Several darker marks stand out against the leaf. Watch for new spots or wet edges.'
    : 'A darker patch stands out from the surrounding leaf. Check whether it is getting larger or feels wet.'
}

function MarkedImage({
  src,
  marks,
  large,
  crop,
  onView,
}: {
  src: string
  marks: Mark[]
  large?: boolean
  crop?: () => void
  onView: (m?: Mark) => void
}) {
  const [aspect, setAspect] = useState(1.4)
  return (
    <div
      className={'mapped-photo' + (large ? ' expanded' : '')}
      style={{ '--aspect': String(aspect) } as CSSProperties}
    >
      <img className="blur-fill" alt="" src={src} aria-hidden="true" />
      <div className="photo-bounds">
        <img
          className="whole-photo"
          src={src}
          alt="Plant being checked"
          onLoad={e => setAspect(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
        />
        {marks.map((mark, i) => (
          <button
            key={mark.sign}
            className={'photo-pin pin-' + mark.sign}
            onClick={() => onView(mark)}
            aria-label={'View ' + (i + 1) + ' · ' + markTitle(mark).toLowerCase() + ' on photo'}
            style={{ left: mark.x * 100 + '%', top: mark.y * 100 + '%' }}
          >
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
      {crop && (
        <button className="crop-open" onClick={crop} aria-label="Focus the photo">
          <Crop size={17} />
          Focus
        </button>
      )}
      {!large && (
        <button className="zoom-shot" aria-label="Enlarge photo" onClick={() => onView()}>
          <Maximize2 size={18} />
        </button>
      )}
    </div>
  )
}
function PhotoZoom({ src, mark, focus }: { src: string; mark?: Mark; focus: boolean }) {
  const viewport = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(focus ? 2.4 : 1)
  const [size, setSize] = useState({ w: 1, h: 1 })
  useLayoutEffect(() => {
    const el = viewport.current
    if (!el) return
    el.scrollLeft = (mark?.x ?? 0.5) * el.scrollWidth - el.clientWidth / 2
    el.scrollTop = (mark?.y ?? 0.5) * el.scrollHeight - el.clientHeight / 2
  }, [zoom, mark, size])
  return (
    <div className="zoom-stage">
      <div
        ref={viewport}
        tabIndex={0}
        role="region"
        aria-label="Pan around the plant photo"
        className="zoom-viewport"
        style={{ '--zoom-ratio': String(size.w / size.h) } as CSSProperties}
      >
        <div className="zoom-content" style={{ width: zoom * 100 + '%' }}>
          <img
            src={src}
            draggable={false}
            alt="Plant photo in detail"
            onLoad={e => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          />
          {mark && (
            <span className="highlight-ring" style={{ left: mark.x * 100 + '%', top: mark.y * 100 + '%' }} />
          )}
        </div>
      </div>
      <div className="zoom-tabs">
        <button aria-label="Zoom out" onClick={() => setZoom(Math.max(1, zoom - 1))} disabled={zoom <= 1}>
          <ZoomOut size={19} />
        </button>
        <button onClick={() => setZoom(zoom === 1 ? 2.4 : 1)}>
          {zoom === 1 ? 'See detail' : 'Show full photo'}
        </button>
        <button aria-label="Zoom in" onClick={() => setZoom(Math.min(4, zoom + 1))} disabled={zoom >= 4}>
          <ZoomIn size={19} />
        </button>
      </div>
    </div>
  )
}
export function PhotoMap({
  photo,
  contextPhoto,
  crop,
  report,
  signs,
  remove,
}: {
  photo: string
  contextPhoto?: string
  crop?: (kind: 'whole' | 'leaf') => void
  report: PhotoReport
  signs: Sign[]
  remove?: (sign: VisualSign) => void
}) {
  const [overview, setOverview] = useState(false)
  const full = !!contextPhoto && overview
  return (
    <>
      {contextPhoto && (
        <div className="photo-tabs" role="group" aria-label="Photo views">
          <button aria-pressed={!full} onClick={() => setOverview(false)}>
            Leaf detail
          </button>
          <button aria-pressed={full} onClick={() => setOverview(true)}>
            Whole plant
          </button>
        </div>
      )}
      <OnePhoto
        key={String(full)}
        crop={crop ? () => crop(full ? 'whole' : 'leaf') : undefined}
        photo={full ? contextPhoto : photo}
        report={report}
        signs={full ? [] : signs}
        remove={full ? undefined : remove}
      />
    </>
  )
}
function OnePhoto({
  photo,
  crop,
  report,
  signs,
  remove,
}: {
  photo: string
  crop?: () => void
  report: PhotoReport
  signs: Sign[]
  remove?: (sign: VisualSign) => void
}) {
  const [open, setOpen] = useState<Mark | true>()
  const marks = report.marks.filter(m => signs.includes(m.sign))
  const current = open === true ? marks[0] : open
  const view = (mark?: Mark) => setOpen(mark || true)
  return (
    <>
      <MarkedImage crop={crop} src={photo} marks={marks} onView={view} />
      {marks.length > 0 && (
        <div className="map-key">
          {marks.map((m, i) => (
            <button key={m.sign} className={'key-item pin-' + m.sign} onClick={() => view(m)}>
              <span>{i + 1}</span>
              {markTitle(m)}
            </button>
          ))}
        </div>
      )}
      {open && (
        <Dialog wide title={current ? markTitle(current) : 'Plant photo'} onClose={() => setOpen(undefined)}>
          <PhotoZoom src={photo} mark={current} focus={open !== true} />
          {current && (
            <div className="mark-notes">
              <p>{markDetail(current)}</p>
              {remove && (
                <button
                  className="btn soft full"
                  onClick={() => {
                    remove(current.sign)
                    setOpen(undefined)
                  }}
                >
                  Ignore this mark
                </button>
              )}
            </div>
          )}
        </Dialog>
      )}
    </>
  )
}
