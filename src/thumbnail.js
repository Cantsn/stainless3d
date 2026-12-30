import { OrthographicCamera, Vector3 } from 'three'
import { makeRenderer } from './metal'
import { part } from './part'

// Keep just the last thumbnail. Do not retain a WebGL context for every export.
let cached = null,
  value = ''
export function preview(p) {
  const key = JSON.stringify(p)
  if (key === cached) return value
  const canvas = document.createElement('canvas'),
    renderer = makeRenderer(canvas)
  const g = part(p)
  const s = Math.hypot(g.w, g.d, g.h) * 0.53
  const eye = new Vector3(-0.52, -0.85, 0.72).normalize()
  const target = new Vector3(
    ((Number(p.edges[1]) - Number(p.edges[3])) * g.off) / 2,
    ((Number(p.edges[2]) - Number(p.edges[0])) * g.off) / 2,
    g.h / 2,
  )
  const camera = new OrthographicCamera(-s, s, s, -s, 0.1, s * 8)
  camera.up.set(0, 0, 1)
  camera.position.copy(target).addScaledVector(eye, s * 4)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  renderer.draw(p, camera, 548, 548, eye)
  value = canvas.toDataURL('image/png')
  renderer.dispose()
  canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  cached = key
  return value
}
