// The three instruments in the garden share a compass face.
(() => {
  'use strict';
  const T=THREE, tau=2*Math.PI;
  function texture(draw,size=512){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');ctx.setTransform(size/2,0,0,size/2,size/2,size/2);
    draw(ctx);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  function dial(type){
    const map=texture(c=>{
      const dark=type===2?'#122956':'#10525c',gold='#ffcf6a';
      function disc(r,col){c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=col;c.fill()}
      function circle(r,w,col){c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
      disc(.99,gold);disc(.96,dark);circle(.89,.01,gold);circle(.73,.023,gold);
      for(let i=0;i<64;i++){
        c.rotate(tau/64);c.fillStyle=i%8?'#e4c16e':'#fff4c4';
        c.fillRect(-.01,.764,.02,i%4?.052:.14);
      }
      c.fillStyle='#fff2bf';c.strokeStyle=gold;c.lineWidth=.03;
      if(type===2){
        c.beginPath();c.moveTo(-.64,0);c.quadraticCurveTo(0,-.67,.64,0);
        c.quadraticCurveTo(0,.67,-.64,0);c.stroke();
        disc(.236,gold);disc(.145,dark);disc(.057,'#fff');
        for(const s of [-1,1]){
          c.beginPath();c.moveTo(-.09,.43*s);c.lineTo(0,.62*s);
          c.lineTo(.09,.43*s);c.closePath();c.fill();
        }
      }else if(type===1){
        c.lineWidth=.055;c.strokeStyle='#b8fff6';c.strokeRect(-.39,-.39,.78,.78);
        c.rotate(Math.PI/4);c.fillRect(-.12,-.12,.24,.24);
      }else{
        for(let i=0;i<12;i++){
          c.rotate(tau/12);
          c.beginPath();c.moveTo(-.074,.28);c.lineTo(0,i%3?.47:.655);
          c.lineTo(.074,.28);c.closePath();c.fill();
        }
        circle(.21,.023,gold);disc(.151,'#ffffce');
      }
    });
    return new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,alphaTest:.5}));
  }
  function haze(){
    return texture(c=>{
      const grad=c.createRadialGradient(0,0,0,0,0,1);
      grad.addColorStop(0,'white');grad.addColorStop(.4,'#ffffffa2');grad.addColorStop(1,'#ffffff00');
      c.fillStyle=grad;c.fillRect(-1,-1,2,2);
    },128);
  }
  function instruments(scene,w,hero){
    const i=w.i, fx=[], glowMap=haze();
    function place(obj,x,y,z,scale=1){
      scene.add(obj);obj.position.set(x,y,z);obj.scale.setScalar(scale);return obj;
    }
    const plain=(color)=>new T.MeshBasicMaterial({color,side:T.DoubleSide});
    const white=plain(0xfff4bb),gold=plain(0xffb335),blue=plain(0x90fff8);
    function halo(x,y,z,r,mat=white,thick=.01){
      return place(new T.Mesh(new T.RingGeometry(r-thick,r,96),mat),x,y,z);
    }
    function light(x,y,z,s,color,opacity=.45){
      return place(new T.Sprite(new T.SpriteMaterial({map:glowMap,transparent:true,opacity,color,
        blending:T.AdditiveBlending,depthWrite:false})),x,y,z,s);
    }
    function block(x,y,z,a,b,c,mat){
      const m=place(new T.Mesh(new T.BoxGeometry(a,b,c),mat),x,y,z);
      m.receiveShadow=true;return m;
    }
    if(i===0){
      place(dial(0),0,1.13,-4.37,1.49);
      for(let j=0;j<3;j++){
        const z=-1.42+j*.45;
        for(const s of [-1,1]){
          const bar=block(s*.128,.01,z,.315,.009,.056,new T.MeshLambertMaterial({color:0xa97234}));
          bar.rotation.y=-s*.49;
        }
      }
    }
    if(i===1){
      const {x,z}=w.altar;
      block(x,.08,z,1.6,.16,1.6,new T.MeshPhongMaterial({color:0x136670}));
      block(x,.125,z,1.617,.035,1.617,gold);
      place(dial(1),x,.165,z,1.58).rotation.x=-Math.PI/2;
      const pulse=halo(x,.19,z,.75,blue,.032);pulse.rotation.x=-Math.PI/2;
      const spark=light(x,.32,z,2.25,0x9cfff5,.5);
      const mark=place(new T.Mesh(new T.OctahedronGeometry(.14),white),x,1.08,z);
      fx.push(t=>{
        pulse.position.y=.2+(.5+.5*Math.sin(t*2.3))*.12;
        mark.position.y=1.02+Math.sin(2*t)*.06;mark.rotation.y=t;
        mark.scale.y=1.6;mark.visible=spark.visible=pulse.visible=!w.open;
      });
    }
    if(i===2){
      const v=w.view,g=w.gate;
      place(dial(2),v.x,.012,v.z,2.08).rotation.x=-Math.PI/2;
      const rim=halo(v.x,.02,v.z,1.12,white,.024);rim.rotation.x=-Math.PI/2;
      const sun=light(v.x,.14,v.z,2.7,0xffce68,.5);
      const arcs=[];
      // Two half astrolabes on different planes have the same angular radius
      // only from the eye mosaic. Their tips converge on the sight line to the gate.
      for(const [index,t] of [[0,.396],[1,.771]]){
        const r=2.24*t,x=v.x+(g.x-v.x)*t,y=v.y+(2.14-v.y)*t,z=v.z+(g.z-v.z)*t;
        const obj=place(new T.Group(),x,y,z);
        const mat=index?blue:white;
        function arc(radius,width,material){
          const part=new T.Mesh(new T.TorusGeometry(radius,width,7,72,Math.PI),material);
          part.rotation.z=index?-Math.PI/2:Math.PI/2;obj.add(part);
        }
        arc(r,.057*t,mat);arc(r*1.104,.018*t,gold);
        for(let j=0;j<=12;j++){
          const a=j*Math.PI/12+(index?-1:1)*Math.PI/2;
          const gem=new T.Mesh(new T.OctahedronGeometry(t*(j%6?.056:.169)),mat);
          gem.position.set(r*Math.cos(a),r*Math.sin(a),0);obj.add(gem);
        }
        arcs.push(obj);
      }
      const parts=[];
      for(let n=0;n<10;n++){
        const chunk=new T.Group();scene.add(chunk);
        const surface=new T.Mesh(new T.BoxGeometry(2.96,.36,.622),
          new T.MeshPhongMaterial({color:n%2?0xe4e1cc:0xfff5d9,emissive:0x42497f}));
        surface.receiveShadow=true;surface.position.y=-.18;chunk.add(surface);
        const band=new T.Mesh(new T.BoxGeometry(2.96,.012,.028),white);
        band.position.z=.30;chunk.add(band);
        for(const s of [-1,1]){
          const border=new T.Mesh(new T.BoxGeometry(.074,.014,.62),gold);
          border.position.x=1.35*s;chunk.add(border);
        }
        chunk.position.z=-(n+.5)*.62;parts.push(chunk);
      }
      fx.push(t=>{
        rim.scale.setScalar(1+.028*Math.sin(t*2.1));sun.material.opacity=.31+.16*Math.sin(t*2.1);
        arcs.forEach((obj,j)=>{
          obj.rotation.z=(j?1:-1)*w.growth*2.5;
          obj.scale.setScalar(1+w.growth*w.growth*4);
          obj.visible=w.growth<.95;
        });
        parts.forEach((part,n)=>{
          const rise=T.MathUtils.smoothstep(w.growth,n*.066,n*.066+.39);
          part.visible=rise>0;part.position.y=-(1-rise)*6;
        });
      });
    }
    const motes=new T.BufferGeometry(),coords=[];
    for(let j=0;j<150;j++)coords.push(Math.random()*11-5.5,Math.random()*7,Math.random()*19-10);
    motes.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    const points=place(new T.Points(motes,new T.PointsMaterial({map:glowMap,size:.075,transparent:true,
      color:0xffefaa,opacity:.91,depthWrite:false,blending:T.AdditiveBlending})),0,0,0);
    fx.push(t=>{points.position.x=.25*Math.sin(t*.65);points.position.y=.25*Math.cos(t*.44)});
    if(w.cube){
      const relic=makeRelic(i===3?2:i);scene.add(relic.group);
      const shade=place(new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
        map:glowMap,color:0x472038,depthWrite:false,transparent:true,opacity:.55})),0,.008,0);
      shade.rotation.x=-Math.PI/2;
      const footprint=place(new T.Mesh(new T.RingGeometry(.65,.7,4),new T.MeshBasicMaterial({
        color:0x00f6ed,side:T.DoubleSide,transparent:true,opacity:.99})),0,0,0);
      footprint.rotation.set(-Math.PI/2,0,Math.PI/4);
      const sparkle=light(0,0,0,1.5,0xffb14a,.43);
      fx.push((t,dt,hot)=>{
        const c=w.cube,group=relic.group;
        if(!c){
          shade.visible=footprint.visible=sparkle.visible=false;
          group.scale.setScalar(Math.max(.0001,w.origin.s*(1-w.growth*4)));
          group.visible=w.growth<.25;return;
        }
        if(hero){
          group.position.set(1.44,1.39+.09*Math.sin(1.34*t),3.43);
          group.rotation.set(.19+.05*Math.sin(.77*t),-.32+t*.147,-.19);
          group.scale.setScalar(1.14);
          shade.position.set(1.44,.01,3.43);shade.scale.setScalar(2.16);
          sparkle.position.copy(group.position);sparkle.position.z-=.6;sparkle.scale.setScalar(3.3);
          footprint.visible=false;
        }else{
          const y=w.held?w.landing:w.support(c);
          group.position.set(c.x,c.y,c.z);group.scale.setScalar(c.s);
          group.visible=c.s>.015;
          shade.position.set(c.x,y+.016,c.z);shade.scale.setScalar(c.s*1.93);
          shade.material.opacity=.56/(1+Math.abs(c.y-c.s/2-y)*.65);
          footprint.visible=w.held;footprint.position.set(c.x,y+.023,c.z);footprint.scale.setScalar(c.s);
          footprint.material.color.setHex(w.valid?0x36ffde:0xff655a);
          sparkle.visible=false;
          relic.hover(hot,w.held);
        }
        relic.update(dt,t);
      });
    }
    return (t,dt,hot)=>fx.forEach(f=>f(t,dt,hot));
  }
  window.makeView=function(w,hero){
    const scene=new T.Scene(),i=w.i;
    const cam=new T.PerspectiveCamera(hero?58:68,innerWidth/innerHeight,.035,280);
    cam.rotation.order='YXZ';
    const hemi=new T.HemisphereLight([0xfff7ee,0xffe3de,0xa5bcff,0xffdfec][i],[0x96b6d0,0x9589ad,0x7567aa,0x897cb4][i],i===2?1.62:1.68);
    const sun=new T.DirectionalLight([0xffedcf,0xffd2aa,0xffba99,0xffcb83][i],[2.03,2.38,1.18,2.32][i]);
    sun.position.set(i===1?9:-9,16,6);
    sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-13,right:13,bottom:-13,top:13,near:.65,far:45});
    sun.shadow.mapSize.set(1536,1536);
    sun.shadow.normalBias=.017;sun.shadow.bias=-.00016;
    scene.add(sun,hemi);
    const sky=buildHorizon(scene,i),garden=buildGarden(scene,i===3?1:i),p=w.gate;
    const portal=makePortal(scene,i,p.x,p.y,p.z);
    const art=instruments(scene,w,hero);
    function draw(dt,t,hot){
      if(hero){cam.position.set(0,2.15,7);cam.rotation.set(-.08,0,0)}
      else{
        const o=w.eye();cam.position.set(o.x,o.y,o.z);
        cam.rotation.set(w.pitch,w.yaw,0);
      }
      const eclipse=i===3?w.focus*.46+w.growth*.54:0;
      if(i===3){
        sun.intensity=2.32-eclipse*2.23;
        hemi.intensity=1.68-eclipse*.78;
        hemi.color.setRGB(1-.71*eclipse,.74-.31*eclipse,.85+.15*eclipse);
      }
      sky(dt,t,cam,eclipse);garden(dt,t);portal.update(dt,t,w.open);art(t,dt,hot);
    }
    function dispose(){
      const bag=new Set();
      scene.traverse(o=>{
        if(o.geometry)bag.add(o.geometry);
        if(o.material)for(const m of [o.material].flat()){
          bag.add(m);for(const value of Object.values(m))if(value?.isTexture)bag.add(value);
        }
      });
      for(const item of bag)item.dispose();
      sun.shadow.dispose();
    }
    return {scene,cam,draw,dispose};
  };
})();
