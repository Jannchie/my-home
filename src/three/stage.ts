// 渲染舞台：渲染器、暖色灯光、相机取景。沙盘、素材预览、缩略图共用。

import * as THREE from 'three'
import { profiles, renderRatio, type RenderQuality } from './graphics'
import { outlineUniforms, setMaxAnisotropy } from './toon'
import { beginReflectFrame, prerenderReflections } from './reflectFrame'

export interface Stage {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  sun: THREE.DirectionalLight
  hemi: THREE.HemisphereLight
  /** 后处理接管：设置后 render / resize 交给它（见 post.ts），为 null 时直接 renderer.render */
  post: PostHook | null
  /** 描边宽度倍数（漫画等画面效果会加粗） */
  outlineScale: number
  render: () => void
  resize: (w: number, h: number) => void
  dispose: () => void
}

export interface PostHook {
  render: () => void
  resize: (w: number, h: number) => void
}

/**
 * 阴影边缘的模糊半径（阴影贴图像素）。两档都是 4：省电画质的贴图分辨率减半，边缘在世界里宽一倍，正好掩盖锯齿；
 * 高画质下两层户建约 3–4cm，柔和但不糊（toon.ts 会把过渡再收紧成干净的两档）。
 */
export const SHADOW_RADIUS = 4

/**
 * quality：画质档，像素比、MSAA、各向异性、阴影贴图尺寸都取 graphics.ts 的 profiles（不传按高画质）。
 * 阴影两档都用 PCFShadowMap（three r180 起 PCFSoftShadowMap 已移除，设了也会退回 PCF 并打警告）：
 * r186 的 PCF 按 shadow.radius 在圆盘上取样，toon.ts 又把采样改成固定分布 + 收成干净的两档，边缘柔和不起颗粒。
 * VSM 不用：它要把接收阴影的网格也画进阴影贴图（这里 draw call 是瓶颈），漏光也更明显。
 */
export function createStage(canvas: HTMLCanvasElement, opts: { quality?: RenderQuality; preserve?: boolean; shadowSize?: number } = {}): Stage {
  const profile = profiles[opts.quality ?? 'high']
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: profile.msaa, alpha: true, preserveDrawingBuffer: !!opts.preserve })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, profile.dpr))
  renderer.shadowMap.enabled = true
  setMaxAnisotropy(Math.min(profile.anisotropy, renderer.capabilities.getMaxAnisotropy()))
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  // 透射（写实材质的磨砂玻璃门）每帧要把不透明的东西再画一张带 4× MSAA、mip 的半精度图：半分辨率，填充、多重采样解析和生成 mip 都省四分之三
  // （玻璃粗糙度 0.5，取的本来就是糊过的那几级 mip，只是再糊约半级）
  renderer.transmissionResolutionScale = 0.5
  // 着色器出错检查（getProgramInfoLog）会等编译完成，把并行编译变回同步卡顿：只在开发时开
  renderer.debug.checkShaderErrors = import.meta.env.DEV

  const scene = new THREE.Scene()
  // 世界矩阵每帧在 render 开头更新一次：一帧里有主画面、法线、倒影好几次 renderer.render，默认每次都把整棵场景树重算一遍
  scene.matrixWorldAutoUpdate = false
  const camera = new THREE.PerspectiveCamera(30, 1, 5, 20000)

  // 天光：上方偏暖白、下方是中性米色（底色不能带彩色，否则会渗进墙脚、缝隙里）
  const hemi = new THREE.HemisphereLight('#fff6e8', '#e8dfd2', 1.5)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight('#fff3df', 2.0)
  sun.castShadow = true
  const shadow = opts.shadowSize ?? profile.shadow
  sun.shadow.mapSize.set(shadow, shadow)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.6
  sun.shadow.radius = SHADOW_RADIUS
  scene.add(sun)
  scene.add(sun.target)

  const stage: Stage = {
    renderer,
    scene,
    camera,
    sun,
    hemi,
    post: null,
    outlineScale: 1,
    render() {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2())
      outlineUniforms.uViewport.value.copy(size)
      outlineUniforms.uWidth.value = 1.25 * renderer.getPixelRatio() * stage.outlineScale
      beginReflectFrame()
      scene.updateMatrixWorld()
      if (stage.post) stage.post.render()
      else {
        prerenderReflections(renderer, scene, camera)
        renderer.render(scene, camera)
      }
    },
    resize(w, h) {
      // 画布还没有尺寸（后台标签页、隐藏的面板里挂载）：不动，宽高比是 0 的话取景会算出无穷远、镜头变成 NaN
      if (!(w >= 1 && h >= 1)) return
      renderer.setSize(w, h, false)
      camera.aspect = w / Math.max(1, h)
      camera.updateProjectionMatrix()
      stage.post?.resize(w, h)
    },
    dispose() {
      renderer.dispose()
    },
  }
  return stage
}

