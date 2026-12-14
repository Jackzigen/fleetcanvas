import '@testing-library/jest-dom/vitest';

// Polyfill ResizeObserver, DOMMatrix, and element dimensions for React Flow in jsdom
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
}

if (typeof globalThis.DOMMatrixReadOnly === 'undefined') {
  globalThis.DOMMatrixReadOnly = class {
    m22 = 1;
    constructor() {}
  } as unknown as typeof DOMMatrixReadOnly;
}

Object.defineProperties(HTMLElement.prototype, {
  offsetWidth: { configurable: true, value: 1280 },
  offsetHeight: { configurable: true, value: 720 }
});

HTMLElement.prototype.getBoundingClientRect = () =>
  ({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    bottom: 720,
    right: 1280,
    width: 1280,
    height: 720,
    toJSON: () => ({})
  }) as DOMRect;
