global.window=global;
require('../js/physics.js');
const assert=require('node:assert/strict');
const round=n=>Math.round(n*1000)/1000;
const xyz=p=>[p.x,p.y,p.z,...(p.s!==undefined?[p.s]:[])].map(round);
const EPS=.00015;
function intersect(a,b){
  return a.r>b.l+EPS && a.l<b.r-EPS && a.f>b.n+EPS && a.n<b.f-EPS && a.t>b.b+EPS && a.b<b.t-EPS;
}
function cb(c){const h=c.s/2;return {l:c.x-h,r:c.x+h,n:c.z-h,f:c.z+h,b:c.y-h,t:c.y+h}}
function pb(p){return {l:p.x-.27,r:p.x+.27,n:p.z-.27,f:p.z+.27,b:p.y,t:p.y+1.8}}
let verbose=process.argv.includes('-v'),issues=[],checks=0;
function test(i,fps=120) {
  const events=[];
  const w=new World(i,(event)=>events.push(event));
  const p=w.p,c=w.cube;
  const log=(...args)=>{if(verbose) console.log(...args,xyz(p),c?xyz(c):'',w.open,w.cleared,w.footing?'Atop':'',w.held?'Holding':'')};
  function validate() {
    let fail=null;
    if(c&&!w.held&&intersect(pb(p),cb(c)))fail='embedded player';
    if(c&&w.solids.some(b=>intersect(b,cb(c))))fail='embedded cube';
    if(w.solids.some(b=>intersect(b,pb(p))))fail='embedded player static';
    checks++;
    if(fail&&!issues.some(e=>e.fail===fail))issues.push({fail,i,fps,p:xyz(p),c:xyz(c),held:w.held,valid:w.valid});
  }
  function move(seconds,keys=''){
    const input={};
    for(const key of keys)input['Key'+key]=true;
    if(keys.includes('!'))input.ShiftLeft=true;
    if(keys.includes(' '))w.jump();
    for(let f=0;f<Math.round(fps*seconds);f++){
      w.tick(1/fps,input);
      validate();
      if(w.cleared)break;
    }
    log('move '+seconds+' '+keys);
  }
  function aim(pitch,yaw=0) {
    w.pitch=pitch;w.yaw=yaw;w.aim();validate();log('aim '+round(pitch)+' '+round(yaw));
  }
  function lookat(x,y,z) {
    const eye=w.eye(),dx=x-eye.x,dy=y-eye.y,dz=z-eye.z;
    aim(Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(-dx,-dz));
  }
  function click(){
    const e=w.interact();validate();log('click '+e);return e;
  }
  return {w,p,c,events,move,aim,lookat,click,log,validate};
}
const walkthrough = [
 (fps) => {
   const {w,p,c,events,move,aim,click,log}=test(0,fps);
   log('start'); click();aim(0);click();
   move(2.45,'W');move(.73,'W ');move(1.8,'W ');
   return {win:w.cleared,events,p:xyz(p),c:xyz(c)};
 },
 (fps) => {
   const {w,p,c,events,move,lookat,aim,click,log}=test(1,fps);
   log('start');click();aim(-1.06);click();
   move(.39,'S');move(.3);
   lookat(c.x,c.y,c.z);click();
   aim(-.16);move(2.48,'W');move(.3);
   lookat(w.altar.x,.63,w.altar.z);click();
   aim(0);move(2,'W');
   return {win:w.cleared,events,p:xyz(p),c:xyz(c)};
 },
 (fps) => {
   const {w,p,c,events,move,lookat,aim,log}=test(2,fps);
   log('start');move(.85,'WA');move(.25,'W');move(.2);
   lookat(w.gate.x,2.14,w.gate.z);move(2.3);aim(0);
   move(.85,'WD');move(1.86,'W');move(.26,'D');move(.9,'W');
   return {win:w.cleared,events,p:xyz(p)};
 }
];
for(const fps of [120,60,90,144,30,45,240]){
  const results=walkthrough.map(f=>f(fps));
  console.log(fps,results.map(r=>r.win?'OK':JSON.stringify(r)));
  assert(results.every(r=>r.win));
  verbose=false;
}
console.log('checks',checks,'issues',issues);
// Edges reached by user controls only.
{
  const {w,p,c,move,aim,click}=test(0);
  click();aim(1.35);click();move(.91,'W!');move(1.2);
  console.log('fall over player',xyz(c),xyz(p),intersect(pb(p),cb(c)));
}
{
  const {w,p,c,move,aim,click}=test(0);
  click();aim(-1.55);
  const invalid=click();
  assert.equal(invalid,'invalid');assert.equal(w.held,true);
  w.cancel();assert.equal(w.held,false);assert.deepEqual(xyz(c),[0,.26,3,.52]);
  aim(-.32);click();aim(0);move(.86,'W');assert.equal(w.cancel(),'invalid');
  console.log('invalid projection/cancel OK');
}
{
  const {w,p,c,move,aim,click}=test(2);
  move(2.55,'W!');move(.3);
  assert.equal(w.respawn,true);assert.equal(p.y,0);
  console.log('fall respawn',xyz(p));
}
{
  const {w,p,c,move,aim,click}=test(0);
  click();aim(0);click();move(2.45,'W');move(.75,'W ');
  aim(-1.55);assert.equal(w.footing,c);assert.equal(click(),'');
  console.log('cannot remove floor while standing OK');
}
// Guided example to test invalid altar snap while player stands over the target.
{
  const {w,p,c,move,aim,click,validate}=test(1);
  Object.assign(p,{x:w.altar.x,y:.16,z:w.altar.z});
  Object.assign(c,{x:w.altar.x+.69,y:.46,z:w.altar.z,s:.6});
  validate();move(.01);
  console.log('altar snap overlap',xyz(c),xyz(p),intersect(pb(p),cb(c)));
}
console.log('edges',checks,'issues',issues);
// Fuzz projections, jumping near cubes, mid-air pickups and cancellations.
let seed=234;
const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
for(let trial=0;trial<1200;trial++){
  const {w,p,c,move,aim,click,lookat,validate}=test(trial%2,60);
  const randomView=()=>aim(rng()*3-1.5,rng()*6.28-3.14);
  for(let step=0;step<8;step++){
    if(!w.held){lookat(c.x,c.y,c.z);click();}
    randomView();
    const input=['W','W!','W! ','S','A','D','WA ','WD','W ',''][Math.floor(rng()*10)];
    move(rng()*.65,input);
    if(w.held){
      if(rng()>.2)click();else w.cancel();
    }
    move(rng()*1.2,input);
    move(.15);
  }
}
console.log('fuzz',checks,'issues',issues);
assert.equal(issues.length,0);
// Angular tolerance and ease of second puzzle. Angles below are in degrees.
const rad=n=>n*Math.PI/180;
let stages=[[],[]];
for(let pitch=-60;pitch<=30;pitch++) {
  {
    const {w,p,c,move,aim,click}=test(0);
    assert.equal(click(),'pick');aim(rad(pitch));
    const o=w.eye(),d=w.dir();
    const depth=(c.x-o.x)*d.x+(c.y-o.y)*d.y+(c.z-o.z)*d.z;
    assert(Math.abs(c.s/depth-w.ratio)<1e-7);
    click();move(2.45,'W');move(.73,'W ');move(1.8,'W ');
    if(w.cleared) stages[0].push(pitch);
  }
  {
    const {w,p,c,move,aim,click}=test(1);
    assert.equal(click(),'pick');move(.51,'A');move(2.33,'W');move(.25);
    aim(rad(pitch));click();move(.7);
    if(w.open) stages[1].push(pitch);
  }
}
console.log('R1 & R2 winning pitches',stages);
for(let fps of [30,60,120,240]){
  let {w,p,c,move,aim,click}=test(1,fps);
  click();move(.51,'A');move(2.33,'W');move(.25);
  aim(rad(-27));click();move(.7);
  console.log('R2 simple',fps,w.open,xyz(p),xyz(c));
}
assert.equal(issues.length,0);
 
for(const fps of [30,60,120,144]){
const w=new World(3,()=>{});
const move=(s,k={})=>{for(let n=0;n<s*fps;n++)w.tick(1/fps,k)};
const align=()=>{w.pitch=.261;w.yaw=-.31;move(2.6);};
assert.equal(w.interact(),'pick');align();assert(!w.open);
w.cancel();w.pitch=-.22;w.yaw=0;
move(.68,{KeyW:1});move(.3);
w.pitch=-.48;assert.equal(w.interact(),'pick');
align();console.log('bonus',fps,w.open,w.ratio,w.sunAngle,w.growth);
assert(w.open);w.yaw=0;w.pitch=0;move(3.8,{KeyW:1});assert(w.cleared);
}
