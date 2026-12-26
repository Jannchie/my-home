// 像素风（post.ts 的 stylize: 'pixel'）。
//
// composer 按每格 2×2 个采样渲染（不开多重采样，四周各多一格的边），之后：
//   PixelPass：每格在 4 个采样里挑一个代表色、在 OKLCh 里量化成色阶，写进一张按格存的历史图；
//     挑之前先用深度把这一格重投影到上一帧，上一帧那一格的颜色和这次挑出的足够接近就沿用（时间上的滞回），
//     挑色在两种颜色间来回跳、色带交界、抖动点都粘在表面上，镜头转动时不闪；
//     上一帧那一格不是同一处表面就不沿用，免得留残影
//   → [显像管]
//   → PixelUp：按整数设备像素一格放大上屏，加上亚格偏移
// 漫游时镜头朝向按一格对应的视角吸附（snapView）：转头时画面内容整格整格地走，不在格子间爬动；
// 吸附掉的那点转角在上屏时按亚格偏移补回来，看起来仍是连续转动（t3ssel8r 那种做法用在旋转上）

import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js'

/** 一格的边长（CSS 像素） */
export const PIXEL_CELL = 2.5
/** 描边粗细倍数：线要盖住至少一个采样，挑色时才不会断 */
export const PIXEL_OUTLINE = 1.15

/** 一格多少设备像素、composer 缓冲有几格（含四周各一格的边） */
export function pixelGrid(pixelRatio: number, buf: THREE.Vector2) {
  const cell = Math.max(2, Math.round(PIXEL_CELL * pixelRatio))
  return { cell, cols: Math.ceil(buf.x / cell) + 2, rows: Math.ceil(buf.y / cell) + 2 }
}

