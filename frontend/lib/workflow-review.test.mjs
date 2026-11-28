import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workflowWarnings} from './workflow-review.ts';
const stages=[{id:'one',name:'HR',order:1},{id:'two',name:'Chuyên môn',order:2},{id:'three',name:'Trao đổi cuối',order:3}];
const round=(id,status='COMPLETED',feedback='Đã nhận xét')=>({stage:stages.find(s=>s.id===id),status,feedback});
const review=rounds=>({applicationStatus:'SUBMITTED',stages,rounds});
test('hiring warns for an application with no operational interview',()=>{
  assert.ok(workflowWarnings(review([])).some(s=>s.includes('Chưa có buổi phỏng vấn')));
});
test('hiring lists every pending round, including earlier rounds',()=>{
  const warnings=workflowWarnings(review([round('one','SCHEDULED'),round('two','UNSCHEDULED'),round('three')]));
  assert.ok(warnings.some(s=>s.includes('HR')&&s.includes('Chuyên môn')&&s.includes('chưa hoàn tất')));
});
test('a completed interview is not labelled passed and rejected results are flagged',()=>{
  assert.deepEqual(workflowWarnings(review([round('one')])),[]);
  assert.ok(workflowWarnings(review([round('one','REJECTED')])).some(s=>s.includes('Không đạt')));
});
test('missing feedback on a completed interview is flagged',()=>{
  assert.ok(workflowWarnings(review([round('one','COMPLETED','  ')])).some(s=>s.includes('nhận xét')));
});
test('a normal adjacent transition does not warn',()=>{
  assert.deepEqual(workflowWarnings(review([round('one')]),'two'),[]);
  assert.deepEqual(workflowWarnings(review([]),'one'),[]);
});
test('jumping stages warns including when starting in a later stage',()=>{
  assert.ok(workflowWarnings(review([round('one')]),'three').some(s=>s.includes('bỏ qua')&&s.includes('Chuyên môn')));
  assert.ok(workflowWarnings(review([]),'three').some(s=>s.includes('HR')&&s.includes('Chuyên môn')));
});
test('retrying the current stage does not warn about the same incomplete round',()=>{
  assert.deepEqual(workflowWarnings(review([round('one','SCHEDULED')]),'one'),[]);
});
