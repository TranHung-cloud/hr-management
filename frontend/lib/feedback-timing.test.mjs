import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canRecordFeedback,feedbackOpensAt} from './feedback-timing.ts';
const start=Date.parse('2026-11-19T03:00:00Z');
test('Vietnam appointment time is interpreted with UTC+7 independently of browser timezone',()=>{
  assert.equal(feedbackOpensAt('2026-11-19T10:00:00'),start);
});
test('feedback is blocked before the appointment and enabled at or after its start',()=>{
  assert.equal(canRecordFeedback('2026-11-19T10:00:00',start-1),false);
  assert.equal(canRecordFeedback('2026-11-19T10:00:00',start),true);
  assert.equal(canRecordFeedback('2026-11-19T10:00:00',start+60000),true);
});
test('offset-aware appointment times are not assigned a second offset',()=>{
  assert.equal(feedbackOpensAt('2026-11-19T10:00:00+07:00'),start);
  assert.equal(feedbackOpensAt('2026-11-19T03:00:00Z'),start);
});
test('missing and invalid appointment times cannot enable feedback',()=>{
  assert.equal(canRecordFeedback(null,start),false);
  assert.equal(canRecordFeedback('',start),false);
  assert.equal(canRecordFeedback('invalid',start),false);
});
