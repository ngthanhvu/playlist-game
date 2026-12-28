/** Hết ván thì chờ một nhịp cho người chơi kịp nhìn bàn, rồi mới hiện bảng kết quả. */
export function useDelayedResult(over: () => boolean, ms: number | (() => number)) {
  const show = ref(over())
  let delay: ReturnType<typeof setTimeout> | undefined
  watch(over, (now) => {
    clearTimeout(delay)
    show.value = false
    if (now) delay = setTimeout(() => (show.value = true), typeof ms === 'number' ? ms : ms())
  })
  onBeforeUnmount(() => clearTimeout(delay))
  return show
}