/** 全屏四边形：这里的着色器都按 gl_FragCoord 取整数像素，不要 uv */
const VERT = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`

/** OKLab 互转（输入输出都是 sRGB 编码的 0..1） */
const OKLAB_GLSL = /* glsl */ `
    vec3 srgbToLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
    vec3 linToSrgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    vec3 toOklab(vec3 srgb) {
      vec3 c = srgbToLin(srgb);
      vec3 lms = vec3(
        0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b,
        0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b,
        0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b);
      lms = pow(max(lms, 0.0), vec3(1.0 / 3.0));
      return vec3(
        0.2104542553 * lms.x + 0.7936177850 * lms.y - 0.0040720468 * lms.z,
        1.9779984951 * lms.x - 2.4285922050 * lms.y + 0.4505937099 * lms.z,
        0.0259040371 * lms.x + 0.7827717662 * lms.y - 0.8086757660 * lms.z);
    }
    vec3 fromOklab(vec3 o) {
      vec3 lms = vec3(
        o.x + 0.3963377774 * o.y + 0.2158037573 * o.z,
        o.x - 0.1055613458 * o.y - 0.0638541728 * o.z,
        o.x - 0.0894841775 * o.y - 1.2914855480 * o.z);
      lms = lms * lms * lms;
      return linToSrgb(vec3(
        4.0767416621 * lms.x - 3.3077115913 * lms.y + 0.2309699292 * lms.z,
        -1.2684380046 * lms.x + 2.6097574011 * lms.y - 0.3413193965 * lms.z,
        -0.0041960863 * lms.x - 0.7034186147 * lms.y + 1.7076147010 * lms.z));
    }`

/**
 * 挑色 + 量化，按格跑（一格一个片元，读 composer 缓冲里这一格的 2×2 个采样）。
 * 挑色：有明显更暗的采样（描边、门缝）就用它，1 格宽的线不会断；否则取和其余采样色差总和最小的那个（中心点），
 * 是这一格占多数的颜色，不会挑到边缘上的过渡色。
 * 沿用上一帧：按挑出的那个采样的深度重投影到上一帧，那一格的颜色离挑出的颜色在 KEEP 以内、
 * 或者（不是描边时）离这一格里至少两个采样都在 KEEP 以内，就原样沿用。KEEP 比半档亮度大一点，色带交界也有滞回。
 * 历史图的 alpha 存那一格离镜头多远：和重投影算出的对不上，就是换了表面（前面的东西挪开了、转过去了），不沿用。
 * 量化：亮度分 uLevels 档（交界处用 4×4 Bayer 抖动一点）；暗的档往冷（蓝紫）偏、亮的档往暖（黄）偏，
 * 像像素画的色阶；彩度按比例分档、色相分 36 格，近灰色收成纯灰
 */
const pickShader = /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform sampler2D tPrev;
    uniform vec2 uRes;
    uniform float uLevels;
    uniform float uHist;
    uniform mat4 uReproj;
    uniform vec2 uInvW;
    ${OKLAB_GLSL}
    float bayer(ivec2 p) {
      int i = (p.x & 3) + (p.y & 3) * 4;
      float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
      return (m[i] + 0.5) / 16.0 - 0.5;
    }
    const float TAU = 6.2831853;
    const float KEEP = 0.06;
    // 距离差多少还算同一处表面：离镜头的 1%（半精度存取的误差远小于它），加上这一格里起伏的两倍
    // （重投影会落到旁边一两个采样上，斜着看的面本来就差这么多）。跨着轮廓边的格子起伏大，几乎都算同一处，转动时才不闪
    const float DIST_REL = 0.01;
    const float DIST_SLOPE = 2.0;
    void main() {
      ivec2 cell = ivec2(gl_FragCoord.xy);
      ivec2 hi = ivec2(uRes) - 1;
      vec3 lab[4];
      ivec2 at[4];
      for (int i = 0; i < 4; i++) {
        at[i] = min(cell * 2 + ivec2(i & 1, i >> 1), hi);
        lab[i] = toOklab(texelFetch(tDiffuse, at[i], 0).rgb);
      }
      int dk = 0;
      float sumL = 0.0;
      for (int i = 0; i < 4; i++) {
        sumL += lab[i].x;
        if (lab[i].x < lab[dk].x) dk = i;
      }
      int pick = 0;
      bool line = (sumL - lab[dk].x) / 3.0 - lab[dk].x > 0.25;
      if (line) pick = dk;
      else {
        float best = 1e9;
        for (int i = 0; i < 4; i++) {
          float d = 0.0;
          for (int j = 0; j < 4; j++) d += distance(lab[i], lab[j]);
          if (d < best - 1e-5) { best = d; pick = i; }
        }
      }
      vec3 c = lab[pick];
      // 四个采样离镜头多远（沿视线方向）
      vec4 z;
      for (int i = 0; i < 4; i++) z[i] = texelFetch(tDepth, at[i], 0).x * 2.0 - 1.0;
      vec4 dists = 1.0 / (uInvW.x * z + uInvW.y);
      float dist = dists[pick];
      if (uHist > 0.5) {
        vec4 pc = uReproj * vec4((vec2(at[pick]) + 0.5) / uRes * 2.0 - 1.0, z[pick], 1.0);
        vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
        if (pc.w > 0.0 && all(greaterThanEqual(puv, vec2(0.0))) && all(lessThan(puv, vec2(1.0)))) {
          vec4 prev = texelFetch(tPrev, min(ivec2(puv * uRes) / 2, hi / 2), 0);
          float spread = max(max(dists.x, dists.y), max(dists.z, dists.w)) - min(min(dists.x, dists.y), min(dists.z, dists.w));
          if (abs(pc.w * dist - prev.a) < dist * DIST_REL + spread * DIST_SLOPE) {
            vec3 P = toOklab(prev.rgb);
            int n = 0;
            for (int k = 0; k < 4; k++) n += int(distance(lab[k], P) < KEEP);
            if (distance(c, P) < KEEP || (!line && n >= 2)) {
              gl_FragColor = vec4(prev.rgb, dist);
              return;
            }
          }
        }
      }
      float dith = bayer(cell);
      float L = clamp(floor(c.x * uLevels + 0.5 + dith * 0.14) / uLevels, 0.0, 1.0);
      float C = length(c.yz);
      float h = atan(c.z, c.y);
      // 彩度：近灰色收成纯灰；其余按比例分档（每档约 1.35 倍，米色墙不会跳成橙色），暗部略提一点（暗色不发灰）
      const float CSTEP = 0.3;
      float Cq = C < 0.012 ? 0.0 : exp(floor(log(C) / CSTEP + 0.5) * CSTEP);
      Cq *= 1.0 + 0.15 * smoothstep(0.55, 0.2, L);
      float hq = floor(h / (TAU / 36.0) + 0.5) * (TAU / 36.0);
      vec2 ab = vec2(cos(hq), sin(hq)) * Cq;
      // 色阶的冷暖：暗档偏蓝紫、亮档偏黄（OKLab 的 -b 是蓝、+b 是黄）
      ab += vec2(0.006, 0.02) * (L - 0.6);
      gl_FragColor = vec4(clamp(fromOklab(vec3(L, ab)), 0.0, 1.0), dist);
    }`

