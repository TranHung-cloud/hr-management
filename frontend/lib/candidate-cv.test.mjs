import {test} from 'node:test';
import assert from 'node:assert/strict';
import {candidateCvSource} from './candidate-cv.ts';
const id='00000000-0000-4000-8000-000000000001';
test('an absent CV does not trigger a file request',()=>assert.equal(candidateCvSource(id,null),null));
test('owner-scoped backend uploads use authenticated download by candidate ID',()=>assert.equal(candidateCvSource(id,'/uploads/cv/account-id/file-id.pdf'),`/api/backend/admin/candidates/${id}/cv`));
test('existing public sample PDFs retain their working location',()=>{
  assert.equal(candidateCvSource(id,'/uploads/cv/do-minh-khoi.pdf'),'/uploads/cv/do-minh-khoi.pdf');
  assert.equal(candidateCvSource(id,'uploads/cv/sample-cv.pdf'),'/uploads/cv/sample-cv.pdf');
});
test('arbitrary URLs and traversal are never used directly as viewer sources',()=>{
  for(const path of ['javascript:alert(1)','//example.com/file.pdf','/uploads/cv/../secret.pdf'])assert.equal(candidateCvSource(id,path),`/api/backend/admin/candidates/${id}/cv`);
});
