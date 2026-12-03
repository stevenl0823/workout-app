const {test} = require('node:test');
const assert = require('node:assert/strict');
const {planner} = require('./planner.cjs');

function start(i = 3, today) {
  const run = planner(today);
  run(`selectedPlanDate=dayAdd(data.current,${i}); switchTab('plan');
    const next = weekChoice => click({action:'generatetomorrow',weekChoice});
    const page = () => $('#plan').innerHTML;
    const gym = i => getPlan().days[i].gym;
    function log(i,id,n) {for(let j=0;j<n;j++) W().logs[logKey(i,id,j)]={done:true}}`);
  return run;
}

test('the same primary action is visible before the list and after feedback, even on rest days', () => {
  const run=start();
  for(const schedule of ['gym','rest','basket']) {
    const page=run(`W().schedule[3]=['${schedule}'];renderPlan();page()`);
    const button='根据实际打卡生成明日计划';
    assert.ok(page.indexOf(button)>=0 && page.indexOf(button)<page.indexOf('训练后状态'));
    assert.ok(page.lastIndexOf(button)>page.indexOf('训练后状态'));
    if(schedule==='gym') assert.ok(page.indexOf(button)<page.indexOf('data-dose='));
  }
});

test('all prior checked sets count, even removed exercises; future and projected sessions do not', () => {
  const run=start(4);
  run(`W().schedule[3]=W().schedule[4]=W().schedule[5]=['gym'];
    log(0,'bench',3);log(1,'row',3);log(6,'calf',5);
    W().logs['1:legpress:0']={weight:'220',done:false};
    next()`);
  assert.equal(run('selectedPlanDate'),'2026-12-05');
  assert.equal(run('gym(5).t'),'lower');
  const coach=run("dailyCoachHTML(getPlan().days[5],selectedPlanDate)");
  assert.match(coach,/哑铃卧推/);
  assert.match(coach,/哑铃划船/);
  assert.doesNotMatch(coach,/提踵|腿举/);
  assert.equal(run("JSON.parse(localStorage.getItem(KEY)).weeks[data.current].actualPlans[5]"),true);
  assert.equal(run(`applyWorkoutSnapshot(workoutSnapshot(data));gym(5).t`),'lower');
  // Changing earlier actuals must update an unstarted plan, even after sync.
  assert.equal(run(`log(4,'legpress',2);gym(5).t`),'upper');
});

test('yesterday and the two-day recovery window take precedence over weekly balance', () => {
  const run=start();
  run("W().schedule[4]=['gym'];log(0,'legpress',6);log(3,'bench',1);next()");
  assert.equal(run("gym(4).t"),'lower');
  assert.equal(run("log(2,'curl',4);log(2,'step',4);gym(4).t"),'core');
  assert.equal(run("gym(4).ex.some(e=>muscleBucket(e.id)==='lower')"),false);
});

test('rest requires explicit opt-in; sports, pain, and high fatigue prevent opt-in', () => {
  const run=start();
  run('next()');
  assert.equal(run('selectedPlanDate'),'2026-12-04');
  assert.equal(run('gym(4)'),null);
  assert.match(run('page()'),/data-action="adddailygym"/);
  run("click({action:'adddailygym'})");
  assert.ok(run('gym(4).ex.length')>1);
  for(const setup of ["W().schedule[4]=['swim']", "W().feedback={3:{pain:'worse'}}","W().feedback={3:{fatigue:'high'}}"]) {
    const other=start();
    other(setup+";next();click({action:'adddailygym'})");
    assert.equal(other('gym(4)'),null);
    assert.doesNotMatch(other('page()'),/data-action="adddailygym"/);
  }
});

test('fatigue and safety override automatic plan and reasons match the final prescription', () => {
  const run=start();
  run("W().schedule[4]=['gym','swim'];next()");
  assert.equal(run("gym(4).t"),'core');
  run("W().schedule[4]=['gym'];W().feedback={3:{fatigue:'medium'}}");
  assert.ok(run("gym(4).ex.every(e=>e.sets<=2)"));
  assert.match(run("getPlan().days[4].dailyReason"),/疲劳/);
  run("W().feedback[3].fatigue='high'");
  assert.equal(run("gym(4).t"),'recover');
  run("W().schedule[4]=['gym','basket'];W().feedback[3].pain='red';renderPlan()");
  assert.equal(run("gym(4).ex.length"),0);
  assert.doesNotMatch(run('page()'),/先投篮/);
});

