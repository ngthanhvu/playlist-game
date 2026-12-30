import gsap from 'gsap'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const middle = (rect: DOMRect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })

function layer() {
  return document.querySelector('.fx') ?? document.body.appendChild(Object.assign(document.createElement('div'), { className: 'fx', ariaHidden: 'true' }))
}
function sprite(className: string, text = '') {
  return layer().appendChild(Object.assign(document.createElement('span'), { className, textContent: text }))
}

/**
 * Bài bay theo đường cong từ `from` tới chỗ của nó rồi đáp xuống.
 * `starts` là vị trí riêng của từng lá, ví dụ chỗ cũ trên tay.
 */
export function flyFrom(from: Element | null | undefined, targets: Iterable<Element> | null | undefined, starts: (DOMRect | undefined)[] = []) {
  const list = [...(targets ?? [])]
  if (!from || list.length === 0 || calm()) return
  const origin = from.getBoundingClientRect()
  list.forEach((el, i) => {
    const start = starts[i] ?? origin
    const a = middle(start)
    const rect = el.getBoundingClientRect()
    const b = middle(rect)
    const scale = starts[i] ? start.width / rect.width : 0.5
    const delay = i * 0.035
    gsap.timeline({ delay, onComplete: () => void gsap.set(el, { clearProps: 'all' }) })
      .from(el, { x: a.x - b.x, duration: 0.42, ease: 'power2.out' }, 0)
      .from(el, { y: a.y - b.y, duration: 0.42, ease: 'back.out(1.1)' }, 0)
      .from(el, { rotation: gsap.utils.random(-70, 70), scale, duration: 0.42, ease: 'power2.out' }, 0)
      .fromTo(el, { scale: 1.12 }, { scale: 1, duration: 0.16, ease: 'power2.in', immediateRender: false }, 0.42)
  })
}

/** Chia bài: các lá xoáy ra từ `deck` (mặc định là giữa bàn), rơi lần lượt vào tay. */
export function dealIn(targets: Iterable<Element> | null | undefined, deck?: Element | null) {
  const list = [...(targets ?? [])]
  if (list.length === 0 || calm()) return
  const from = middle((deck ?? document.querySelector('.center') ?? document.body).getBoundingClientRect())
  list.forEach((el, i) => {
    const to = middle(el.getBoundingClientRect())
    gsap.from(el, {
      x: from.x - to.x, y: from.y - to.y, rotation: -200, scale: 0.35, opacity: 0,
      duration: 0.5, delay: i * 0.045, ease: 'back.out(1.15)', clearProps: 'all',
    })
  })
}

/** Ném `count` món nhỏ (phỉnh, sỏi, lá úp) từ chỗ này sang chỗ kia. */
export function toss(kind: 'chip' | 'stone' | 'card', from: Element | null | undefined, to: Element | null | undefined, count: number, delay = 0) {
  if (!from || !to || calm()) return
  const a = middle(from.getBoundingClientRect())
  const b = middle(to.getBoundingClientRect())
  for (let i = 0; i < Math.min(count, 10); i++) {
    const el = sprite(`fx-${kind}`)
    const spread = () => gsap.utils.random(-16, 16)
    gsap.set(el, { x: a.x + spread(), y: a.y + spread(), xPercent: -50, yPercent: -50, opacity: 0 })
    gsap.timeline({ delay: delay + i * 0.05, onComplete: () => el.remove() })
      .set(el, { opacity: 1 })
      .to(el, { x: b.x + spread(), duration: 0.55, ease: 'power1.inOut' }, 0)
      .to(el, { y: Math.min(a.y, b.y) - 50, duration: 0.25, ease: 'power2.out' }, 0)
      .to(el, { y: b.y + spread(), duration: 0.3, ease: 'power2.in' }, 0.25)
      .to(el, { rotation: gsap.utils.random(-260, 260), duration: 0.55 }, 0)
      .to(el, { opacity: 0, scale: 0.6, duration: 0.18 }, 0.56)
  }
}

/** Số điểm bật lên từ một ghế. */
export function floatScore(at: Element | null | undefined, score: number, delay = 0) {
  if (!at || score === 0 || calm()) return
  const { x, y } = middle(at.getBoundingClientRect())
  const el = sprite(`fx-score ${score > 0 ? 'up' : ''}`, score > 0 ? `+${score}` : `−${-score}`)
  gsap.set(el, { x, y, xPercent: -50, yPercent: -50, scale: 0 })
  gsap.timeline({ delay, onComplete: () => el.remove() })
    .to(el, { scale: 1, y: y - 26, duration: 0.35, ease: 'back.out(2.5)' })
    .to(el, { y: y - 70, opacity: 0, duration: 0.5, ease: 'power1.in' }, '+=0.6')
}

