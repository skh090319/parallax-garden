// Garden runtime. No server, imported modules, or network requests are required.
(() => {
  'use strict';
  const $=id=>document.getElementById(id), canvas=$('world');
  const rooms=[
    {name:'거리의 뜰',mission:'높은 테라스 위의 빛으로 들어가세요.',
      hints:['붉은 큐브를 든 채 시선을 천천히 위로 옮겨 보세요.',
        '출발한 자리에서 큐브를 집고 벽의 해 문양을 향해 내려놓으세요.',
        '큐브에 바짝 붙어 앞으로 점프하세요. 큐브 위에서 한 번 더 점프하면 됩니다.']},
    {name:'작은 태양',mission:'청록빛 제단에 들어맞는 빛을 바치세요.',
      hints:['거대한 물건도 멀리서 보면 손에 쥘 만큼 작아집니다.',
        '멀리서 큐브를 집고 왼쪽 제단 앞까지 다가가세요.',
        '제단에서 두세 걸음 물러선 뒤 내려다보세요. 한 변이 1.16 m 이하이면 됩니다.']},
    {name:'겹쳐진 하늘',mission:'두 개의 반원을 하나의 원으로 만드세요.',
      hints:['한쪽 눈을 감은 것처럼 보세요. 움직일 때 가까운 반원이 더 빨리 움직입니다.',
        '왼쪽 바닥에 새겨진 눈 문양은 누군가 바라보던 자리입니다.',
        '눈 문양 중앙에 서서 원 한가운데의 문을 잠시 바라보세요.']},
    {name:'일식',mission:'금빛 큐브로 태양을 가리세요.',
      hints:['태양도 손바닥으로 가릴 수 있습니다. 집는 순간의 크기를 기억하세요.',
        '큐브가 해보다 조금 크게 보일 만큼 다가가서 집으세요.',
        '처음 자리에서 앞으로 세 걸음 가세요. 큐브를 집고 오른쪽 하늘의 태양과 잠시 겹쳐 보세요.']}
  ];
  let renderer;
  try{
    renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  }catch{
    for(const tag of ['home','shade','tools'])$(tag).hidden=true;
    $('failure').hidden=false;return;
  }
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const sound=new GardenAudio();
  const get=(k,d='')=>{try{return localStorage.getItem('parallax-'+k)??d}catch{return d}};
  const set=(k,v)=>{try{localStorage.setItem('parallax-'+k,v)}catch{}};
  const clock=()=>performance.now()/1000;
  const show=(tag,value)=>{$(tag).hidden=!value};
  const write=(tag,text)=>{if($(tag).textContent!==text)$(tag).textContent=text};
  let state='home',w,view,keys={},elapsed=0,total=0,time=0,hint=0,hot=false;
  let muted=get('mute')==='1',unlocked=Number(get('room','0')),clicks=0;
  let timer=0,notice=0,tip='',mouse=null,scale=1,slow=0,fast=0;
  let seenOpen=false,seenFoot=false,seenFocus=false,hoverCooldown=0;
  const play=(...a)=>sound.play(...a);
  const live=()=>state==='play';
  const locked=()=>document.pointerLockElement===canvas;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  $('sense').value=get('sense','1');
  $('sense').oninput=()=>set('sense',$('sense').value);
  function mute(value){
    muted=value;set('mute',muted?'1':'0');sound.mute(value);
    $('sound').querySelector('use').setAttribute('href',muted?'#silent':'#vol');
    $('sound').title=muted?'소리 켜기 (M)':'소리 끄기 (M)';
    $('sound').setAttribute('aria-label',$('sound').title);
  }
  mute(muted);
  function resize(){
    const width=innerWidth,height=innerHeight;
    const ratio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(2250000/Math.max(1,width*height)))*scale;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width,height,false);
    if(view){view.cam.aspect=width/height;view.cam.updateProjectionMatrix()}
  }
  window.addEventListener('resize',resize);
  function panels(mode){
    keys={};mouse=null;state=mode;
    canvas.classList.toggle('live',live());
    for(const id of ['home','end','pause','controls']) show(id,id===mode);
    show('hud',live());show('shade',mode==='home');
    show('tools',!live()&&mode!=='transition');
    show('modal',['controls','end','pause'].includes(mode));
    if(!live()&&mode!=='transition'&&locked())document.exitPointerLock();
    sound.pause(mode==='pause'||mode==='controls');
  }
  function setup(i,hero=false){
    view?.dispose();
    w=new World(i,play); view=makeView(w,hero);
    hot=false;seenOpen=w.open;seenFoot=false;seenFocus=false;
    timer=0;notice=0;tip='';time=0;hint=0;elapsed=0;keys={};
    write('message','');write('tips','');write('target','');
    write('number',i===3?'HIDDEN   GARDEN':'GARDEN   0'+(i+1)+'   /   03');
    write('name',rooms[i].name);write('mission',rooms[i].mission);
    view.draw(.01,0,false);renderer.shadowMap.needsUpdate=true;
    sound.room(i);slow=fast=0;
    if(!hero){set('room',i);unlocked=i}
  }
  function home(){
    panels('home');setup(0,true);$('fade').style.opacity=0;
    show('continue',unlocked>0&&unlocked<4);
    write('continue',unlocked===3?'숨은 정원　·　일식':'이어 하기　·　0'+(unlocked+1)+'  '+(rooms[unlocked]?.name||''));
  }
  function say(text,length=4){timer=length;tip=text}
  function announce(text,length=2.9){notice=length;write('message',text)}
  function lock(){
    if(locked())return;
    function fallback(){if(live()&&!locked())say('마우스를 드래그해 둘러보세요. 클릭 또는 E로 물체를 조작할 수 있습니다.',6)}
    try{canvas.requestPointerLock().catch?.(fallback)}catch{fallback()}
  }
  function start(i){
    sound.start();play('click');panels('play');lock();setup(i);total=0;clicks=0;
    $('fade').style.opacity=0;
  }
  function pause(){if(live())panels('pause')}
  function resume(){panels('play');sound.start();lock()}
  function reset(){
    const i=w.i;
    if(!live())resume();
    setup(i);play('reset');announce('정원을 처음 상태로 돌렸습니다.',1.4);
  }
  function finish(){
    panels('transition');play('exit');$('fade').style.opacity=1;
    const next=w.i+1;
    setTimeout(()=>{
      if(next<3){
        setup(next);panels('play');
        if(document.hidden)pause();
        else if(!locked())say('마우스를 드래그해 주위를 둘러보세요.');
      }else{
        const secs=Math.floor(total%60);
        const eclipse=w.i===3;
        write('ending',eclipse?'손안의 태양':'정원 밖으로');
        write('epilogue',eclipse?'저 멀리서 밤이 찾아왔다.\n손안에 있던 작은 빛 하나로.':'멀리 있던 두 조각이 하나의 원이 되었다.\n바뀐 것은 당신이 서 있던 자리였다.');
        write('record',(eclipse?'일식 완성':'정원 3곳')+'  ·  '+Math.floor(total/60)+'분 '+String(secs).padStart(2,'0')+'초  ·  '+(eclipse?'태양을 가렸습니다':'큐브 이동 '+clicks+'회'));
        show('bonus',!eclipse);$('again').className=eclipse?'main':'';
        set('room',3);unlocked=3;panels('end');sound.room(3);play('end');
      }
      $('fade').style.opacity=0;
    },510);
  }
  function interact(cancel=false){
    if(!live())return;
    const result=cancel?w.cancel():w.interact();
    if(result==='invalid'){play('invalid');say('공간이 부족합니다. 뒤로 물러나거나 시선을 옮겨 보세요.',2.5)}
    if(result==='pick'){timer=0}
    if(result==='drop'){clicks++;timer=0}
    renderer.shadowMap.needsUpdate=true;
  }
  function toggleFull(){
    const promise=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
    promise?.catch(()=>{});
  }
  let from='home';
  function controls(){from=state;panels('controls')}
  $('close').onclick=()=>panels(from);
  $('how').onclick=$('guide').onclick=controls;
  $('start').onclick=$('again').onclick=()=>start(0);
  $('bonus').onclick=()=>start(3);
  $('continue').onclick=()=>start(unlocked);
  $('resume').onclick=resume;$('restart').onclick=reset;
  $('quit').onclick=$('homeBtn').onclick=home;
  $('sound').onclick=()=>{sound.start();mute(!muted);if(!muted)play('click')};
  $('fullscreen').onclick=toggleFull;
  document.addEventListener('pointerlockchange',()=>{if(!locked()&&live())pause()});
  window.addEventListener('blur',()=>{keys={};pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  document.addEventListener('contextmenu',e=>{if(live())e.preventDefault()});
  canvas.addEventListener('mousedown',e=>{
    if(!live())return;
    if(e.button===2)interact(true);
    else if(e.button===0){
      if(locked())interact();
      else mouse={x:e.clientX,y:e.clientY,moved:false};
    }
  });
  window.addEventListener('mouseup',e=>{
    if(mouse&&e.button===0&&!mouse.moved)interact();
    mouse=null;
  });
  document.addEventListener('mousemove',e=>{
    if(!live()||(!locked()&&!mouse))return;
    const dx=locked()?e.movementX:e.clientX-mouse.x,dy=locked()?e.movementY:e.clientY-mouse.y;
    if(mouse){
      if(Math.hypot(dx,dy)>2)mouse.moved=true;
      mouse.x=e.clientX;mouse.y=e.clientY;
    }
    const sensitivity=.00215*Number($('sense').value);
    w.yaw-=dx*sensitivity;
    w.pitch=clamp(w.pitch-dy*sensitivity,-1.495,1.495);
  });
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    const k=e.code;
    if(e.repeat)return;
    if(k==='KeyM')mute(!muted);
    if(k==='KeyF')toggleFull();
    if(k==='Escape'){
      if(state==='controls')panels(from);
      else if(live())pause();
      return;
    }
    if(!live())return;
    if(k==='Space'||k.startsWith('Arrow'))e.preventDefault();
    keys[k]=true;
    if(k==='Space')w.jump();
    if(k==='KeyR')reset();
    if(k==='KeyP')pause();
    if(k==='KeyE')interact();
    if(k==='KeyH'){
      const tips=rooms[w.i].hints;
      if(w.open&&w.i!==0)say('빛나는 문 안으로 걸어 들어가세요.',4);
      else say(tips[Math.min(hint++,tips.length-1)],7);
    }
  });
  window.addEventListener('keyup',e=>{keys[e.code]=false});
  function status(dt){
    timer-=dt;notice-=dt;hoverCooldown-=dt;
    if(notice<=0)write('message','');
    const aim=w.aim();
    if(aim&&!hot&&hoverCooldown<0){play('hover');hoverCooldown=.65}
    hot=aim;
    if(w.respawn){w.respawn=false;announce('발판으로 돌아왔습니다.',1.8)}
    if(w.open&&!seenOpen){
      seenOpen=true;timer=0;
      write('mission','빛나는 문을 통과하세요.');
      announce(w.i===3?'태양이 잠들었습니다.':w.i===2?'두 조각이 하나가 되었습니다.':'제단이 빛을 받아들였습니다.');
    }
    if(w.i===0&&w.footing&&!seenFoot){
      seenFoot=true;play('align');say('위쪽 테라스를 향해 한 번 더 점프하세요.',3);
    }
    if(w.i===2&&w.offset<.76&&!seenFocus){seenFocus=true;play('align')}
    $('reticle').className=hot?'hot':w.held&&!w.valid?'bad':'';
    let target='',base='';
    if(w.held){
      target=w.valid?'놓기　·　'+w.cube.s.toFixed(2)+' m':'공간 부족';
      base='왼쪽 클릭  내려놓기　　우클릭  취소';
    }else if(hot)target='왼쪽 클릭　·　집기';
    if(w.i===0&&!w.held){
      if(w.p.y>2.29&&w.p.z<-4.1)base='빛나는 문을 통과하세요.';
      else if(time<14&&clicks===0)base='W A S D  이동　　마우스  둘러보기　　Space  점프';
      else if(time<35&&!seenFoot)base='Space  점프　　 H  힌트';
    }else if(w.i===1&&!w.open&&w.seated)base='제단에 놓기에는 너무 큽니다.';
    if(w.i===2&&!w.open&&w.offset<.76){
      base='원 안의 문을 잠시 바라보세요.';
      if(w.focus>0)target='정렬　'+Math.round(w.focus*100)+'%';
    }
    if(w.open&&w.i===2&&w.growth>=1)base='다리를 건너 빛으로 들어가세요.';
    if(w.i===3&&w.held&&w.sunAngle<.21){
      if(!w.match)base=w.ratio<.168?'큐브가 작아 보입니다. 더 가까운 곳에서 집어 보세요.':'큐브가 너무 커 보입니다. 조금 물러나서 집어 보세요.';
      else base='조준점을 태양 한가운데 두세요.';
      if(w.focus>0)target='일식　'+Math.round(w.focus*100)+'%';
    }
    if(w.i===3&&w.open)base='빛나는 문을 통과하세요.';
    if(target){
      const offset=w.i===2?17:w.i===1?25:11;
      $('target').style.setProperty('--drop',offset+'vh');
    }
    write('target',target);write('tips',timer>0?tip:base);
  }
  let last=clock(),lastDraw=0;
  function frame(){
    requestAnimationFrame(frame);
    const now=clock(),raw=now-last;last=now;
    if(document.hidden||state==='pause'||state==='controls')return;
    if(state==='home'&&now-lastDraw<.029)return;
    const dt=Math.min(.1,now-lastDraw);lastDraw=now;
    elapsed+=dt;
    if(live()){
      time+=dt;total+=dt;
      const moving=w.falling||w.held||w.growth>0&&w.growth<1;
      const n=Math.max(1,Math.ceil(dt*120));
      for(let step=0;step<n&&!w.cleared;step++)w.tick(dt/n,keys);
      status(dt);
      if(w.cleared)finish();
      if(moving||w.held||w.falling||w.growth>0&&w.growth<1)renderer.shadowMap.needsUpdate=true;
      if(time>1){
        slow=raw>.029?slow+1:Math.max(slow-1,0);
        fast=raw<.019?fast+1:0;
        if(slow>23&&scale>.62){scale=Math.max(.62,scale-.13);resize();slow=0}
        if(fast>240&&scale<1){scale=Math.min(1,scale+.08);resize();fast=0}
      }
    }
    if(state==='home')renderer.shadowMap.needsUpdate=true;
    view.draw(dt,elapsed,hot);
    sound.update(dt,view.cam.position,w.yaw);
    renderer.render(view.scene,view.cam);
  }
  resize();home();frame();
})();