/** 按格的结果铺回 composer 缓冲（每格 2×2）：后面的显像管、上屏照常读 composer 缓冲。历史图的 alpha 是距离，不往后传 */
const SPREAD = /* glsl */ `
    uniform sampler2D tDiffuse;
    void main() { gl_FragColor = vec4(texelFetch(tDiffuse, ivec2(gl_FragCoord.xy) / 2, 0).rgb, 1.0); }`

const inv = new THREE.Matrix4()

/** 挑色 + 量化，带上一帧的历史（见文件头） */
export class PixelPass extends Pass {
  /** 这一帧实际渲染用的投影 × 视图矩阵（post.ts 每帧画之前设） */
  readonly viewProj = new THREE.Matrix4()
  private prevViewProj = new THREE.Matrix4()
  /** 按格存的结果（rgb 颜色、a 离镜头多远），这一帧和上一帧来回用 */
  private hist: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  /**
   * 场景的深度，RenderPass 一画完就拷过来（captureDepth）：composer 的两张目标来回用，
   * 后面的 ShaderPass 画全屏四边形时会把挂在目标上的深度图覆盖掉
   */
  private depth: THREE.WebGLRenderTarget
  private hasDepth = false
  private depthCopy: THREE.ShaderMaterial
  private idx = 0
  private valid = false
  private mat: THREE.ShaderMaterial
  private copy: THREE.ShaderMaterial
  private quad: FullScreenQuad

