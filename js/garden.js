/* PARALLAX • The court, aqueduct and hanging garden. */
(() => {
  'use strict';
  const {PI,cos,sin}=Math;
  function travertine() {
    const c=document.createElement('canvas');
    c.width=c.height=512;
    const ctx=c.getContext('2d'), data=ctx.createImageData(512,512);
    for(let j=0;j<512;j++) for(let i=0;i<512;i++){
      const p=(j*512+i)*4;
      const v=244+3*sin(i*.03+sin(j*.07))+2*sin(j*.1+i*.07)+Math.random()*9;
      data.data[p]=data.data[p+1]=data.data[p+2]=v;
      data.data[p+3]=255;
    }
    ctx.putImageData(data,0,0);
    for(let i=0;i<1000;i++){
      ctx.fillStyle='rgba(113,71,14,.12)';
      ctx.fillRect(Math.random()*512,Math.random()*512,1+Math.random()*4,1+Math.random());
    }
    const t=new THREE.CanvasTexture(c);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    return t;
  }
  window.buildGarden=function(scene,index){
    let seed=1841+index*11;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const pick=list=>list[Math.floor(random()*list.length)];
    const chalk=0xfff0d1, ivory=0xebe0c7, cream=0xf2d7af;
    const teal=[0x137779,0x973f4f,0x235889][index];
    const patina=[0x0b505e,0x5f3249,0x203060][index];
    const gold=0xf6b54b;
    const stone=new THREE.MeshLambertMaterial({vertexColors:true,map:travertine()});
    const glaze=new THREE.MeshPhongMaterial({vertexColors:true,shininess:52,specular:0x947b41});
    const leaf=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    const pool=new THREE.MeshPhongMaterial({vertexColors:true,shininess:69,specular:0x80ffff});
    const waterClock={value:0};
    pool.onBeforeCompile=shader=>{
      shader.uniforms.waterClock=waterClock;
      shader.vertexShader='varying vec3 poolPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\npoolPosition = position;');
      shader.fragmentShader='varying vec3 poolPosition; uniform float waterClock;\n'+
        shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=poolPosition.xz*3.4;
        float t=waterClock*.57;
        float wave=sin(p.x+2.3*p.y+1.5*sin(p.x+t))+sin(p.y-p.x*1.81+t);
        float glint=smoothstep(.81,1.,sin(3.*wave+t));
        vec3 ray=normalize(cameraPosition-poolPosition);
        diffuseColor.rgb+=vec3(.7,.87,1.)*(.017*wave+.06*glint+.29*pow(1.-abs(ray.y),4.));
        `);
    };
    const groups=new Map();
    function place(geo,mat,color,x,y,z,ax=0,ay=0,az=0){
      let g=groups.get(mat);
      if(!g) {g={pos:[],nor:[],uv:[],col:[]};groups.set(mat,g);}
      const c=new THREE.Color(color);
      geo.rotateX(ax);geo.rotateZ(az);geo.rotateY(ay);geo.translate(x,y,z);
      const {position:p,normal:n,uv:u}=geo.attributes;
      for(let i=0;i<(geo.index?geo.index.count:p.count);i++){
        const k=geo.index?geo.index.array[i]:i;
        g.pos.push(p.getX(k),p.getY(k),p.getZ(k));
        g.nor.push(n.getX(k),n.getY(k),n.getZ(k));
        g.uv.push(u.getX(k),u.getY(k));g.col.push(c.r,c.g,c.b);
      }
      geo.dispose();
    }
    function box(x,y,z,w,h,d,c,mat=stone,a=0){
      place(new THREE.BoxGeometry(w,h,d),mat,c,x,y+h/2,z,0,a);
    }
    function drum(x,y,z,r,b,h,c,mat=stone,n=16){
      place(new THREE.CylinderGeometry(r,b,h,n),mat,c,x,y+h/2,z);
    }
    // Stamp leaves and petals from two reusable templates. Thousands of small
    // flowers share a single mesh with the trees and use only eight faces each.
    const bud=new THREE.OctahedronGeometry(1);
    const bouquet=new THREE.IcosahedronGeometry(1);
    const canopy={pos:[],nor:[],uv:[],col:[]};
    groups.set(leaf,canopy);
    const tint=new THREE.Color();
    function blob(x,y,z,w,h,d,c){
      const {position:p,normal:n,uv:u}=(w>.19?bouquet:bud).attributes;
      const a=random()*6, co=cos(a), si=sin(a);
      tint.setHex(c);
      for(let i=0;i<p.count;i++){
        const X=p.getX(i)*w,Z=p.getZ(i)*d;
        canopy.pos.push(x+co*X+si*Z,y+h*p.getY(i),z+co*Z-si*X);
        const nx=n.getX(i)/w,ny=n.getY(i)/h,nz=n.getZ(i)/d;
        const m=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
        canopy.nor.push(m*(co*nx+si*nz),ny*m,m*(co*nz-si*nx));
        canopy.uv.push(u.getX(i),u.getY(i));
        canopy.col.push(tint.r,tint.g,tint.b);
      }
    }
    function blossom(x,y,z,r,c) {
      const a=random()*2*PI;
      tint.setHex(c);
      const petal=i=>{
        const t=a+i*.2*PI, size=(i%2 ? .69 : 1.24)*r;
        canopy.pos.push(x+cos(t)*size,y+size*(.76+.11*cos(t+a)),z+sin(t)*size);
        canopy.nor.push(-.52*cos(t),.854,-.52*sin(t));
        canopy.uv.push(.5+.5*cos(t),.5+.5*sin(t));
        canopy.col.push(tint.r,tint.g,tint.b);
      };
      for(let i=0;i<10;i++){
        canopy.pos.push(x,y,z);
        canopy.nor.push(0,1,0);
        canopy.uv.push(.5,.5);
        canopy.col.push(1,.54,.08);
        petal(i+1);petal(i);
      }
    }
    function tileFloor(y,a,b){
      const colors=[0xf1dfc3,0xf8e6ca,0xecdcc8,0xf9ebd7,0xf6e4c9];
      const rows=Math.round((b-a)/1.36), dz=(b-a)/rows;
      box(0,y-.55,(a+b)/2,10.8,.53,b-a-.016,0xbdaa93);
      for(let i=0;i<8;i++)for(let j=0;j<rows;j++)
        box((i-3.5)*1.35,y-.025,a+dz*(j+.5),1.34,.025,dz-.01,pick(colors));
      for(const side of [-1,1]){
        for(const [offset,width,c] of [[4.38,.017,gold],[4.49,.051,gold],[4.69,.23,teal],[4.87,.031,gold],[5.22,.028,gold]])
          box(side*offset,y+.001,(a+b)/2,width,.003,b-a,c,glaze);
        for(let j=0;j<rows;j++){
          const z=a+dz*(j+.5);
          box(side*4.69,y+.005,z,.122,.004,.122,gold,glaze,PI/4);
          box(side*4.69,y+.009,z,.075,.004,.075,patina,glaze,PI/4);
        }
        const len=b-a;
        box(side*5.58,y-.59,(a+b)/2,.37,1.02,len,ivory);
        box(side*5.58,y+.347,(a+b)/2,.38,.058,len,teal);
        box(side*5.58,y+.43,(a+b)/2,.415,.075,len,chalk);
        box(side*5.58,y+.504,(a+b)/2,.415,.012,len,gold,glaze);
      }
      for(const z of [a+.13,b-.13]){
        box(0,y+.001,z,10.76,.004,.036,gold,glaze);
      }
    }
    if(index===0){
      tileFloor(0,-4.4,10);
      tileFloor(2.30,-10,-4.4);
      box(0,-.58,-7.215,10.8,2.86,5.57,0xe0c49e);
      for(const s of [-1,1])box(5.57*s,-.39,-7.206,.35,2.15,5.58,cream);
      for(let i=0;i<9;i++){
        const x=(i-4)*1.2;
        box(x,0,-4.436,1.189,2.265,.072,ivory);
        if(Math.abs(x)<1.5)continue;
        for (const dx of [-.52,.52])box(x+dx,.24,-4.399,.019,1.8,.005,gold,glaze);
        for(const y of [.24,2.04])box(x,y,-4.399,1.04,.017,.005,gold,glaze);
        for(const [r,c,d] of [[.39,teal,.001],[.292,gold,.003],[.245,ivory,.005]]){
          place(new THREE.BoxGeometry(r,r,.005),glaze,c,x,1.14,-4.398+d,0,0,PI/4);
        }
        for(const h of [.67,1.61])box(x,h-.102,-4.391,.025,.204,.005,gold,glaze);
      }
      for(const [y,h,c] of [[0,.13,teal],[.13,.032,gold],[2.102,.024,gold],[2.144,.11,teal],[2.254,.032,gold]]){
        box(0,y,-4.4,10.8,h,.021,c,glaze);
      }
    } else if(index===1)tileFloor(0,-10,10);
    else {
      tileFloor(0,-10,-6.2);tileFloor(0,0,10);
      for(const z of [-6.2,0]){
        const s=z===0?1:-1;
        box(0,-.18,z+s*.03,10.8,.138,.07,teal);
        box(0,-.20,z+s*.03,10.8,.033,.08,gold,glaze);
        box(0,-.75,z+s*.69,10.55,.24,1.21,patina);
        box(0,-.78,z+s*.69,10.33,.036,1.19,gold,glaze);
        for(let i=-3;i<=3;i++) {
          const x=i*1.5, d=z+s*.86, h=1.7+.61*(3-Math.abs(i));
          drum(x,-.95,d,.66,.56,.23,teal,stone,8);
          drum(x,-h-.95,d,.558,.047,h,patina,stone,8);
          drum(x,-1.06,d,.564,.552,.085,gold,glaze,8);
          drum(x,-h-.85,d,.095,.06,.15,gold,glaze,8);
        }
      }
    }
    const backY=index===0?2.3:0;
    for(const z of [-10.21,10.21]){
      const y=z<0?backY:0;
      box(0,y-.56,z,11.47,1,.42,ivory);
      box(0,y+.4,z,11.47,.065,.43,teal);
      box(0,y+.465,z,11.47,.073,.45,chalk);
    }

    function column(x,z,y,top){
      box(x,y,z,1.04,.68,1.04,cream);
      box(x,y+.68,z,1.08,.095,1.08,chalk);
      drum(x,y+.775,z,.458,.503,.125,teal);
      drum(x,y+.90,z,.45,.47,.051,gold,glaze);
      drum(x,y+.95,z,.37,.438,.153,ivory);
      drum(x,y+1.1,z,.302,.376,top-y-1.47,chalk,stone,24);
      for(const [offset,r,h,c] of [[-.39,.347,.072,gold],[-.318,.337,.146,teal],[-.172,.408,.038,gold],[-.134,.424,.14,ivory]])
        drum(x,top+offset,z,r,r,h,c,c===gold?glaze:stone);
      box(x,top,z,1.01,.19,1.01,chalk);
      box(x,top+.19,z,.935,.061,.935,gold,glaze);
    }
    function arch(x,z,y,len){
      const inner=len/2-.38;
      const curve=(r,t,c,mat,offset)=>{
        place(new THREE.TorusGeometry(r,t,6,28,PI),mat,c,x+offset,y,z,0,PI/2);
      };
      curve(inner+.165,.286,ivory,stone,0);
      curve(inner+.06,.052,gold,glaze,-Math.sign(x)*.244);
      curve(inner+.26,.067,teal,stone,-Math.sign(x)*.241);
      box(x,y+inner-.18,z,.74,.67,.398,cream);
      box(x,y+inner+.49,z,.79,.069,.457,gold,glaze);
    }
    for(const side of [-1,1]){
      const x=6.083*side, top=[4.44,5.19,3.48][index];
      for(let i=0;i<=4;i++){
        const z=-9.44+i*4.72;
        column(x,z,z< -6?backY:0,top);
        if(i<4)arch(x,z+2.36,top+.24,4.72);
      }
    }
    // Pots of cypress, small citrus trees and cascades of flowering myrtle.
    const foliage=[
      [0x14584a,0x2a7c55,0x488447,0x729b4e,0x396838],
      [0x0d5459,0x186f64,0x579065,0x409470,0x71a95f],
      [0x0d385c,0x11667a,0x1f7790,0x54a6a6,0x31728a]
    ][index];
    const blooms=[
      [0xf53c45,0xff7962,0xff4a6e,0xffb589,0xe0213b],
      [0xffdab1,0xff7d81,0xffc148,0xffcb45,0xfa5250],
      [0xb6faff,0xffffff,0xff95dc,0xce88ff,0xa893ff]
    ][index];
    const bush=(x,y,z,w)=>{
      for(let i=0;i<7;i++){
        const a=2*PI*i/7,r=w*(.36+.28*random());
        const u=x+cos(a)*r,v=z+sin(a)*r;
        blob(u,y,v,w*.58,w*.46,w*.52,pick(foliage));
        for(let j=0;j<4;j++){
          const k=w*(.16+.143*random());
          blossom(u+w*(random()-.5)*.41,y+w*(.24+.06*random()),v+w*(random()-.5)*.39,k,pick(blooms));
        }
      }
    };
    function urn(x,y,z){
      drum(x,y,z,.47,.55,.22,ivory);
      drum(x,y+.22,z,.39,.48,.10,gold,glaze);
      drum(x,y+.32,z,.58,.36,.68,teal);
      drum(x,y+1,z,.59,.59,.053,gold,glaze);
      drum(x,y+1.053,z,.59,.54,.087,cream);
      drum(x,y+1.13,z,.55,.58,.036,patina);
    }
    function cypress(x,y,z,h,r){
      const pine=[0x0d493f,0x126248,0x387e4d,0x628f44];
      if(index===2)pine.splice(0,4,0x0c2845,0x0c3848,0x176778,0x26878f);
      drum(x,y,z,.095,.125,h*.29,0x66473d,stone,7);
      const profiles=[[.13,.29],[.27,.86],[.48,.91],[.67,.72],[.84,.38],[1,.013]];
      let prev;
      const pos=[],uv=[];
      for(const [q,s] of profiles){
        const cur=[];
        for(let j=0;j<11;j++){
          const a=2*PI*j/11,rr=s*r*(.85+.25*random());
          cur.push([cos(a)*rr,h*q*(.98+.035*random()),sin(a)*rr]);
        }
        if(prev)for(let j=0;j<11;j++){
          const k=(j+1)%11;
          pos.push(...prev[j],...cur[j],...prev[k],...cur[k],...prev[k],...cur[j]);
          uv.push(0,0,0,1,1,0,1,1,1,0,0,1);
        }
        prev=cur;
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      geometry.computeVertexNormals();
      const start=canopy.col.length;
      place(geometry,leaf,pine[1],x,y,z);
      const tip=new THREE.Color(pine[3]);
      for(let k=start;k<canopy.col.length;k+=3){
        const q=(canopy.pos[k+1]-y)/h;
        const f=.69*q*q*q;
        canopy.col[k]=canopy.col[k]*(1-f)+tip.r*f;
        canopy.col[k+1]=canopy.col[k+1]*(1-f)+tip.g*f;
        canopy.col[k+2]=canopy.col[k+2]*(1-f)+tip.b*f;
      }
      for(let j=0;j<27;j++){
        const a=j*PI*.76,q=.22+.61*random();
        const radius=r*(1-Math.max(0,q-.45)*1.34);
        const c=Math.sin(a)>.23?pine[q>.54?2:1]:pick(pine);
        blob(x+cos(a)*radius*.72,y+h*q,z+sin(a)*radius*.72,radius*.37,h*(.058+.056*random()),radius*.41,c);
      }
    }
    function citrus(x,y,z,h){
      drum(x,y,z,.094,.17,h*.71,0x70523c,stone,8);
      for(let j=0;j<17;j++){
        const a=j*2.4,q=.56+.37*random();
        const radius=(.94-Math.pow(q-.76,2)*9)*random();
        const u=x+cos(a)*radius,v=z+sin(a)*radius;
        blob(u,y+q*h,v,.58,.74,.65,pick(foliage));
        for(let k=0;k<3;k++){
          const b=a+.63*(k-1);
          blob(u+.47*cos(b),y+q*h-.27*random(),v+.52*sin(b),.103,.112,.097,0xff9227);
        }
      }
    }
    function garland(x,y,z,s){
      const len=.78+random()*1.06;
      for(let i=0;i<4;i++){
        const t=z+(i-1.5)*.182, l=len*(.52+random()*.48);
        const steps=Math.ceil(l/.13);
        drum(x,y-l,t,.019,.012,l+.01,foliage[0],leaf,5);
        for(let j=0;j<=steps;j++){
          const d=j/steps,a=d*9+i;
          const u=x-.065*s*cos(a),v=t+.073*sin(a);
          const b=.171-d*.104;
          blob(u,y-d*l,v,b,b*1.27,b,pick(foliage));
          if(random()>.48) blob(u-s*b*.74,y-d*l+b*.31,v,b*.58,b*.53,b*.77,pick(blooms));
        }
      }
    }
    function pond(s,a,b,y){
      const width=y>0?2.24:4.64;
      const x=s*(5.65+width*.5), mid=(a+b)/2, length=b-a;
      box(x,y-.52,mid,width,.29,length,patina);
      box(x,y-.23,mid,width-.02,.17,length,index===2?0x1698bb:0x28bec6,pool);
      box(s*(5.58+width),y-.31,mid,.18,.41,length,chalk);
      for(const end of [a+.065,b-.065])box(x,y-.27,end,width-.08,.32,.13,chalk);
      if(y>0) {
        box(x,-.1,mid,width-.08,1.88,length-.05,cream);
        box(x,y-.44,mid,width,.085,length,gold,glaze);
      }
      // Lily pads are offset above the surface to avoid shimmering at a distance.
      for(let i=0;i<length*1.1;i++){
        const u=x+(random()-.5)*(width-1.07),v=a+.36+random()*(length-.72),r=.14+.18*random();
        drum(u,y-.054,v,r,r,.012,pick(foliage),leaf,9);
        if(random()>.7){
          for(let j=0;j<5;j++){
            const a=2*PI*j/5;
            blob(u+.078*cos(a),y+.021,v+.078*sin(a),.058,.071,.054,0xffc4b5);
          }
          blob(u,y+.087,v,.06,.061,.064,gold);
        }
      }
    }
    for(const s of [-1,1]){
      if(index===0){pond(s,-10,-4.4,2.3);pond(s,-4.4,10,0);}
      if(index===1)pond(s,-10,10,0);
      if(index===2){pond(s,-10,-6.2,0);pond(s,0,10,0);}
      const top=[4.44,5.19,3.48][index];
      for(const z of [-9.44,-4.72,0,4.72,9.44]){
        if(index===2 && z===-4.72){
          drum(6.083*s,-2.4,z,.61,.01,2.4,patina);
          drum(6.083*s,-.28,z,.59,.55,.14,gold,glaze);
        }
        if(z!==0 || index!==0)garland(5.67*s,top+.21,z,s);
      }
      for(const z of [-7.84,-2.85,1.92,6.81]){
        if(index===2 && z<0 && z> -6.2) continue;
        const y=z< -6.2?backY:0;
        const x=s*(index===1?7.07:6.46);
        urn(x,y-.1,z);
        if(index===1)citrus(x,y+.99,z,4.1+.59*random());
        else cypress(x,y+.97,z,3.27+random()*1.84,.51+.17*random());
        bush(x,y+1.17,z,.6);
        for(let i=0;i<4;i++){
          const v=z-.57+i*.63;
          bush(6.06*s,y+.62,v,.43+.1*random());
        }
        box(s*6.035,y-.18,z+.41,.73,.82,2.77,cream);
        box(s*6.035,y+.49,z+.41,.754,.072,2.78,teal);
      }
      // Framing garden behind the gate, beyond the walkable floor.
      const y=backY;
      box(s*3.94,y-.42,-11.3,4.22,.63,2.47,ivory);
      for(const [x,h,z] of [[2.73,2.82,-11.08],[3.78,4.23,-11.3],[4.89,2.79,-11.24]]){
        if(index===1&&x===3.78)citrus(s*x,y,-11.66,h);
        else cypress(s*x,y,z,h*(.82+random()*.3),.32+random()*.18);
      }
      for(let i=0;i<6;i++)bush(s*(2.39+i*.58),y+.48,-10.78,.58);
    }
    for(const [mat,g] of groups){
      const geo=new THREE.BufferGeometry();
      for(const [name,key,n] of [['position','pos',3],['normal','nor',3],['uv','uv',2],['color','col',3]])
        geo.setAttribute(name,new THREE.Float32BufferAttribute(g[key],n));
      const mesh=new THREE.Mesh(geo,mat);
      mesh.castShadow=mat!==pool;
      mesh.receiveShadow=true;
      mesh.name='Terraces';
      scene.add(mesh);
    }
    bud.dispose();
    bouquet.dispose();
    return (dt,elapsed)=>{waterClock.value=elapsed;};
  };
})();
