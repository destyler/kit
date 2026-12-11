import type { Mock } from 'vitest'
import { expect, vi } from 'vitest'

export async function exerciseSpinPolicy(onValueChange: Mock, stopOnLeave: boolean) {
  const root = document.querySelector<HTMLElement>('[data-scope="number-input"][data-part="root"]')!
  const trigger = root.querySelector<HTMLButtonElement>('[data-part="increment-trigger"]')!
  // These options are machine props, not DOM attributes.
  for (const name of ['spinDelay', 'spinInterval', 'stopSpinOnPointerLeave'])
    expect(root.hasAttribute(name)).toBe(false)

  const outside = document.createElement('div')
  document.body.append(outside)
  const pointer = (target: EventTarget, type: string) => target.dispatchEvent(new PointerEvent(type, {
    button: 0,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
    relatedTarget: type === 'pointerout' ? outside : null,
    bubbles: type !== 'pointerleave',
    cancelable: true,
  }))
  const values = () => onValueChange.mock.calls.map(([details]) => details.value)
  vi.useFakeTimers()
  try {
    pointer(trigger, 'pointerdown')
    // React publishes controlled value requests on a microtask.
    await Promise.resolve()
    expect(values()).toEqual(['6'])
    // React delegates pointerleave through pointerout; the other adapters expose
    // the native pointerleave handler. Both represent moving away from the same trigger.
    pointer(trigger, 'pointerout')
    pointer(trigger, 'pointerleave')
    await vi.advanceTimersByTimeAsync(699)
    expect(values()).toEqual(['6'])
    await vi.advanceTimersByTimeAsync(1)
    expect(values()).toEqual(stopOnLeave ? ['6'] : ['6', '6'])
    await vi.advanceTimersByTimeAsync(100)
    expect(values()).toEqual(stopOnLeave ? ['6'] : ['6', '6', '6'])
    pointer(outside, 'pointerup')
    await vi.advanceTimersByTimeAsync(1000)
    expect(values()).toEqual(stopOnLeave ? ['6'] : ['6', '6', '6'])
  }
  finally {
    pointer(outside, 'pointerup')
    vi.useRealTimers()
    outside.remove()
  }
}