/** Đóng dấu một chữ lớn giữa màn hình, bàn rung theo. */
export function stamp(text: string) {
  if (calm()) return
  layer().querySelectorAll('.fx-stamp').forEach((old) => old.remove())
  const el = sprite('fx-stamp', text)
  gsap.set(el, { x: innerWidth / 2, y: innerHeight * 0.42, xPercent: -50, yPercent: -50, rotation: -7 })
  gsap.timeline({ onComplete: () => el.remove() })
    .from(el, { scale: 3.2, opacity: 0, duration: 0.24, ease: 'power3.in' })
    .fromTo('.table', { x: -9 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.4, 0.18)', clearProps: 'transform' })
    .to(el, { scale: 1.1, opacity: 0, duration: 0.28, ease: 'power1.in' }, '+=0.35')
}

/** Giấy màu tung lên khi mình thắng. */
export function confetti() {
  if (calm()) return
  const colors = ['#ffc53d', '#dd2f4a', '#1b9e5f', '#2673e0', '#fffaf0', '#ff7a3d']
  for (let i = 0; i < 90; i++) {
    const el = sprite('fx-paper')
    const right = i % 2 === 1
    el.style.background = colors[i % colors.length]!
    gsap.set(el, { x: right ? innerWidth + 10 : -10, y: innerHeight * 0.75, rotation: gsap.utils.random(0, 360) })
    const reach = gsap.utils.random(0.05, 0.75) * innerWidth
    const rise = gsap.utils.random(0.25, 0.8) * innerHeight
    gsap.timeline({ delay: gsap.utils.random(0, 0.35), onComplete: () => el.remove() })
      .to(el, { x: right ? innerWidth - reach : reach, duration: 2.4, ease: 'power3.out' }, 0)
      .to(el, { y: innerHeight * 0.75 - rise, duration: 0.8, ease: 'power2.out' }, 0)
      .to(el, { y: innerHeight + 30, duration: 1.7, ease: 'power1.in' }, 0.8)
      .to(el, { rotation: '+=900', rotationX: 720, duration: 2.5, ease: 'none' }, 0)
  }
}

/** Pháo hoa nổ ba chùm quanh nhân vật của người về nhất, nhân vật nhảy lên ăn mừng. */
export function cheer(face: Element | null | undefined, delay = 0) {
  const rect = face?.getBoundingClientRect()
  if (!face || !rect?.width || calm()) return
  const { x, y } = middle(rect)
  const colors = ['#ffc53d', '#ff5a73', '#5fe0a0', '#6fb1ff', '#fffaf0', '#ff9a4d']
  const reach = Math.max(46, rect.width * 1.25)
  const bursts = [[0, 0], [-0.8, -0.5], [0.8, -0.35]] as const
  bursts.forEach(([dx, dy], burst) => {
    const from = { x: x + dx * rect.width, y: y + dy * rect.width }
    for (let i = 0; i < 16; i++) {
      const el = sprite('fx-spark')
      const angle = (i / 16) * Math.PI * 2 + burst
      const far = reach * gsap.utils.random(0.65, 1.1)
      const end = { x: from.x + Math.cos(angle) * far, y: from.y + Math.sin(angle) * far }
      el.style.background = colors[(i + burst) % colors.length]!
      gsap.set(el, { ...from, xPercent: -50, yPercent: -50, rotation: (angle * 180) / Math.PI, opacity: 0 })
      gsap.timeline({ delay: delay + burst * 0.32, onComplete: () => el.remove() })
        .set(el, { opacity: 1 })
        .to(el, { ...end, duration: 0.5, ease: 'power3.out' }, 0)
        .to(el, { y: end.y + reach * 0.45, opacity: 0, scale: 0.3, duration: 0.55, ease: 'power1.in' }, 0.5)
    }
  })
  gsap.timeline({ delay, repeat: 2, onComplete: () => void gsap.set(face, { clearProps: 'transform' }) })
    .to(face, { y: -9, rotation: 7, duration: 0.16, ease: 'power2.out' })
    .to(face, { y: 0, rotation: 0, duration: 0.24, ease: 'bounce.out' })
}

/** Ném `el` xoay vòng từ `a` tới `b`; xong thì gọi `landed`. Người bị trúng lắc lư. */
export function hurl(el: Element, a: { x: number; y: number }, b: { x: number; y: number }, target: Element | null | undefined, landed: () => void) {
  // Ghế sát mép màn hình thì lùi vào một chút cho vệt trúng hiện đủ.
  b = { x: gsap.utils.clamp(36, innerWidth - 36, b.x), y: Math.max(36, b.y) }
  gsap.set(el, { x: b.x, y: b.y, xPercent: -50, yPercent: -50 })
  if (calm()) return landed()
  const top = Math.max(30, Math.min(a.y, b.y) - 90)
  gsap.timeline({ onComplete: landed })
    .fromTo(el, { x: a.x }, { x: b.x, duration: 0.62, ease: 'none' }, 0)
    .fromTo(el, { y: a.y }, { y: top, duration: 0.3, ease: 'power2.out' }, 0)
    .to(el, { y: b.y, duration: 0.32, ease: 'power2.in' }, 0.3)
    .fromTo(el, { rotation: 0, scale: 0.7 }, { rotation: a.x < b.x ? 540 : -540, scale: 1.1, duration: 0.62, ease: 'none' }, 0)
    .set(el, { rotation: 0, scale: 1 })
  if (target) gsap.fromTo(target, { rotation: a.x < b.x ? 16 : -16 }, { rotation: 0, delay: 0.6, duration: 0.8, ease: 'elastic.out(1.3, 0.25)', immediateRender: false, clearProps: 'transform' })
}

/** Chia từng vòng từ tâm mặt bàn. Chỉ bay mặt lưng, giữ chỗ lá thật để bàn không xê dịch. */
export function useOpeningDeal(root: Readonly<Ref<HTMLElement | null>>, round: () => number | null, ownSelector: string) {
  watch([root, round], ([board, current], _, cleanup) => {
    if (!board || current === null || calm()) return
    const felt = board.querySelector('.felt')
    const mine = [...board.querySelectorAll(ownSelector)]
    if (!felt || !mine.length) return

    const from = middle(felt.getBoundingClientRect())
    const hands = [...board.querySelectorAll('.seat')].map(seat => {
      const cards = [...seat.querySelectorAll('.mini')]
      // Tiến lên và UNO dùng chung một chồng có số đếm cho cả tay bài.
      const stack = seat.querySelector('.back')
      return cards.length || !stack ? cards : Array<Element>(mine.length).fill(stack)
    })
    hands.push(mine)
    const targets = mine.flatMap((_, i) => hands.flatMap(hand => hand[i] ? [hand[i]!] : []))
    const gap = Math.min(0.085, 1.05 / targets.length)
    const timeline = gsap.timeline()
    const flights: HTMLElement[] = []
    const destinations = new Map([...new Set(targets)].map(target => [target, target.getBoundingClientRect()]))
    for (const target of destinations.keys()) target.classList.add('awaiting-deal')

    targets.forEach((target, i) => {
      const rect = destinations.get(target)!
      const to = middle(rect)
      const card = sprite('fx-card dealing')
      flights.push(card)
      const start = i * gap
      const tilt = (to.x - from.x) / innerWidth
      gsap.set(card, { x: from.x, y: from.y, xPercent: -50, yPercent: -50, rotation: -8, scale: 0.85, opacity: 0 })
      timeline.set(card, { opacity: 1 }, start)
        .to(card, { x: to.x, rotation: 24 * tilt, scale: rect.width / 40, duration: 0.34, ease: 'power2.out' }, start)
        .to(card, { y: to.y, duration: 0.34, ease: 'power1.out' }, start)
        .call(() => {
          target.classList.remove('awaiting-deal')
          card.remove()
        }, [], start + 0.34)
    })

    function finish() {
      timeline.kill()
      for (const card of flights) card.remove()
      for (const target of destinations.keys()) target.classList.remove('awaiting-deal')
      window.removeEventListener('resize', finish)
      board?.removeEventListener('pointerdown', finish)
    }
    timeline.eventCallback('onComplete', finish)
    window.addEventListener('resize', finish)
    board.addEventListener('pointerdown', finish)
    cleanup(finish)
  }, { flush: 'post' })
}
