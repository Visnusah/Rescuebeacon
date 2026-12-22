/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { base64ToBytes } from '../base64';

test('base64ToBytes round-trips binary data, including bytes above 127', () => {
  const jpegStart = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10];
  expect([...base64ToBytes(Buffer.from(jpegStart).toString('base64'))]).toEqual(jpegStart);
  expect(base64ToBytes('')).toHaveLength(0);
});
