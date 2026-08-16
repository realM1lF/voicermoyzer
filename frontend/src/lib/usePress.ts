import { onUnmounted, ref } from 'vue'
import { springTo, type SpringHandle } from './spring'

export function usePress(fire: () => void) {
  const scale = ref(1)
  let spring: SpringHandle | null = null

  function reduced() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  function down(event: PointerEvent) {
    if (event.button !== 0) return
    const target = event.currentTarget
    if (target instanceof HTMLButtonElement && target.disabled) return
    spring?.stop()
    if (!reduced()) scale.value = 0.94
    fire()
  }

  function up() {
    if (reduced()) {
      scale.value = 1
      return
    }
    spring?.stop()
    spring = springTo(scale.value, 1, (value) => {
      scale.value = value
    }, { damping: 1, response: 0.3 })
  }

  onUnmounted(() => spring?.stop())

  return { scale, down, up }
}
