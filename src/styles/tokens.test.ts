import tokens from './tokens.css?raw';

const color = (name: string) => {
  const hex = new RegExp(`--${name}: #(\\w{6})`).exec(tokens)?.[1];
  if (!hex) throw new Error(`No color --${name}`);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
};

/** How bright a color looks, from 0 to 1, as defined by the web accessibility guidelines. */
const brightness = (name: string) => {
  const [r = 0, g = 0, b = 0] = color(name).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [dark = 0, light = 0] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

// The browser tests cannot measure text on textured paper, so the colors are checked here.
const papers = ['cream', 'cream-deep', 'page', 'today', 'habits', 'wallet', 'growth', 'journal', 'settings', 'voucher'];
test.each(['ink', 'ink-soft', 'plum', 'sage-deep'])('%s is readable on every paper', (text) => {
  for (const paper of papers) expect(contrast(text, paper), `${text} on ${paper}`).toBeGreaterThanOrEqual(4.6);
});
test('light text is readable on the dark garden behind the book', () => {
  for (const text of ['cream', 'today']) expect(contrast(text, 'desk'), text).toBeGreaterThanOrEqual(4.6);
});
test('button text is readable', () => {
  expect(contrast('on-sage', 'sage-deep')).toBeGreaterThanOrEqual(4.6);
});
