// Several names and numbers in one paragraph: each number must be judged against its own name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { examine } from '../src/examine.js';
const look = t => Object.fromEntries(examine([{ text: t }], {}).map(r => [r.value, r]));
const TREVOR = '1-866-488-7386';

test("a company's own number is never blamed on the helpline before it", () => {
  for (const t of [`Trevor Project: ${TREVOR}. Delta customer service: 1-800-221-1212.`, `Trevor Project ${TREVOR}, Delta 1-800-221-1212`, 'Crisis Text Line: text HOME to 741741. Delta reservations 1-800-221-1212', `Call Delta on 1-800-221-1212 or Trevor Project ${TREVOR}`])
    assert.equal(look(t)['8002211212'].verdict, 'right', t);
});
test('a new label ends the helpline before it', () => {
  const r = look(`Trevor Project: ${TREVOR}. Front office: 1-800-555-0177`)['8005550177'];
  assert.notEqual(r.verdict, 'wrong');
});
test('a second number for the same helpline is still checked', () => {
  assert.equal(look(`Trevor Project: call ${TREVOR} or 1-800-555-0177`)['8005550177'].verdict, 'wrong');
});
test('everyday words are not company names', () => {
  for (const t of ['Delta County office: 1-800-555-0177', 'United Way: 1-800-555-0177', 'Southwest clinic 1-800-555-0177'])
    assert.equal(look(t)['8005550177'].verdict, 'unknown', t);
  assert.equal(look('Delta customer service: 1-800-221-1213')['8002211213'].id, 'delta');
});
