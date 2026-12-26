// These three visual vocabularies belong to the demo, not to the teaching engine.
export function validateScene(scene) {
  if (scene === undefined) return
  switch (scene.kind) {
    case 'blocks':
      if (![1, 2, 3].includes(scene.back)) throw new RangeError('后排位置应为 1、2 或 3')
      break
    case 'clues':
      if (typeof scene.text !== 'string' || !scene.text.trim()) throw new TypeError('请写下故事线索')
      break
    case 'directions':
      if (!Array.isArray(scene.items) || scene.items.length !== 3 ||
        !scene.items.every(item => ['circle', 'square', 'triangle'].includes(item?.shape) &&
          ['blue', 'gold', 'red'].includes(item.color)) ||
        new Set(scene.items.map(item => item.shape)).size !== 3) {
        throw new TypeError('请各放一张圆形、正方形和三角形卡片，并指定颜色')
      }
      break
    default:
      throw new TypeError('这个场景还没有对应的绘制方法')
  }
}
