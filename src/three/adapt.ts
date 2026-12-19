// 漫游时的自动曝光（人眼适应）：进屋整体提亮，窗外亮的地方过曝发白；从屋里走到窗边又慢慢收回去。
//
// 全在 GPU 上，不读回像素（readPixels 会让 CPU 等 GPU，每帧都卡一下）：
//   1. 测光：调色之前的画面缩成 32×32，每格取 4×4 个点的亮度（显示空间），记 log2 平均；中间的格子权重大（眼睛看着画面中间）。
//      亮度先封顶（BRIGHT_CAP）：窗外、天空再亮也只算到这么亮，一扇大窗不会把整屋压暗——屋里照常提亮，窗外就过曝发白；
//   2. 缩减：32 → 8 → 2，一格一格加起来（加权和、权重和分开存，最后才除）；
//   3. 适应：2×2 加起来得到这一帧的平均亮度，和上一帧适应到的值按时间常数靠拢（变暗快、变亮慢，像眼睛），写进 1×1 的目标；
//   4. 调色那一遍（post.ts GradeShader）读这个 1×1 的值算增益。
// 测的是调色之前的画面，增益在调色里乘：测量不受增益影响，不会自己追着自己振荡。
// 这一遍不画到画面上（needsSwap = false），后面的调色照常读同一张输入。

import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js'

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4( position.xy, 0.0, 1.0 );
}`

/** 测光格子数（每边） */
const GRID = 32
/** 测光时亮度的上限（显示空间） */
const BRIGHT_CAP = 0.7
/** 变暗（走到窗边、亮处）和变亮（进屋、暗处）的速度：1 / 秒 */
const RATE_DOWN = 3.2
const RATE_UP = 1.3

const MEASURE = /* glsl */ `
uniform sampler2D tDiffuse;
varying vec2 vUv;
void main() {
  float s = 0.0;
  for ( int y = 0; y < 4; y ++ )
    for ( int x = 0; x < 4; x ++ ) {
      vec2 o = ( vec2( float( x ), float( y ) ) + 0.5 ) / 4.0 - 0.5;
      vec3 c = texture2D( tDiffuse, vUv + o / ${GRID}.0 ).rgb;
      s += log2( clamp( dot( max( c, 0.0 ), vec3( 0.2126, 0.7152, 0.0722 ) ), 1.0 / 256.0, ${BRIGHT_CAP} ) );
    }
  // 中间重、边上轻（四角只算四分之一）
  float w = 1.0 - 0.75 * smoothstep( 0.15, 0.7, length( vUv - 0.5 ) );
  gl_FragColor = vec4( s / 16.0 * w, w, 0.0, 1.0 );
}`

/** n×n 的格子加成一格（输出是输入的 1 / n） */
const reduce = (n: number) => /* glsl */ `
uniform sampler2D tSrc;
void main() {
  ivec2 b = ivec2( gl_FragCoord.xy ) * ${n};
  vec2 s = vec2( 0.0 );
  for ( int y = 0; y < ${n}; y ++ )
    for ( int x = 0; x < ${n}; x ++ ) s += texelFetch( tSrc, b + ivec2( x, y ), 0 ).rg;
  gl_FragColor = vec4( s, 0.0, 1.0 );
}`

const ADAPT = /* glsl */ `
uniform sampler2D tSrc;
uniform sampler2D tPrev;
uniform float uDt;
uniform float uReset;
void main() {
  vec2 s = texelFetch( tSrc, ivec2( 0, 0 ), 0 ).rg + texelFetch( tSrc, ivec2( 1, 0 ), 0 ).rg
    + texelFetch( tSrc, ivec2( 0, 1 ), 0 ).rg + texelFetch( tSrc, ivec2( 1, 1 ), 0 ).rg;
  float cur = s.x / max( s.y, 1e-4 );
  float prev = texelFetch( tPrev, ivec2( 0, 0 ), 0 ).r;
  // 上一帧的值坏了（第一次、NaN）就直接取这一帧的
  if ( uReset > 0.5 || isnan( prev ) || isinf( prev ) ) prev = cur;
  float rate = cur < prev ? ${RATE_DOWN.toFixed(2)} : ${RATE_UP.toFixed(2)};
  gl_FragColor = vec4( mix( prev, cur, 1.0 - exp( -uDt * rate ) ), 0.0, 0.0, 1.0 );
}`

const target = (n: number) =>
  new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })

const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false })

export class AdaptPass extends Pass {
  /** 适应到的 log2 平均亮度（1×1，r 通道）：调色那一遍的 uniform，每帧换成新写的那张 */
  readonly result: THREE.IUniform<THREE.Texture | null> = { value: null }
  /** 下一帧不渐变、直接取当前的亮度（刚进漫游） */
  reset = true
  private quad = new FullScreenQuad()
  private t32 = target(GRID)
  private t8 = target(GRID / 4)
  private t2 = target(GRID / 16)
  private adapt: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [target(1), target(1)]
  private measure = material(MEASURE, { tDiffuse: { value: null } })
  private r4 = material(reduce(4), { tSrc: { value: null } })
  private step = material(ADAPT, { tSrc: { value: null }, tPrev: { value: null }, uDt: { value: 0 }, uReset: { value: 1 } })
  private last = 0

  constructor() {
    super()
    this.needsSwap = false
  }

  render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    const now = performance.now()
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0
    this.last = now
    const draw = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => {
      this.quad.material = m
      renderer.setRenderTarget(to)
      this.quad.render(renderer)
    }
    this.measure.uniforms.tDiffuse.value = read.texture
    draw(this.measure, this.t32)
    this.r4.uniforms.tSrc.value = this.t32.texture
    draw(this.r4, this.t8)
    this.r4.uniforms.tSrc.value = this.t8.texture
    draw(this.r4, this.t2)
    const [prev, next] = this.adapt
    const u = this.step.uniforms
    u.tSrc.value = this.t2.texture
    u.tPrev.value = prev.texture
    u.uDt.value = dt
    u.uReset.value = this.reset ? 1 : 0
    draw(this.step, next)
    this.adapt = [next, prev]
    this.result.value = next.texture
    this.reset = false
  }

  /** 停了一阵再开：时间不从上次接着算 */
  pause() {
    this.last = 0
    this.reset = true
  }

  dispose() {
    for (const t of [this.t32, this.t8, this.t2, ...this.adapt]) t.dispose()
    for (const m of [this.measure, this.r4, this.step]) m.dispose()
    this.quad.dispose()
  }
}
