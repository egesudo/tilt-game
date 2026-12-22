import { expect, test } from 'vitest';
import { formatTime } from '../src/ui/format';

test('formats tenths', () => expect(formatTime(12345)).toBe('0:12.3'));
test('formats minutes', () => expect(formatTime(75_050)).toBe('1:15.0'));
test('formats zero', () => expect(formatTime(0)).toBe('0:00.0'));
test('never rounds up past the shown tenth', () => expect(formatTime(9_999)).toBe('0:09.9'));
