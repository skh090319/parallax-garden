/* The heliostat. All measurements are relative to the threshold. */
(() => {
  'use strict';
  const T=THREE;
  window.makePortal=function(scene,index,x,y,z) {
    const root=new T.Group();
    root.position.set(x,y,z);
    scene.add(root);
    const stone=new T.MeshPhongMaterial({color:0xffe8ca,emissive:0x291c14,shininess:5});
    const shade=new T.MeshPhongMaterial({color:0xc19274,emissive:0x22140d,shininess:5});
    const gold=new T.MeshPhongMaterial({color:0xffbb60,emissive:0x7d4116,shininess:38,specular:0xffdda3});
    const trim=new T.MeshBasicMaterial({color:0xfff7c7});
    const blue=new T.MeshPhongMaterial({color:0x195366,emissive:0x0a2531,shininess:38});
    const batches=new Map();
    function part(g,m,X,Y,Z,a=0) {
      if(!batches.has(m)) batches.set(m,{p:[],n:[]});
      const b=batches.get(m);
      g.rotateZ(a);
      g.translate(X,Y,Z);
      const p=g.attributes.position,n=g.attributes.normal;
      const count=g.index ? g.index.count : p.count;
      for(let i=0;i<count;i++) {
        const j=g.index?g.index.getX(i):i;
        b.p.push(p.getX(j),p.getY(j),p.getZ(j));
        b.n.push(n.getX(j),n.getY(j),n.getZ(j));
      }
      g.dispose();
    }
    const box=(m,X,Y,Z,w,h,d,a)=>part(new T.BoxGeometry(w,h,d),m,X,Y,Z,a);
    const pi=Math.PI;
    for (const s of [-1,1]) {
      const X=s*1.53;
      box(stone,X,1.55,0,.51,3.1,.69);
      for(const [h,w,t,m] of [[.10,.62,.20,stone],[.22,.62,.04,gold],[.29,.57,.1,shade],
        [.355,.575,.03,stone],[.42,.53,.03,gold],[2.76,.54,.045,gold],[2.83,.57,.07,stone],
        [2.9,.6,.065,shade],[2.97,.62,.08,stone],[3.04,.62,.06,gold],[3.10,.62,.06,stone]]) {
        box(m,X,h,0,w,t,w+.2);
      }
      box(blue,X,1.58,.35,.187,2.29,.03);
      box(gold,X,1.58,.367,.036,2.31,.027);
      for(const side of [-1,1]) box(gold,X+.11*side,1.58,.35,.021,2.29,.029);
      for(const Y of [.65,2.52]) {
        box(gold,X,Y,.384,.168,.168,.028,pi/4);
        box(trim,X,Y,.403,.10,.10,.02,pi/4);
      }
      box(gold,s*1.254,1.55,.02,.053,3.1,.64);
      box(trim,s*1.226,1.55,.309,.018,3.1,.044);
    }
    function arch(m,r,R,front,depth,start=0,end=pi,steps=52) {
      const sh=new T.Shape();
      sh.absarc(0,0,R,start,end,false);
      sh.absarc(0,0,r,end,start,true);
      sh.closePath();
      part(new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false,curveSegments:steps}),m,0,3.1,front-depth);
    }
    arch(shade,1.25,1.81,.29,.64);
    arch(gold,1.22,1.28,.36,.72);
    arch(trim,1.215,1.235,.371,.04);
    arch(stone,1.28,1.34,.383,.76);
    arch(blue,1.34,1.45,.35,.07);
    arch(gold,1.377,1.395,.361,.035);
    arch(gold,1.45,1.478,.37,.08);
    arch(gold,1.768,1.788,.394,.08);
    arch(stone,1.79,1.84,.41,.82);
    for(let i=0;i<19;i++) {
      const a=pi*i/19,b=pi*(i+1)/19,h=(a+b)*.5;
      arch(i===9 ? gold : stone,1.48,1.766,.37,.71,a+.004,b-.004,4);
      box(gold,Math.cos(h)*1.62,3.1+Math.sin(h)*1.62,.377,.073,.073,.03,h+pi/4);
      box(trim,Math.cos(h)*1.386,3.1+Math.sin(h)*1.386,.374,.045,.045,.03,h+pi/4);
    }
    box(gold,0,4.8,.42,.434,.434,.09,pi/4);
    box(blue,0,4.8,.47,.344,.344,.06,pi/4);
    box(trim,0,4.8,.51,.204,.204,.04,pi/4);
    for(const [m,b] of batches) {
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
      const mesh=new T.Mesh(g,m);
      mesh.castShadow=mesh.receiveShadow=m!==trim;
      root.add(mesh);
    }

    const shape=new T.Shape();
    shape.moveTo(-1.23,0);
    shape.lineTo(1.23,0);
    shape.lineTo(1.23,3.1);
    shape.absarc(0,3.1,1.23,0,pi,false);
    shape.closePath();
    const uniforms={tm:{value:0},light:{value:index===0?1:0}};
    const veil=new T.ShaderMaterial({
      uniforms,side:T.DoubleSide,
      vertexShader:`
        varying vec2 q;
        void main() {
          q=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float tm, light;
        varying vec2 q;
        float ring(float r,float R,float w){
          return 1.-smoothstep(w,w+.006,abs(r-R));
        }
        void main() {
          vec2 p=q-vec2(0.,2.22);
          float t=tm*.4, a=atan(p.y,p.x),r=length(p);
          float edge=1.23-length(vec2(q.x,max(0.,q.y-3.1)));
          float rays=sin(a*16.+t)*.5+.5;
          float star=.176+.51*exp(-5.2*abs(sin(a*2.)));
          float sun=max(ring(r,.22,.014),1.-smoothstep(.14,.15,r));
          sun+=smoothstep(.26,.27,r)*(1.-smoothstep(star,star+.025,r));
          sun+=ring(r,.51,.009)+ring(r,.72,.005)+ring(r,.775,.009);
          sun+=ring(r,.745,.02)*smoothstep(.86,.91,cos(32.*a-t));
          sun+=step(.77,r)*ring(abs(q.x),0.,.006);
          vec3 dark=mix(vec3(.015,.022,.083),vec3(.052,.165,.24),exp(-r*1.4));
          dark+=vec3(.24,.12,.04)*exp(-edge*13.);
          dark=mix(dark,vec3(1.,.65,.20),min(sun,1.));
          float silk=sin(q.x*23.+sin(q.y*1.9+t)+t)+sin(q.x*14.+q.y*.8-t);
          vec3 bright=mix(vec3(.10,.72,.77),vec3(1.,.98,.75),
            smoothstep(-.10,1.15,edge+.08*silk+.08*rays));
          bright+=vec3(.69,.5,.18)*exp(-1.23*r)+vec3(.7,.55,.28)*exp(-edge*11.);
          bright+=.21*ring(r,mod(t*.75,2.6),.008);
          gl_FragColor=vec4(mix(dark,bright,light)+sin(light*3.14159)*vec3(.52,.31,.16),1.);
          #include <colorspace_fragment>
        }`
    });
    root.add(new T.Mesh(new T.ShapeGeometry(shape,48),veil));
    const crown=new T.Mesh(new T.OctahedronGeometry(.145),gold);
    crown.scale.y=1.65;
    crown.castShadow=true;
    root.add(crown);
    const dust=new T.BufferGeometry();
    const pos=new T.Float32BufferAttribute(new Float32Array(56*3),3);
    dust.setAttribute('position',pos);
    const flecks=new T.Points(dust,new T.PointsMaterial({size:.023,color:0xfff6bf,transparent:true,depthWrite:false}));
    flecks.frustumCulled=false;
    root.add(flecks);
    return {update(dt,elapsed,openBoolean) {
      const t=elapsed;
      uniforms.tm.value=t;
      const o=uniforms.light.value=T.MathUtils.clamp(uniforms.light.value+(openBoolean?1:-1)*dt*1.31,0,1);
      crown.position.set(0,5.46+.063*Math.sin(1.7*t),.13);
      crown.rotation.y=t*.74;
      trim.color.setRGB(1-.44*o,.71+.29*o,.24+.73*o);
      for(let i=0;i<pos.count;i++) {
        const f=(i*.618+t*(.07+.018*(i%4)))%1;
        pos.setXYZ(i,1.12*Math.sin(i*34.72+.28*Math.sin(t*.5+i)),f*3.66,.15+.85*(.5+.5*Math.sin(i*3.44+t*.41)));
      }
      pos.needsUpdate=true;
      flecks.material.opacity=.52+.42*o;
    }};
  };
})();
