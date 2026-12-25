// 素材预览页（素材外观检查用）：
//   单件（scripts/shot-asset.mjs）：?id=素材id&c=配色序号&dir=front|three|left|back|side|sideL|top|low|bottom&bg=色&nohl&open&look=real|anime|…（见 look.ts）
//   拼图（scripts/shot-sheet.mjs）：?ids= / ?match= / ?from=&n= ，参数见 sheet.ts
import * as THREE from 'three'
import { ASSET_MAP } from '../three/assets'
import { furnitureModel } from '../three/house'
import { createStage, fitSun, frameCamera } from '../three/stage'
import { toon } from '../three/toon'
import { applyLook } from './look'
import { DIRS, runSheet } from './sheet'
import { shadowCatcher } from '../three/geo'

const q = new URLSearchParams(location.search)
if (q.has('ids') || q.has('match') || q.has('from') || q.has('cat')) runSheet(q)
else single()

function single() {
  const id = q.get('id') ?? 'va-vase-ribbon'
  const color = Number(q.get('c') ?? 0)
  const dirName = q.get('dir') ?? 'three'
  const bg = q.get('bg')
  if (bg) document.body.style.background = bg

  const canvas = document.getElementById('c') as HTMLCanvasElement
  const stage = createStage(canvas, { preserve: true })
  stage.renderer.shadowMap.autoUpdate = false

  const ground = new THREE.Mesh(new THREE.CircleGeometry(600, 64).rotateX(-Math.PI / 2), shadowCatcher(0.16))
  ground.receiveShadow = true
  stage.scene.add(ground)

  const fill = new THREE.DirectionalLight('#ffffff', 0.35)
  fill.position.set(-1, 1.2, 2)
  stage.scene.add(fill)

  const def = ASSET_MAP.get(id)
  if (!def) throw new Error(`no asset ${id}`)
  const m = furnitureModel({ id: 'preview', asset: id, x: 0, y: 0, rot: 0, color, ...(q.has('open') ? { open: true } : {}) }, { closeUp: true })
  stage.scene.add(m)

  const box = new THREE.Box3().setFromObject(m)
  fitSun(stage.sun, box)
  // 阴影贴图不自动更新（静态画面）：放好模型、对好太阳后要求重画一次，否则阴影贴图是空的，整件东西都算在阴影里、发暗
  stage.renderer.shadowMap.needsUpdate = true
  const dir = new THREE.Vector3(...(DIRS[dirName] ?? DIRS.three)).normalize()
  const c = frameCamera(stage.camera, box, dir, 1.12)
  stage.camera.near = Math.max(1, c.length() * 0.01)
  stage.camera.updateProjectionMatrix()

  function resize() {
    stage.resize(window.innerWidth, window.innerHeight)
  }
  resize()
  window.addEventListener('resize', resize)

  const white = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 6), toon('#ffffff'))
  white.position.set(box.min.x - 10, 14, 0)
  stage.scene.add(white)
  if (q.has('nohl')) stage.scene.traverse((o) => { if (o.userData.isOutline) o.visible = false })
  ;(window as unknown as Record<string, unknown>).__dbg = { palette: def.palettes[color], count: def.palettes.length, mats: [] }

  const render = applyLook(stage, q.get('look'))
  render()
  requestAnimationFrame(() => {
    render()
    document.body.dataset.ready = '1'
    document.title = `${id} · ${def.w}×${def.d}×${def.h} · ${JSON.stringify(def.palettes[color])}`
  })
}