test('manual targets survive generation and a started day retains its actual plan', () => {
  const run=start();
  run(`W().schedule[4]=['gym'];W().edits[4]={focus:'custom',ex:[{id:'bench',sets:2,reps:'6'}]};
    log(3,'row',4);next()`);
  assert.equal(run("gym(4).ex[0].reps"),'6');
  run("W().feedback={3:{pain:'worse'}}; setLog(4,'brace',0,'done',true)");
  assert.equal(run('gym(4).t'),'recover');
  assert.equal(run('W().edits[4].ex[0].id'),'bench');
  const saved=run("JSON.stringify(gym(4))");
  run("W().feedback={};selectedPlanDate='2026-12-03';next()");
  assert.equal(run("JSON.stringify(gym(4))"),saved);
  assert.equal(run("gym(4).time.match(/单车/g).length"),1);
});

test('partially entered weights protect a day and unchecked sets do not count', () => {
  const run=start();
  run("W().schedule[4]=['gym'];setLog(4,'bench',0,'weight','50')");
  const saved=run("JSON.stringify(gym(4))");
  run("log(3,'bench',4);next()");
  assert.equal(run("JSON.stringify(gym(4))"),saved);
  assert.equal(run("actualDay(W(),4).groups.upper"),0);
});

test('Sunday needs an explicit choice for a missing or pristine week, copies only schedule', () => {
  const run=start(6,'2026-12-31');
  run("W().schedule[0]=['gym'];log(0,'bench',5);next()");
  assert.equal(run("data.weeks['2027-01-04']"),undefined);
  assert.equal(run('selectedPlanDate'),'2027-01-03');
  assert.ok(run("$('#next-week-choice').open"));
  run("ensure('2027-01-04');next()");
  assert.equal(run('selectedPlanDate'),'2027-01-03');
  run("next('copy')");
  assert.equal(run('selectedPlanDate'),'2027-01-04');
  assert.equal(run('gym(0).t'),'lower');
  assert.equal(run('Object.keys(W().logs).length'),0);
  assert.match(run("page()"),/上周/);
  assert.match(run("page()"),/哑铃卧推/);
});

test('Sunday keeps an existing week, even when Monday is rest; historical dates are view-only', () => {
  const run=start(6);
  run("ensure('2026-12-07').schedule[1]=['basket'];next()");
  assert.equal(run('selectedPlanDate'),'2026-12-07');
  assert.equal(run("W().schedule[1][0]"),'basket');
  assert.equal(run('gym(0)'),null);
  const past=start(0);
  past("next()");
  assert.equal(past('selectedPlanDate'),'2026-12-01');
  assert.equal(past('W().actualPlans'),undefined);
  assert.doesNotMatch(past('page()'),/data-action="adddailygym"/);
});

test('daily generation uses current equipment without replacing the stored weekly framework', () => {
  const run=start();
  run("W().schedule[4]=['gym']; W().generated=gen();data.profile.equipment='cable';next()");
  assert.equal(run("gym(4).ex.some(e=>e.id==='legpress')"),false);
  assert.equal(run("W().generated.days[4].gym.ex.some(e=>e.id==='legpress')"),true);
});

test('a synced edit and a checked set from another device survive a daily generation request', () => {
  const run=start();
  run(`W().schedule[4]=['gym'];
    const base=workoutSnapshot(data),remote=workoutSnapshot(data);
    remote.weeks[data.current].edits[4]={focus:'back',ex:[{id:'row',sets:2,reps:'8'}]};
    remote.weeks[data.current].logs['3:bench:0']={done:true,weight:'30',reps:'8'};
    next();
    applyWorkoutSnapshot(mergeWorkoutValues(base,workoutSnapshot(data),remote))`);
  assert.equal(run('W().actualPlans[4]'),true);
  assert.equal(run('gym(4).ex[0].id'),'row');
  assert.equal(run('actualDay(W(),3).groups.upper'),1);
});

test('Sunday from an all-rest week offers explicit Monday gym and no silent schedule copy', () => {
  const run=start(6);
  run('next()');
  assert.doesNotMatch(run("$('#next-week-choice').innerHTML"),/data-week-choice="copy"/);
  run("next('gym')");
  assert.ok(run("gym(0).ex.length")>1);
  assert.equal(run("W().schedule[1][0]"),'rest');
});