/** 运行中切换画质：像素比、阴影贴图尺寸（画布本身的 MSAA 建好后改不了，由后处理的 FXAA 兜底） */
export function setStageQuality(stage: Stage, quality: RenderQuality) {
  const profile = profiles[quality]
  const { renderer, sun } = stage
  const s = renderer.getSize(new THREE.Vector2())
  renderer.setPixelRatio(renderRatio(quality, window.devicePixelRatio, s.x * s.y))
  setMaxAnisotropy(Math.min(profile.anisotropy, renderer.capabilities.getMaxAnisotropy()))
  const size = profile.shadow
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size)
    sun.shadow.map?.dispose()
    sun.shadow.map = null
  }
  renderer.shadowMap.needsUpdate = true
  stage.resize(s.x, s.y)
}

const viewport = new THREE.Vector2()

export function setStageScale(stage: Stage, scale: number, quality: RenderQuality) {
  const s = stage.renderer.getSize(viewport)
  const pr = renderRatio(quality, window.devicePixelRatio, s.x * s.y, scale)
  if (Math.abs(stage.renderer.getPixelRatio() - pr) < 0.01) return false
  stage.renderer.setPixelRatio(pr)
  stage.resize(s.x, s.y)
  return true
}

/** 默认的太阳方向（指向光源）：左后上方 */
const DEFAULT_SUN_DIR = new THREE.Vector3(-0.55, 1.4, -0.9).normalize()

/** 让太阳的阴影相机罩住整个物体；dir 是指向光源的方向（3D 沙盘按时间与朝向算出，见 sky.ts） */
export function fitSun(sun: THREE.DirectionalLight, box: THREE.Box3, dir: THREE.Vector3 = DEFAULT_SUN_DIR) {
  const c = box.getCenter(new THREE.Vector3())
  const r = box.getSize(new THREE.Vector3()).length() / 2 + 20
  sun.position.copy(c).addScaledVector(dir, r * 1.75)
  sun.target.position.copy(c)
  const cam = sun.shadow.camera
  cam.left = -r
  cam.right = r
  cam.top = r
  cam.bottom = -r
  cam.near = 1
  cam.far = r * 4
  cam.updateProjectionMatrix()
}

/** 相机从斜前上方看向物体，距离刚好装下 */
export function frameCamera(camera: THREE.PerspectiveCamera, box: THREE.Box3, dir = new THREE.Vector3(0.62, 0.78, 1).normalize(), margin = 1.15) {
  const c = box.getCenter(new THREE.Vector3())
  const r = box.getSize(new THREE.Vector3()).length() / 2
  const fov = (camera.fov * Math.PI) / 180
  // 宽高比无效（画布没有尺寸）按 1 算，镜头位置总是有限值；调用方等尺寸正常后再取景一次
  const aspect = camera.aspect > 0 && Number.isFinite(camera.aspect) ? camera.aspect : 1
  const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * aspect))
  const d = (r * margin) / Math.sin(fit / 2)
  camera.position.copy(c).addScaledVector(dir, d)
  camera.lookAt(c)
  return c
}
