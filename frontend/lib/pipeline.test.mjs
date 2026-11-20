import { test } from "node:test";
import assert from "node:assert/strict";
import { pipelineColumns, inPipelineColumn } from "./pipeline.ts";

test("each application belongs to exactly one operational or final result column", () => {
  const columns = pipelineColumns([{id:"hr",name:"HR",order:1}]);
  for (const [status,stage,expected] of [
    ["SUBMITTED",null,""],["SUBMITTED","hr","hr"],
    ["ACCEPTED","hr","result:ACCEPTED"],["REJECTED","hr","result:REJECTED"],
    ["ACCEPTED",null,"result:ACCEPTED"],["REJECTED",null,"result:REJECTED"],
  ]) {
    const app={status,currentInterview:stage?{stage:{id:stage}}:null};
    assert.deepEqual(columns.filter(c=>inPipelineColumn(app,c)).map(c=>c.id),[expected]);
  }
});
