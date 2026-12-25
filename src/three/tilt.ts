// 翻斗里的东西跟着翻斗翻（SurfaceDef.tilt）：翻斗绕底边的横轴往前倒，里面的鞋也绕同一根轴倒，贴着斗底不动。
// 只改模型的位姿，存档里的位置不变；每次重摆（house.ts placeFurniture 会把转角清回去）之后再调。

import * as THREE from 'three'
import { drawerContents } from '../cabinet'
import type { Furniture, Plan } from '../model'
import { ASSET_MAP } from './assetIndex'
import type { Tilt } from './assetMeta'
import { syncMatrix } from './matrices'

const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const axis = new THREE.Vector3()
const pivot = new THREE.Vector3()
const turn = new THREE.Quaternion()

/** 已经按平放摆好的 obj 跟着柜子的翻斗翻 k（0 = 关着，1 = 开到底）。cab：柜子模型的根节点（和 obj 在同一坐标系里，已摆好） */
export function tiltWithBin(obj: THREE.Object3D, cab: THREE.Object3D, t: Tilt, k: number) {
  if (!k) return
  axis.copy(X).applyAxisAngle(Y, cab.rotation.y)
  pivot.set(0, t.y, t.z).applyAxisAngle(Y, cab.rotation.y).add(cab.position)
  turn.setFromAxisAngle(axis, t.a * k)
  obj.position.sub(pivot).applyQuaternion(turn).add(pivot)
  obj.quaternion.premultiply(turn)
  if (!obj.matrixAutoUpdate) syncMatrix(obj)
}

/** 这件柜子各个翻斗里的东西：[surfaces 下标, 转轴, 东西（连同摆在它们上面的）] */
export function binContents(plan: Pick<Plan, 'furniture'>, cab: Furniture): [number, Tilt, Furniture[]][] {
  return (ASSET_MAP.get(cab.asset)?.surfaces ?? []).flatMap((s, i) => (s.tilt ? [[i, s.tilt, drawerContents(plan, cab, i)] as [number, Tilt, Furniture[]]] : []))
}

/** 整户摆好之后：开着的翻斗柜里的东西一起翻过去（缩略图、宣传片这类一次摆好的场景用；沙盘里单独开合见 Sandbox3D） */
export function tiltOpenBins(plan: Pick<Plan, 'furniture'>, objOf: (id: string) => THREE.Object3D | undefined) {
  for (const cab of plan.furniture) {
    const c = cab.open && objOf(cab.id)
    if (!c) continue
    for (const [, t, items] of binContents(plan, cab))
      for (const f of items) {
        const o = objOf(f.id)
        if (o) tiltWithBin(o, c, t, 1)
      }
  }
}
