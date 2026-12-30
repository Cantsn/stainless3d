import * as T from 'three'
import { materials, part } from './part.js'
import { sheetGeometry } from './model.js'

// A procedural brushed finish in sheet coordinates. Broad studio reflections
// stay smooth at any zoom level and follow the camera while orbiting.
const vs = `
attribute float kind;
varying vec3 P, N;
varying float K;
void main(){
  P=position; N=normal; K=kind;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fs = `
varying vec3 P, N;
varying float K;
uniform vec3 tint, eye, dims;
uniform vec4 flanges;
uniform float thickness;
float noise(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z)-.5;
}
float peak(float x, float w){return exp(-x*x/(w*w));}
float brush(vec2 pt) {
  vec2 cell=floor(pt), f=fract(pt);
  return mix(mix(noise(cell),noise(cell+vec2(1,0)),f.x),mix(noise(cell+vec2(0,1)),noise(cell+1.),f.x),f.y);
}
void main(){
  vec3 n=normalize(N);
  vec3 r=reflect(-eye,n);
  vec3 uv=P/dims;
  float x=uv.x, y=uv.y, z=uv.z;
  float sweep=x-.65*y+.42*eye.x+.19;
  float dir=abs(n.x)>.5?y:x;
  float q=dir+.18*eye.x+.18*z;
  float light=.76;
  float line=P.y;
  if(K<.5) {
    light=.775+.145*peak(sweep+.22,.28)+.06*peak(sweep-.44,.17)-.116*peak(sweep-.17,.20)-.087*peak(sweep+.67,.23)+.032*y;
    vec4 dist=vec4(P.y+dims.y*.5,dims.x*.5-P.x,dims.y*.5-P.y,P.x+dims.x*.5);
    float scale=max(1.,min(dims.z*.62,min(dims.x,dims.y)*.13));
    if(n.z>0.){
      light-=dot(flanges, .16*exp(-dist/scale)+.103*exp(-dist/(.11*scale)));
    }
  } else if(K<2.5){
    bool end=abs(n.x)>.5;
    line=P.z;
    if (K<1.5) {
      light=end?.39:.56;
      light+=.18*peak(q+.3,.16)+.16*peak(q-.32,.22)-.12*peak(q-.03,.17)+.13*(z-.5);
    } else {
      light=end?.59:.685;
      light+=.29*peak(q+.26,.2)+.15*peak(q-.46,.16)-.17*peak(q-.12,.2)+.22*(z-.5);
    }
    light-=.16*peak(z,.23);
    light+=.14*smoothstep(.957,1.,z);
    light+=.04*r.y;
  } else if(K<3.5) {
    light=.39+.53*abs(n.z)+.07*n.x+.12*peak(dir-.1,.21);
    if(n.z>.99) light=.935+.095*sin(9.*dir+3.*r.x);
  } else if(K<4.5) {
    line=P.z;
    light=.46+.32*peak(r.z-.72,.26)+.45*peak(r.z+.16,.17)-.2*peak(r.z+.55,.12)+.12*n.z+.09*sin(8.*dir);
    if(n.z<0.)light-=.08;
  } else {light=.25+.17*n.y;}
  float m=abs(n.x)>.5?P.y:P.x;
  vec2 tex=vec2(m,line)*310./max(dims.x,dims.y);
  float grain=brush(tex*vec2(.09,4.43))*.072+brush(tex*vec2(.031,7.15))*.047+noise(gl_FragCoord.xy)*.031;
  vec3 col=vec3(light-.025,light-.004,light+.024)+grain;
  gl_FragColor=vec4(col*tint,1.);
}`

export function makeRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true })
  const renderer = gl ? new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true }) : null
  const scene = new T.Scene()
  const material = new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: {} })
  let mesh, cached, edges
  const ink = new T.LineBasicMaterial({ color: 0x273442, opacity: 0.52, transparent: true })
  function draw(p, cam, width, height, eye) {
    const g = part(p)
    if (cached !== p) {
      mesh?.geometry.dispose()
      edges?.geometry.dispose()
      scene.clear()
      mesh = new T.Mesh(sheetGeometry(p), material)
      edges = new T.LineSegments(new T.EdgesGeometry(mesh.geometry, 12), ink)
      scene.add(mesh, edges)
      cached = p
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (!renderer) return software(canvas, mesh, cam, width, height, dpr, p)
    material.uniforms = {
      tint: { value: new T.Vector3(...materials[p.material].rgb) },
      eye: { value: eye },
      dims: { value: new T.Vector3(g.x, g.y, g.h) },
      flanges: { value: new T.Vector4(...p.edges.map(Number)) },
      thickness: { value: p.t },
    }
    material.uniformsNeedUpdate = true
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr)
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr))
      renderer.setSize(width, height, false)
    renderer.render(scene, cam)
  }
  return {
    draw,
    dispose: () => {
      renderer?.dispose()
      mesh?.geometry.dispose()
      edges?.geometry.dispose()
      material.dispose()
      ink.dispose()
    },
  }
}

// Project the same triangles on computers that have WebGL disabled.
function software(canvas, mesh, camera, w, h, dpr, p) {
  canvas.width = w * dpr
  canvas.height = h * dpr
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  const attrs = mesh.geometry.attributes,
    triangles = []
  for (let i = 0; i < attrs.position.count; i += 3) {
    const pt = (j) => new T.Vector3().fromBufferAttribute(attrs.position, i + j).project(camera)
    const a = pt(0),
      b = pt(1),
      c = pt(2)
    if ((b.x - a.x) * (c.y - a.y) < (c.x - a.x) * (b.y - a.y)) continue
    const n = new T.Vector3().fromBufferAttribute(attrs.normal, i)
    const k = attrs.kind.getX(i)
    triangles.push({
      pts: [a, b, c],
      z: a.z + b.z + c.z,
      light: k === 0 ? 205 : k === 3 ? 220 : 151 + 48 * n.z + 36 * n.x + 18 * n.y,
    })
  }
  triangles.sort((a, b) => b.z - a.z)
  for (const { pts, light } of triangles) {
    const grad = ctx.createLinearGradient(0, 0, w, h * 0.32)
    for (const [r, v] of [
      [0, -48],
      [0.35, 28],
      [0.6, -25],
      [1, 24],
    ]) {
      const col = materials[p.material].rgb.map((f, i) => Math.round((light + v + i * 5 - 5) * f))
      grad.addColorStop(r, 'rgb(' + col + ')')
    }
    ctx.fillStyle = ctx.strokeStyle = grad
    ctx.beginPath()
    for (const pt of pts) ctx.lineTo(((pt.x + 1) * w) / 2, ((1 - pt.y) * h) / 2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
}
