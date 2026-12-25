// 预览页的画面效果（?look=real | anime | figure …）：不给就是素材库缩略图的样子（三档色阶，不过后处理）。
// 灯光基调按沙盘白天的画法（Sandbox3D.vue applyLights）取一份，用来查某种光照下材质对不对，不追求和沙盘逐像素一致。
import { setAnimeLook } from '../three/anime'
import { attachPost, LOOK_MAP, REAL_LIGHTING } from '../three/post'
import type { Stage } from '../three/stage'

/** 多帧累积（抗锯齿）画几帧：静态截图不等画面自己收敛 */
const FRAMES = 12

/** 按画面效果接上后处理，返回「画一张」的函数 */
export function applyLook(stage: Stage, id: string | null, bg = '#f3efe8') {
  if (!id) return () => stage.render()
  const look = [...LOOK_MAP.values()].find((l) => l.id === id)
  if (!look) throw new Error(`没有画面效果 ${id}（可选 ${[...LOOK_MAP.keys()].join('、')}）`)
  const tone = look.lighting ?? (look.material === 'real' ? REAL_LIGHTING : undefined)
  stage.hemi.intensity *= tone?.hemi ?? 1
  stage.sun.intensity *= tone?.sun ?? 1
  setAnimeLook(!look.material, 0, look.illust ?? 0)
  const post = attachPost(stage)
  // 间接光、天空、雾、移轴要有房子才有意义，单件预览不开
  post.setLook({ ...look, gi: 0, fog: undefined, clouds: undefined, tilt: undefined, sky: false, bg: [bg, bg, bg], grade: { ...look.grade, vignette: 0 } })
  return () => {
    post.restart(true)
    for (let i = 0; i < FRAMES; i++) stage.render()
  }
}
