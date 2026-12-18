// Metres, Y up. Both the renderer and the character use the same world-space boxes.
(() => {
  "use strict";
  const EYE = 1.62, HEAD = 1.8, R = .27, G = 19.6, EPS = .0001;
  const box = (l,b,n,r,t,f) => ({l,b,n,r,t,f});
  function cubeBox(c) {
    const h = c.s / 2;
    return box(c.x-h,c.y-h,c.z-h,c.x+h,c.y+h,c.z+h);
  }
  const overlap = (x,z,h,b) => x+h>b.l+EPS && x-h<b.r-EPS && z+h>b.n+EPS && z-h<b.f-EPS;
  // Intersect a ray with a solid expanded by an amount proportional to distance.
  // Each of the six slab inequalities is linear in distance, even as the cube grows.
  function cast(o,d,b,k=0) {
    let lo=0, hi=Infinity;
    function clip(a,v) {
      if (v>1e-9) lo=Math.max(lo,a/v);
      else if (v< -1e-9) hi=Math.min(hi,a/v);
      else if (a>0) return false;
      return lo<=hi;
    }
    return clip(b.l-o.x,d.x+k) && clip(o.x-b.r,k-d.x)
      && clip(b.b-o.y,d.y+k) && clip(o.y-b.t,k-d.y)
      && clip(b.n-o.z,d.z+k) && clip(o.z-b.f,k-d.z) ? lo : Infinity;
  }
  class World {
    constructor(i,sound) {
      this.i=i; this.sound=sound; this.held=false; this.open=i===0;
      this.p={x:0,y:0,z:i===0?6.8:7.8,vy:0,vx:0,vz:0,ground:true};
      this.pitch=[-.32,-.09,-.12,-.228][i]; this.yaw=0;
      this.cube=i===0?{x:0,y:.26,z:3,s:.52,vy:0}:i===1?{x:0,y:1.31,z:1.5,s:2.62,vy:0}:null;
      if(i===3)this.cube={x:0,y:.29,z:2.25,s:.58,vy:0};
      this.altar={x:-2.25,z:-4.65};
      this.view={x:-2.65,y:EYE,z:4.05};
      this.gate={x:i===2?1.35:0,y:i===0?2.30:0,z:-8};
      const {x,y}=this.gate;
      this.solids=[box(-6,-20,-11,-5.4,30,11),box(5.4,-20,-11,6,30,11),
        box(-6,-20,-11,6,30,-10),box(-6,-20,10,6,30,11),
        box(x-1.85,y,-8.42,x-1.2,y+4.3,-7.58),box(x+1.2,y,-8.42,x+1.85,y+4.3,-7.58),
        box(x-1.85,y+3.35,-8.42,x+1.85,y+4.85,-7.58),box(x-1.2,y,-8.08,x+1.2,y+3.35,-7.92)];
      if(i===2) this.solids.push(box(-5.4,-2,0,5.4,0,10),box(-5.4,-2,-10,5.4,0,-6.2));
      else this.solids.push(box(-5.4,-2,-10,5.4,0,10));
      if(!i) this.solids.push(box(-5.4,0,-10,5.4,2.30,-4.4));
      if(i===1) this.solids.push(box(-3.05,0,-5.45,-1.45,.16,-3.85));
      this.step=0; this.coyote=.09; this.buffer=0; this.focus=0; this.growth=0;
      this.footing=null; this.cleared=false;
    }
    eye(){const p=this.p;return {x:p.x,y:p.y+EYE,z:p.z}}
    dir(){
      const c=Math.cos(this.pitch);
      return {x:-Math.sin(this.yaw)*c,y:Math.sin(this.pitch),z:-Math.cos(this.yaw)*c};
    }
    jump(){this.buffer=.14}
    aim(){
      const c=this.cube;
      if(!c||this.i===3&&this.open) return false;
      const o=this.eye(), d=this.dir();
      let hit=Infinity;
      const k=this.held?this.ratio/2:0;
      for(const b of this.solids) hit=Math.min(hit,cast(o,d,b,k));
      if(!this.held) {
        const t=cast(o,d,cubeBox(c));
        return t<hit && t<28 && this.footing!==c;
      }
      // Moving the centre and all dimensions by the same factor preserves its projection.
      const t=Math.max(0,Math.min(4.9/this.ratio,24,hit-.0005));
      c.x=o.x+d.x*t; c.y=o.y+d.y*t; c.z=o.z+d.z*t; c.s=t*this.ratio;
      const p=this.p;
      this.valid=c.s>.085 && (!overlap(p.x,p.z,R+.01,cubeBox(c)) || c.y+c.s/2<=p.y);
      this.landing=this.support(c);
      return false;
    }
    interact(){
      const c=this.cube;
      if(!c)return '';
      if(this.held) {
        this.aim();
        if(!this.valid) return 'invalid';
        this.held=false; c.vy=0; this.falling=true;
        this.sound('drop',c); return 'drop';
      }
      if(this.aim()){
        const o=this.eye(),d=this.dir();
        const depth=(c.x-o.x)*d.x+(c.y-o.y)*d.y+(c.z-o.z)*d.z;
        this.ratio=c.s/Math.max(depth,.01);
        // Keep the original until release so a cancelled projection is reversible.
        this.origin={...c};
        this.held=true; this.aim(); this.sound('pick'); return 'pick';
      }
      return '';
    }
    cancel(){
      if(!this.held)return;
      const p=this.p,a=this.origin;
        if(overlap(p.x,p.z,R,cubeBox(a)) && a.y+a.s/2>p.y)return 'invalid';
      Object.assign(this.cube,a);this.held=false;this.sound('drop',a);
    }
    support(c){
      let y=0;
      for(const b of this.solids) if(b.t<=c.y-c.s/2+.001 && overlap(c.x,c.z,c.s/2,b)) y=Math.max(y,b.t);
      return y;
    }
    tick(dt,keys){
      const c=this.cube,p=this.p;
      if(c&&!this.held){
        const floor=this.support(c);
        c.vy-=G*dt; c.y+=c.vy*dt;
        if(c.y<=floor+c.s/2){
          if(this.falling) this.sound('land',c,Math.min(1,.33+Math.abs(c.vy)/12));
          c.y=floor+c.s/2;c.vy=0;this.falling=false;
        }
      }
      let x=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
      let z=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
      const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw),speed=(keys.ShiftLeft?6.2:4.45)/Math.max(1,Math.hypot(x,z));
      const damp=1-Math.exp(-(p.ground?22:10)*dt);
      p.vx+=((cos*x+sin*z)*speed-p.vx)*damp;p.vz+=((cos*z-sin*x)*speed-p.vz)*damp;
      this.coyote=p.ground?.1:this.coyote-dt;
      if(this.buffer>0&&this.coyote>0){
        p.vy=7.85;this.coyote=this.buffer=0;p.ground=false;this.sound('jump');
      }
      this.buffer-=dt;
      const bs=(c&&!this.held)?[...this.solids,cubeBox(c)]:this.solids;
      for(const a of ['x','z']){
        const v=p['v'+a],old=p[a]; p[a]+=v*dt;
        for(const b of bs){
          const fallingCube=c&&!this.held&&c.vy<0&&b===bs[bs.length-1];
          if((!fallingCube&&p.y+HEAD<=b.b+EPS)||p.y>=b.t-EPS||!overlap(p.x,p.z,R,b))continue;
          if(p.ground&&b.t-p.y<.19){p.y=b.t;continue}
          p[a]=old;p['v'+a]=0;break;
        }
      }
      let high=-100,under=null,ceiling=100;
      for(const b of bs){
        if(!overlap(p.x,p.z,R,b))continue;
        if(b.t<=p.y+EPS && b.t>high){high=b.t;under=b}
        if(b.b>=p.y+HEAD-EPS)ceiling=Math.min(b.b,ceiling);
      }
      p.vy-=G*dt; p.y+=p.vy*dt;
      if(p.y+HEAD>ceiling){p.y=ceiling-HEAD;p.vy=Math.min(0,p.vy)}
      this.footing=null;
      if(p.y<=high){
        if(!p.ground&&p.vy< -3)this.sound('foot');
        p.y=high;p.vy=0;p.ground=true;
        if(under&&bs.length>this.solids.length&&under===bs[bs.length-1])this.footing=c;
        this.step+=Math.hypot(p.vx,p.vz)*dt;
        if(this.step>1.87){this.step=0;this.sound('step')}
      }else p.ground=false;
      if(p.y< -3){
        Object.assign(p,{x:0,y:0,z:5,vy:0,vx:0,vz:0,ground:true});this.sound('reset');this.respawn=true;
      }
      if(this.held)this.aim();
      if(this.i===3){
        const d=this.dir();
        // The sky dome projects a solar diameter of about 0.18 radians.
        const dot=(d.x*.32+d.y*.28-d.z)/Math.hypot(.32,.28,1);
        this.sunAngle=Math.acos(Math.min(1,dot));
        this.match=this.ratio>=.168&&this.ratio<=.34;
        if(!this.open){
          const ready=this.held&&this.match&&this.sunAngle<.065&&this.valid;
          this.focus=Math.max(0,Math.min(1,this.focus+dt*(ready?.9:-1.5)));
          if(this.focus>=1){
            this.open=true;this.held=false;this.cube=null;this.sound('solve');
          }
        }else this.growth=Math.min(1,this.growth+dt*.75);
      }
      if(this.i===1&&!this.open){
        const a=this.altar;
        this.seated=!this.held && !c.vy && Math.abs(c.x-a.x)<.77 && Math.abs(c.z-a.z)<.77;
        if(this.seated && c.s<=1.16 && c.y-c.s/2>.14){
          if(!overlap(p.x,p.z,R,cubeBox({...c,x:a.x,z:a.z}))){c.x=a.x;c.z=a.z}
          this.open=true;this.sound('solve',{...a,y:.5});
        }
      }
      if(this.i===2){
        const v=this.view,g=this.gate,d=this.dir();
        const dx=g.x-p.x,dy=2.14-p.y-EYE,dz=g.z-p.z;
        this.offset=Math.hypot(v.x-p.x,v.z-p.z,p.y);
        const dot=(d.x*dx+d.y*dy+d.z*dz)/Math.hypot(dx,dy,dz);
        this.looking=dot>.978;
        if(!this.open){
          this.focus=Math.max(0,Math.min(1,this.focus+dt*(this.offset<.76&&this.looking?1.48:-2)));
          if(this.focus>=1){this.open=true;this.sound('solve')}
        } else if(this.growth<1){
          this.growth=Math.min(1,this.growth+dt*.69);
          // Each slab becomes walkable at the same instant it reaches floor height.
          const count=Math.min(10,Math.floor((this.growth-.39)/.066)+1);
          if(count>0){
            if(!this.bridge){
              this.bridge=box(-1.48,-.36,-.62,1.48,0,0);
              this.solids.push(this.bridge);
            }
            this.bridge.n=-.62*count;
            if(p.y<0&&overlap(p.x,p.z,R,this.bridge)){
              p.y=0;p.vy=0;p.ground=true;
            }
          }
        }
      }
      const g=this.gate;
      this.cleared=this.open&&Math.abs(p.x-g.x)<1.12&&Math.abs(p.y-g.y)<.85&&Math.abs(p.z-g.z)<.94;
    }
  }
  window.World=World;
})();
