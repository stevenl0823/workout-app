const {test} = require('node:test');
const assert = require('node:assert/strict');
const {planner} = require('./planner.cjs');

function withBench() {
  const run = planner();
  run(`
    const e = {id:'bench', sets:2, reps:'8–10'};
    W().logs = {
      '0:bench:0':{done:true, weight:'40', reps:'10'},
      '0:bench:1':{done:true, weight:'35', reps:'10'},
      '3:bench:0':{done:false, weight:'99', reps:'20'},
      '3:row:0':{done:true, weight:'60', reps:'8'},
      '6:bench:0':{done:true, weight:'50', reps:'8'}
    };
    W().feedback = {0:{pain:'none',fatigue:'low'}};
    W().effort = {'0:bench':'easy'};
  `);
  return run;
}

test('suggests a weight and reps for each set from the same completed exercise before the target day', () => {
  const run = withBench();
  const rec = run('weightRec(4,e)');
  assert.equal(rec.date, '2026-11-30');
  assert.equal(rec.action, 'up');
  assert.deepEqual([...rec.weights], [42,36.8]);
  assert.deepEqual(Array.from(rec.reps || []), [8,8]);
  const html = run('recommendationHTML({i:4},e)');
  assert.match(html,/每手/);
  assert.match(html,/40 lb × 10次/);
  assert.match(html,/42 lb × 8次/);
});

test('a shorter plan never turns a partially completed session into a reason to progress', () => {
  const run = withBench();
  run("W().dailyPlans={0:{ex:[{...e,sets:3}]}}");
  assert.equal(run('weightRec(4,e).action'), 'hold');
  run("W().logs['0:bench:1'].reps='9次'");
  assert.deepEqual(Array.from(run('weightRec(4,e).reps') || []), [10,9]);
});

test('latest completed session with missing weight prevents reuse of older progression', () => {
  const run = withBench();
  run("W().logs['1:bench:0']={done:true,weight:'',reps:'9'}");
  const rec = run('weightRec(4,e)');
  assert.equal(rec.date, '2026-12-01');
  assert.equal(rec.weights.length,0);
});

test('pain or insufficient recovery prevents progression, including mild symptoms yesterday', () => {
  const run = withBench();
  assert.equal(run('weightRec(1,e).action'), 'hold');
  run("W().feedback[3]={pain:'mild'}");
  assert.equal(run('weightRec(4,e).action'), 'hold');
  run("W().feedback[3].pain='worse'");
  assert.equal(run('weightRec(4,e).weights.length'),0);
});

test('uses a manually edited target and never treats a previous timed set as repetitions', () => {
  const run = withBench();
  run("e.reps='12次'");
  assert.equal(run('weightRec(4,e).action'), 'down');
  run("W().edits={0:{ex:[{...e,reps:'10秒'}]}}");
  assert.equal(run('weightRec(4,e).action'), 'hold');
  assert.equal(run('e.reps'),'12次');
});

test('filling suggested weights keeps typed values and never fills actual reps or checks off sets', () => {
  const run = withBench();
  run(`
    W().schedule[4]=['gym'];
    W().edits={4:{focus:'custom',ex:[e]}};
    W().logs['4:bench:0']={done:false,weight:'37',reps:'8'};
    useWeights({dataset:{i:'4',ex:'bench'}});
  `);
  assert.equal(run("getLog(4,'bench',0).weight"),'37');
  assert.equal(run("getLog(4,'bench',1).weight"),'36.8');
  assert.equal(run("getLog(4,'bench',1).done"),false);
  assert.equal(run("getLog(4,'bench',1).reps"),'');
});

test('keeps per-side, timed and assisted records distinct', () => {
  const run = withBench();
  run(`
    W().logs['0:pulldown:0']={done:true,weight:'20',reps:'9'};
    W().logs['0:assistpullup:0']={done:true,weight:'65',reps:'6'};
    W().logs['0:side:0']={done:true,weight:'',reps:'18'};
  `);
  const show = id => run(`recommendationHTML({i:4},exerciseDefault('${id}','upper'))`);
  assert.match(show('pulldown'), /20 lb × 9次\/侧/);
  assert.match(show('assistpullup'), /辅助重量/);
  assert.doesNotMatch(show('assistpullup'), /data-action="useweights"/);
  assert.match(show('side'), /18秒\/侧/);
});