  constructor() {
    super()
    const mk = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
    this.hist = [mk(), mk()]
    this.depth = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
    this.depthCopy = new THREE.ShaderMaterial({
      uniforms: { tDepth: { value: null } },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDepth;
        void main() { gl_FragColor = vec4(texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).x, 0.0, 0.0, 1.0); }`,
      depthTest: false,
      depthWrite: false,
    })
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        tPrev: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uLevels: { value: 12 },
        uHist: { value: 0 },
        uReproj: { value: new THREE.Matrix4() },
        uInvW: { value: new THREE.Vector2() },
      },
      vertexShader: VERT,
      fragmentShader: pickShader,
      depthTest: false,
      depthWrite: false,
    })
    this.copy = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null } }, vertexShader: VERT, fragmentShader: SPREAD, depthTest: false, depthWrite: false })
    this.quad = new FullScreenQuad(this.mat)
  }

  /** 着色器（预编译用） */
  get material() {
    return this.mat
  }

  /** 历史作废，下一帧从头挑 */
  reset() {
    this.valid = false
  }

  /** RenderPass 画完后调用：把这一帧场景的深度拷下来 */
  captureDepth(renderer: THREE.WebGLRenderer, scene: THREE.WebGLRenderTarget) {
    if (!this.enabled || !scene.depthTexture) {
      this.hasDepth = false
      return
    }
    this.depthCopy.uniforms.tDepth.value = scene.depthTexture
    this.quad.material = this.depthCopy
    renderer.setRenderTarget(this.depth)
    this.quad.render(renderer)
    this.hasDepth = true
  }

  setSize(w: number, h: number) {
    this.depth.setSize(w, h)
    for (const t of this.hist) t.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    this.mat.uniforms.uRes.value.set(w, h)
    this.valid = false
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const u = this.mat.uniforms
    const depth = this.hasDepth ? this.depth.texture : null
    this.hasDepth = false
    const cur = this.hist[this.idx]
    u.tDiffuse.value = readBuffer.texture
    u.tDepth.value = depth
    u.tPrev.value = this.hist[1 - this.idx].texture
    u.uHist.value = this.valid && depth ? 1 : 0
    u.uReproj.value.multiplyMatrices(this.prevViewProj, inv.copy(this.viewProj).invert())
    // 透视投影：逆矩阵最后一行的 x、y 项是 0，1 / 离镜头的距离 = 这两项和 NDC 深度的一次式
    u.uInvW.value.set(inv.elements[11], inv.elements[15])
    this.quad.material = this.mat
    renderer.setRenderTarget(cur)
    this.quad.render(renderer)
    this.copy.uniforms.tDiffuse.value = cur.texture
    this.quad.material = this.copy
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer)
    this.quad.render(renderer)
    this.prevViewProj.copy(this.viewProj)
    this.idx = 1 - this.idx
    this.valid = true
  }

  dispose() {
    for (const t of this.hist) t.dispose()
    this.depth.dispose()
    this.depthCopy.dispose()
    this.mat.dispose()
    this.copy.dispose()
    this.quad.dispose()
  }
}

/**
 * 上屏：每 uCell 个设备像素一格（最近邻，不插值）。uShift = 画布像素到 composer 缓冲（设备像素为单位）的偏移：
 * 四周那一格的边，加上漫游时吸附掉的转角折成的亚格偏移
 */
export const PixelUpShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uSrc: { value: new THREE.Vector2(1, 1) },
    uCell: { value: 4 },
    uShift: { value: new THREE.Vector2() },
  },
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uSrc;
    uniform float uCell;
    uniform vec2 uShift;
    void main() {
      ivec2 cell = ivec2(floor((gl_FragCoord.xy + uShift) / uCell));
      gl_FragColor = vec4(texelFetch(tDiffuse, clamp(cell * 2, ivec2(0), ivec2(uSrc) - 1), 0).rgb, 1.0);
    }`,
}

const eul = new THREE.Euler(0, 0, 0, 'YXZ')
const fwd = new THREE.Vector3()
const axis = new THREE.Vector3()
const qInv = new THREE.Quaternion()
const q0 = new THREE.Quaternion()
const view0 = { fullWidth: 0, fullHeight: 0, offsetX: 0, offsetY: 0, width: 0, height: 0 }

/**
 * 像素风这一帧的取景：四周各多渲染一格（setViewOffset，叠在已有的 view offset 上，比如手机底部面板让出的位置），
 * snap 为真时（漫游）把朝向的偏航、俯仰按一格对应的视角吸附。
 * 改的是 camera 本身：draw 画完就还原。shift 写入上屏要用的偏移（设备像素），viewProj 写入实际渲染用的矩阵
 */
export function pixelView(camera: THREE.PerspectiveCamera, buf: THREE.Vector2, grid: { cell: number; cols: number; rows: number }, snap: boolean, shift: THREE.Vector2, viewProj: THREE.Matrix4, draw: () => void) {
  const { cell, cols, rows } = grid
  const W = buf.x
  const H = buf.y
  // setViewOffset 改的是同一个 camera.view 对象：原来的抄一份，画完还原
  const v = camera.view?.enabled ? Object.assign(view0, camera.view) : null
  // view offset 的单位里一个设备像素多大
  const s = v ? v.width / W : 1
  q0.copy(camera.quaternion)
  if (v) camera.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX - cell * s, v.offsetY - cell * s, cols * cell * s, rows * cell * s)
  else camera.setViewOffset(W, H, -cell, -cell, cols * cell, rows * cell)
  camera.updateProjectionMatrix()
  let dx = 0
  let dy = 0
  if (snap) {
    // 焦距（设备像素）：fov 对的是整幅（fullHeight）
    const f = ((v ? v.fullHeight : H) / s / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) * camera.zoom
    const step = cell / f
    eul.setFromQuaternion(camera.quaternion)
    eul.x = Math.round(eul.x / step) * step
    // 抬头 / 低头时，偏航同样的角度在画面中央走得少（× cos 俯仰）：偏航的一步放大，仍是一格
    const yawStep = step / Math.max(0.2, Math.cos(eul.x))
    eul.y = Math.round(eul.y / yawStep) * yawStep
    camera.quaternion.setFromEuler(eul)
    // 原来的视线在吸附后的画面里落在哪：和主点（视轴）差多少就是要补的偏移
    fwd.set(0, 0, -1).applyQuaternion(q0).applyQuaternion(qInv.copy(camera.quaternion).invert()).applyMatrix4(camera.projectionMatrix)
    axis.set(0, 0, -1).applyMatrix4(camera.projectionMatrix)
    dx = ((fwd.x - axis.x) * cols * cell) / 2
    dy = ((fwd.y - axis.y) * rows * cell) / 2
  }
  camera.updateMatrixWorld()
  viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  // 画布像素（左下为原点）→ 缓冲：左边多出一格；缓冲的底边比画布底边低 rows·cell − cell − H
  shift.set(cell + dx, rows * cell - cell - H + dy)
  try {
    draw()
  } finally {
    camera.quaternion.copy(q0)
    if (v) camera.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
