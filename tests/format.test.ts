import { afterEach, expect, test } from 'vitest';
import { setLang } from '../src/i18n';
import { colourHintText, formatTime, formatDiff } from '../src/ui/format';

afterEach(() => setLang('tr'));

test('formats tenths', () => expect(formatTime(12345)).toBe('0:12.3'));
test('formats minutes', () => expect(formatTime(75_050)).toBe('1:15.0'));
test('formats zero', () => expect(formatTime(0)).toBe('0:00.0'));
test('never rounds up past the shown tenth', () => expect(formatTime(9_999)).toBe('0:09.9'));

test('colourHintText names the colour and its symbol', () => {
  setLang('tr');
  expect(colourHintText('coral')).toBe('Bu delik yalnızca ▲ mercan topu alır.');
  expect(colourHintText('silver')).toBe('Bu delik yalnızca ● gümüş topu alır.');
  expect(colourHintText('blue')).toBe('Bu delik yalnızca ■ mavi topu alır.');
  expect(colourHintText('green')).toBe('Bu delik yalnızca ◆ yeşil topu alır.');
  expect(colourHintText('yellow')).toBe('Bu delik yalnızca ✚ sarı topu alır.');
});

test('colourHintText speaks English too', () => {
  setLang('en');
  expect(colourHintText('coral')).toBe('This hole only takes the ▲ coral ball.');
});

test('formatDiff signs and rounds to hundredths', () => {
  expect(formatDiff(-420)).toBe('\u22120.42 s');
  expect(formatDiff(1104)).toBe('+1.10 s');
  expect(formatDiff(0)).toBe('0.00 s');
  expect(formatDiff(-4)).toBe('0.00 s');
  expect(formatDiff(-12345)).toBe('\u221212.35 s');
});
