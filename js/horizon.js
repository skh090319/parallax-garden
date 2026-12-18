/* PARALLAX · the outer gardens. Everything here is derived from a fixed seed.
 * One sky and sea pass, one baked landscape mesh and a single animated flock. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, {sin, cos, PI} = Math;
  function randomGenerator(seed) {
    return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  }

  // Zenith, sky, haze, shade and light on clouds, sea, sun, ambient rock, trees.
  const palettes = [
    ['094c95','2e9ec9','ffdfbb','91b8d1','fff9eb','075883','ffdf9f','507796','184f56'],
    ['4e5297','d8899b','ffe4af','b28199','fff1cd','285c80','ffdd93','846189','403d64'],
    ['070c33','273779','ed95ab','434986','f5b4cc','061c47','b4e9ff','313b75','121641'],
    ['372d78','c76c96','ffc78c','8a5488','ffdeb2','372564','ffdf90','693a7c','322256']
  ];

  // Low-frequency billows and the wisp layer are painted just once on the CPU.
  // The texture stores values rather than colours, so it relights with each sky.
  function paintClouds() {
    const rand = randomGenerator(758);
    const canvas = document.createElement('canvas');
    canvas.width = 4096;
    canvas.height = 768;
    const ctx = canvas.getContext('2d');
    const gray = v => 'rgb(' + [v,v,v].join(',') + ')';
    function dab(x, y, w, h, a = 0) {
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, a, 0, TAU);
      ctx.fill();
      if (x-w-h < 0 || x+w+h > 4096) {
        ctx.beginPath();
        ctx.ellipse(x+(x<2048 ? 4096 : -4096),y,w,h,a,0,TAU);
        ctx.fill();
      }
    }
    function cloud(x, base, w, h, strength, shade) {
      const facing = x > 2247 ? 1 : -1;
      const puffs = [];
      const mound = (cx, cy, r, aspect) => {
        const ry = r * aspect;
        puffs.push([cx, cy, r, ry]);
        for (let i=0; i<9; i++) {
          const ang = PI * (.04 + .92 * rand());
          const k = .15 + rand() * .32;
          puffs.push([cx + r*cos(ang)*.85, cy - ry*sin(ang)*.85, r*k, ry*k*.85]);
        }
      };
      // A lopsided crown and a long, ragged flat foot.
      const peak = (.28 + rand()*.32);
      for (let i=0; i<=10; i++) {
        const t = i / 10;
        const f = Math.max(0, 1 - Math.abs(t - peak) * (t > peak ? 1.55 : 2.7));
        const hh = h * (.1 + .9 * f * (.64 + rand()*.45));
        const r = w * (.06 + .063 * rand()) + hh*.09;
        mound(x + w*(t-.5), base - hh*.44, r, hh*.54/r);
      }
      const draw = (dx,dy,scale) => {
        for (const [u,v,a,b] of puffs) dab(u + dx, v + dy, a*scale, b*scale);
        dab(x+dx,base+dy,w*.59,h*.08);
      };
      ctx.globalAlpha = strength;
      ctx.fillStyle = gray(255);
      draw(0,0,1);
      const grad = ctx.createLinearGradient(x,base-h*.8,x,base+h*.11);
      grad.addColorStop(0, gray(212));
      grad.addColorStop(.55, gray(shade + 54));
      grad.addColorStop(1, gray(shade));
      ctx.fillStyle = grad;
      draw(facing*w*.024,h*.115,.86);
      ctx.fillStyle = gray(shade + 12);
      for (let i=0; i<22; i++) {
        dab(x + w*(rand()-.5), base + (rand()-.1)*h*.18,
            w*(rand()*.165+.03), h*(rand()*.05+.014));
      }
      for (let i=0; i<15; i++) {
        ctx.globalAlpha = strength * .6;
        ctx.fillStyle = gray(rand()>.55 ? 236 : shade+37);
        dab(x + w*(rand()-.5)*1.5,base + (rand()-.32)*h*.49,w*(.04+.14*rand()),1+rand()*1.3);
      }
    }
    // Brushstrokes of high cirrus.
    for (let i=0; i<61; i++) {
      const x = rand()*4096, y = 119 + 405*rand(), w = 18+99*rand();
      ctx.fillStyle = gray(252);
      for(let j=0; j<10; j++) {
        ctx.globalAlpha = .03 + rand()*.075;
        const b = (rand()-.5)*w*1.5;
        dab(x+b, y-b*.13+rand()*9,w*(.3+rand()*.68),rand()*3+.5,-.13);
      }
    }
    // Distant shelf on the horizon, larger towers to the sides of the sun.
    for (let i=0; i<29; i++) cloud(i*141,603+rand()*18,135+rand()*97,26+rand()*57,.74,132);
    for (const [x,b,w,h] of [
      [41,570,380,151],[370,576,303,78],[644,558,484,238],[930,596,168,112],
      [1270,536,324,144],[1542,576,329,123],[1757,573,405,208],
      [1932,562,162,58],[2107,573,145,53],[2291,575,152,49],
      [2474,560,312,161],[2619,566,356,255],[2924,559,227,68],
      [3192,597,478,166],[3458,575,243,111],[3772,575,327,252]
    ]) cloud(x,b,w,h,.97,70);
    for (let i=0; i<19; i++) cloud(i*216,608+rand()*13,182+rand()*158,29+rand()*37,.95,102);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    return tex;
  }
  function noiseTexture() {
    const rand = randomGenerator(2003);
    const data = new Uint8Array(256*256*4);
    for(let i=0; i<data.length; i++) data[i] = 256 * rand();
    const n = new THREE.DataTexture(data,256,256);
    n.magFilter = THREE.LinearFilter;
    n.minFilter = THREE.LinearMipmapLinearFilter;
    n.wrapS = n.wrapT = THREE.RepeatWrapping;
    n.generateMipmaps = true;
    n.needsUpdate = true;
    return n;
  }
  function sky(scene, palette, index) {
    const color = key => new THREE.Color('#' + palette[key]).convertLinearToSRGB();
    const uniforms = {
      uTime:{value:0},
      uEclipse:{value:0},
      uCloud:{value:paintClouds()},
      uNoise:{value:noiseTexture()},
      zenith:{value:color(0)},
      blue:{value:color(1)},
      haze:{value:color(2)},
      shade:{value:color(3)},
      white:{value:color(4)},
      deep:{value:color(5)},
      halo:{value:color(6)}
    };
    const mat = new THREE.ShaderMaterial({
      side:THREE.BackSide, depthWrite:false, uniforms, extensions:{derivatives:true},
      defines: {NIGHT: index===2 ? 1 : 0, ECLIPSE: index===3 ? 1 : 0},
      vertexShader:`
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
          gl_Position = p.xyww;
        }`,
      fragmentShader:`
        varying vec3 vDir;
        uniform sampler2D uCloud, uNoise;
        uniform float uTime, uEclipse;
        uniform vec3 zenith,blue,haze,shade,white,deep,halo;
        const vec3 sun = vec3(.32,.28,-1.);
        vec2 noise(vec2 p) {return texture2D(uNoise,p/256.).rg - .5;}
        float ring(float r, float d, float aa) {
          return 1. - smoothstep(0.,aa,abs(r-d));
        }
        vec3 ocean(vec3 v) {
          float dip = -v.y;
          vec2 p = v.xz * (cameraPosition.y+28.)/max(.001,dip) + cameraPosition.xz;
          float t = uTime*.2;
          vec2 uv = p*vec2(.49,1.6);
          vec2 s = noise(uv*.24+t);
          float ripple = noise(uv+2.*s+vec2(.3*t,-t)).x;
          float shimmer = .62*s.x + .38*ripple;
          float glitter = smoothstep(.19,.34,shimmer);
          vec3 col = mix(deep,blue,.7*exp(-dip*3.6));
          col += shimmer*.08 + glitter*.09;
          float b = clamp(dot(normalize(v.xz+vec2(.0001)),normalize(sun.xz)),0.,1.);
          float light = pow(b,43.)*exp(-4.*dip);
          col = mix(col, halo, clamp(light*(.7+shimmer*2.+glitter*3.),0.,1.));
          col += vec3(1.)*glitter*light;
          return mix(haze,col,.18+.82*smoothstep(0.,.117,dip));
        }
        vec3 atmosphere(vec3 v) {
          vec3 s = normalize(sun);
          vec3 right = normalize(cross(s,vec3(0.,1.,0.)));
          vec3 up = cross(right,s);
          vec2 p = vec2(dot(v,right),dot(v,up));
          float r = length(v-s);
          float y = v.y;
          float t = uTime;
          vec3 col = mix(haze,blue,1.-exp(-y*8.5));
          col = mix(col,zenith,smoothstep(.145,.84,y));
          // Painted transparencies in cylindrical coordinates.
          vec2 uv = vec2(.5+atan(v.x,-v.z)*.15915494 + .000092*t, .18 + y*.9);
          vec2 c = vec2(v.x+v.z*.73,v.y+v.z*.16);
          vec2 warp = noise(c*68.+t*.017)*.009 + noise(c*169.)*.004;
          vec4 cloud = texture2D(uCloud,uv+warp*vec2(.16,.9));
          cloud.a *= smoothstep(0.,.032,y)*(1.-smoothstep(.62,.85,y));
          #if NIGHT
            vec2 star = vec2(atan(v.x,-v.z),asin(v.y))*182.;
            vec4 rnd = texture2D(uNoise,(floor(star)+.5)/256.);
            float point = length(fract(star)-.5);
            col += smoothstep(.953,.996,rnd.r)*(1.-smoothstep(.02,.29,point))*
                   (.65+.35*sin(t*1.4+rnd.g*31.))*smoothstep(.035,.31,y);
          #endif
          float aa = max(.0005,length(vec2(dFdx(r),dFdy(r))));
          float glow = exp(-max(0.,r-.085)*7.);
          col = mix(col,halo,glow*.70);
          col += halo*(.14*exp(-r*4.)+.16*exp(-abs(r-.088)*60.));
          float disk = 1.-smoothstep(.089-aa,.089+aa,r);
          #if NIGHT
            float eclipse = length(p+vec2(.036,-.034));
            disk *= smoothstep(.077-aa,.077+aa,eclipse);
          #endif
          col = mix(col,mix(halo,vec3(1.),.95),disk);
          float rings = ring(r,.127,aa*1.5)*.75 + ring(r,.137,aa)*.55 + ring(r,.204,aa)*.34;
          vec2 axis = vec2(.91712,-.39861);
          vec2 op = vec2(dot(axis,p),dot(vec2(-axis.y,axis.x),p));
          float radius = length(op*vec2(1.,4.75));
          float orbit = ring(radius,.267,max(.001,fwidth(radius)))*.69;
          vec2 moon = op - vec2(.267,.05621)*vec2(cos(t*.017+2.66),sin(t*.017+2.66));
          float sat = 1.-smoothstep(.008,.0095,length(moon));
          col = mix(col,vec3(1.,.985,.92),clamp(rings+(orbit+sat)*step(r,.3),0.,1.));
          vec3 mass = mix(shade,white,cloud.r);
          mass = mix(mass,halo,glow*.53);
          col = mix(col,mass,cloud.a);
          #if ECLIPSE
            // Totality. The occulting body follows the exact spherical disk of
            // the solar shader, even when viewed at the edge of a wide lens.
            float phase = smoothstep(0.,1.,uEclipse);
            vec3 night = col*vec3(.117,.148,.34) + vec3(.009,.015,.061);
            night += vec3(.49,.17,.08)*exp(-y*14.);
            night += vec3(.21,.11,.19)*cloud.a*cloud.r;
            vec2 stars = vec2(atan(v.x,-v.z),asin(v.y))*151.;
            vec4 rng = texture2D(uNoise,(floor(stars)+.5)/256.);
            float point = length(fract(stars)-.5);
            night += smoothstep(.936,.987,rng.r)*(1.-smoothstep(.024,.32,point))*
                     (.77+.23*sin(1.67*t+rng.b*42.))*smoothstep(.025,.215,y)*(1.-.86*cloud.a);
            col = mix(col,night,phase);
            if (r<.45 && uEclipse>0.) {
              float angle = atan(p.y,p.x+.0000001);
              float rim = max(0.,r-.089);
              float stream = .5+.17*sin(9.*angle+t*.71)+.17*sin(21.*angle-t*.43)+
                             .10*sin(54.*angle+t)+.06*sin(129.*angle-t*1.9);
              float flame = exp(-rim*(52.-40.*stream));
              float pulse = .94+.06*sin(3.*t);
              vec3 corona = vec3(1.,.49,.091)*flame*(.32+.73*stream)*pulse;
              corona += vec3(1.,.76,.28)*1.71*exp(-rim*183.);
              corona += vec3(1.,.92,.69)*1.74*exp(-rim*451.);
              col += corona*phase*(1.-smoothstep(.26,.45,r));
              vec3 body = normalize(s+right*.184*(1.-phase));
              float shadow = 1.-smoothstep(.089-aa,.089+aa,length(v-body));
              vec3 surface = mix(vec3(1.,1.,.974),vec3(.003,.002,.006),shadow);
              col = mix(col,surface,disk*smoothstep(0.,.07,uEclipse));
            }
          #endif
          return col;
        }
        void main() {
          vec3 v = normalize(vDir);
          vec3 col = v.y<0. ? ocean(v) : atmosphere(v);
          #if ECLIPSE
            if(v.y<0.) col *= mix(vec3(1.),vec3(.32,.33,.62),smoothstep(0.,1.,uEclipse));
          #endif
          float dither = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          gl_FragColor = vec4(col+(dither-.5)/255.,1.);
        }`
    });
    mat.addEventListener('dispose',()=>{
      uniforms.uCloud.value.dispose();
      uniforms.uNoise.value.dispose();
    });
    // The cube is projected at infinity. Drawing last skips expensive fragments
    // behind the architecture and keeps its size independent of the far plane.
    const dome = new THREE.Mesh(new THREE.BoxGeometry(2,2,2),mat);
    dome.frustumCulled = false;
    dome.renderOrder = 1000;
    dome.name = 'Sun, painted clouds and sea';
    scene.add(dome);
    return uniforms;
  }

  // Landscape silhouettes are built in local coordinates on each island. Tint
  // and atmospheric perspective are baked directly into the vertex colours.
  function islands(scene,palette,index) {
    const rand = randomGenerator(208 + index);
    const pos = [], rgb = [];
    const [sky, haze, shade, light, rock, tree] = [1,2,3,4,7,8]
      .map(i=>new THREE.Color('#'+palette[i]).convertLinearToSRGB());
    const mist = haze.clone().lerp(sky,.31);
    const copper = new THREE.Color(1,.63,.26);
    const mix = (a,b,t) => a.clone().lerp(b,t);
    let angle, distance, height, size, fog, cosine, sine;
    function tri(p,q,r,c) {
      const tint = mix(c,mist,fog).convertSRGBToLinear();
      for (const [x,y,z] of [p,q,r]) {
        const d = distance - z*size;
        pos.push(sine*d + x*size*cosine, height + y*size, -cosine*d + x*size*sine);
        rgb.push(tint.r,tint.g,tint.b);
      }
    }
    function quad(a,b,c,d,col) {
      tri(a,b,c,col);
      tri(a,c,d,col);
    }
    function block(x,y,z,w,h,d,bright,shadow) {
      const a = [x-w*.5,y,z+d*.5], b = [x+w*.5,y,z+d*.5];
      const c = [x+w*.5,y,z-d*.5], e = [x-w*.5,y,z-d*.5];
      const [A,B,C,E] = [a,b,c,e].map(([u,v,t])=>[u,v+h,t]);
      quad(a,b,B,A,bright);
      quad(b,c,C,B,shadow);
      quad(e,a,A,E,shadow);
      quad(A,B,C,E,bright);
      quad(a,b,c,e,shadow);
    }
    function profile(x,y,z,layers,n,lit,dark,jitter=0) {
      let last, previousRadius;
      const start = rand()*.7;
      for (const [h,rad] of layers) {
        let ring = [];
        for (let i=0; i<n; i++) {
          const a = i*TAU/n + start, r = rad*(1-jitter*rand());
          ring.push([x + r*cos(a), y + h, z + r*sin(a)]);
        }
        if(last) for (let i=0; i<n; i++) {
          const k = (i+1)%n;
          const sun = cos((i+.5)*TAU/n + start-angle-.41);
          const col = mix(dark,lit,Math.max(0,sun)*(.76+.24*rand()));
          if(previousRadius>0) tri(last[i],last[k],ring[k],col);
          if(rad>0) tri(last[i],ring[k],ring[i],col);
        }
        last = ring;
        previousRadius = rad;
      }
    }
    function cypress(x,z,h) {
      const r = h * (.072 + .038*rand());
      const bluegreen = mix(tree,sky,.22*rand());
      const leaf = mix(bluegreen,light,.22);
      block(x,-.06,z,r*.52,h*.32,r*.52,tree,tree);
      profile(x,0,z,[[h*.18,r*.46],[h*.28,r*.95],[h*.45,r],[h*.77,r*.71],[h,0]],6,leaf,bluegreen,.24);
    }
    function aqueduct(x,z,n,r,h,stone,shadow) {
      const w=r*.54, stride=w+2*r;
      const left=x-stride*n*.5, top=h+r+w*.8;
      for(let i=0;i<=n;i++){
        const u=left+i*stride;
        block(u,0,z,w,h+.02,w*1.5,stone,shadow);
        for (const y of [0,h-.13]) block(u,y,z,w*1.25,.18,w*1.7,stone,shadow);
        if(i===n) break;
        const mid = u+stride*.5;
        const point = (a,d)=>[mid+r*cos(a),h+r*sin(a),d];
        const edge = z+w*.75, back = z-w*.75;
        // A row of curved intrados faces leaves real openings through the stone.
        for(let j=0;j<14;j++){
          const a = PI*j/14, b = PI*(j+1)/14;
          const p = point(a,edge), q = point(b,edge);
          quad(p,q,point(b,back),point(a,back),shadow);
          quad(p,q,[q[0],top,edge],[p[0],top,edge],stone);
        }
      }
      for(let i=0;i<=n;i++) block(left+i*stride,h,z,w,top-h,w*1.5,stone,shadow);
      block(x,top-.015,z,stride*n+w*1.3,.22,w*1.91,stone,shadow);
      block(x,top+.21,z,stride*n+w*1.48,.08,w*2,copper,shadow);
    }
    function ruin(kind) {
      const stone=mix(light,shade,.14+rand()*.16), shadow=mix(rock,shade,.06);
      if(kind===1){
        aqueduct(-.85,-.72,3,1.03,2.71,stone,shadow);
        cypress(3.48,-.87,6.3);
        cypress(4.35,.13,4.47);
        cypress(2.86,1.39,3.7);
        cypress(-4.36,.94,3.9);
        cypress(-3.91,2.31,2.3);
      } else if(kind===2) {
        aqueduct(1.54,0,1,1.75,4.86,stone,shadow);
        for(const [x,z,h] of [[-2.83,1.01,5.6],[-4.1,-.26,7.03],[-3.91,1.47,4.01],[4.38,1.6,3.21]])
          cypress(x,z,h);
        block(-1.1,-.1,2.62,.54,2.68,.61,stone,shadow);
        block(-1.1,2.47,2.62,.8,.27,.9,stone,shadow);
      } else if(kind===3) {
        for (let i=0;i<6;i++) {
          const x=i*1.14-3.38,h=i<3 ? 3.5 : .5+rand()*2.4;
          block(x,0,-1.4,.48,h,.49,stone,shadow);
          block(x,h-.15,-1.4,.72,.21,.69,stone,shadow);
        }
        block(-2.24,3.5,-1.4,3.22,.54,.68,stone,shadow);
        cypress(3.42,.9,6.3);
        cypress(2.59,.5,3.7);
        cypress(-1.1,1,2.47);
      } else {
        cypress(-1.6,.54,6.01);
        cypress(.17,.38,8.36);
        cypress(1.47,1.24,4.82);
      }
      // Low leaves break up the straight terraces and anchor the tall trees.
      for(let i=0;i<17;i++){
        const a = TAU * rand(), r = 4.2 + .88 * rand(), b=.24 + .67*rand();
        profile(r*cos(a),0,r*sin(a),[[-.21,b],[b*.41,b*.92],[b,b*.21]],5,
          mix(tree,light,.33),mix(tree,sky,.07),.2);
      }
    }
    function garden(a,d,y,s,kind) {
      angle=a; distance=d; height=y; size=s;
      cosine=cos(angle); sine=sin(angle);
      fog=Math.min(.81,.021+d*.00476);
      const dark=mix(rock,tree,.64), bright=mix(rock,light,.61);
      profile(0,0,0,[[-8,0],[-6,2.44],[-3,4.94],[-1,6.45],[-.22,6.09]],13,
        bright,dark,.2);
      for (let i=0;i<13;i++) {
        const b=TAU*i/13, r=3.36 + rand()*1.27, h=(2.1+2.9*rand())*(5.49-r);
        profile(r*cos(b),-.28,r*sin(b),[[-h,0],[-h*.86,.93],[-.66,2.21],[0,1.64]],5,
          mix(bright,rock,rand()*.7),mix(dark,rock,rand()*.45),.31);
      }
      profile(0,0,0,[[-.57,5.94],[-.33,6.12],[-.17,6.14],[0,5.96],[0,0]],18,
        mix(light,sky,.21),mix(rock,shade,.37));
      ruin(kind);
      // Vines drape down the stone rim in irregular clumps.
      for(let i=0;i<4;i++){
        const b=.2+rand()*2.77;
        for(let j=0;j<9;j++){
          const t=b+.036*j, length=.43+rand()*1.93;
          const x=cos(t), z=sin(t);
          tri([x*6.18-.26*z,.066,z*6.18+.26*x],[x*6.18+.22*z,.019,z*6.18-.22*x],
              [x*6.09,-length,z*6.09],mix(tree,light,.27*rand()));
        }
      }
    }
    // Keep the centre empty to protect the playable silhouettes.
    for (const a of [
      [.644,56,.35,1.00,1], [.405,107,-4.8,.84,3], [.835,136,6.3,.55,0],
      [-.566,61,-.6,1.22,2], [-.35,114,3.1,.52,0], [-.97,136,-8,1.35,1],
      [1.05,91,-10.1,1.14,2],[1.51,44,-2,.85,3],[1.76,97,8.9,.44,0],
      [2.25,95,1.5,1.71,1],[2.66,55,-8,.75,0],[3.12,66,-1,1.10,3],
      [-2.78,136,5.4,1.03,1],[-2.33,96,-2.6,1.63,2],[-1.7,46,.14,.8,1],
      [-1.94,112,-6.45,.77,0],[-1.16,54,-8,.57,0]
    ]) garden(...a);
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false});
    const mesh=new THREE.Mesh(geom,mat);
    mesh.name='The gardens adrift';
    scene.add(mesh);
    return mat;
  }

  function swifts(scene,index) {
    const flock = [
      [.0,.0,1.0],[-.045,.026,.89],[-.083,.031,.79],[-.099,.01,.68],
      [-.161,.045,.72],[-.188,.027,.78],[-.13,.06,.61]
    ];
    const geom=new THREE.BufferGeometry();
    const pos=new THREE.BufferAttribute(new Float32Array(flock.length*36),3);
    geom.setAttribute('position',pos.setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.MeshBasicMaterial({
      color:index===2?0xf8c8c2:0x476279,side:THREE.DoubleSide, fog:false
    });
    const birds = new THREE.Mesh(geom,material);
    birds.name='Drifting on the wind';
    birds.frustumCulled=false;
    scene.add(birds);
    return time => {
      let off=0;
      for(const [da,dy,s] of flock){
        const a=.237+time*.034+da;
        const d=39+dy*88, y=6.2+dy*39+.58*cos(time*.51+da*22);
        const angle=time*3.9+da*50;
        const wing=.17+.28*sin(angle)*Math.pow(.5+.5*sin(angle*.18),2);
        const point=(u,v)=>{
          pos.setXYZ(off++,sin(a)*d+u*s*cos(a),y+v*s,-cos(a)*d+u*s*sin(a));
        };
        for(const sign of [-1,1]){
          point(0,-.081);point(.21*sign,.054+wing*.42);point(0,.055);
          point(0,-.081);point(.21*sign,.054+wing*.42);point(.52*sign,wing*.91);
        }
      }
      pos.needsUpdate=true;
    };
  }

  window.buildHorizon = function(scene,index) {
    const palette = palettes[index] || palettes[0];
    const uniforms = sky(scene,palette,index);
    const terrain = islands(scene,palette,index);
    const fly=swifts(scene,index);
    return (dt,elapsed,camera,eclipse=0) => {
      uniforms.uTime.value = elapsed;
      if(index===3){
        const q=THREE.MathUtils.clamp(eclipse,0,1);
        uniforms.uEclipse.value=q;
        terrain.color.setRGB(1-.88*q,1-.83*q,1-.57*q);
      }
      fly(elapsed);
    };
  };
})();
