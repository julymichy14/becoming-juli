import '@testing-library/jest-dom/vitest';

// Some tests run without a browser page.
if (typeof document !== 'undefined') Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() } });

// jsdom draws nothing, so it has no sizes to watch and no fonts to wait for.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
