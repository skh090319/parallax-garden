/* PARALLAX • The instrument of the sun. Everything is made in local unit space. */
(() => {
  'use strict';
  const T = THREE;
  const palettes = [
    ['#ff7141', '#ed3818', '#b6200b', '#711811', '#ff9a3e'],
    ['#31d8c2', '#029a9e', '#076570', '#063c56', '#60fff0'],
    ['#ffcf54', '#fa8620', '#cd4711', '#81240f', '#ffdb68']
  ];
  const tau = Math.PI * 2;

  // One continuous engraving on each face. The minute scale is resolvable
  // up close, while the four long compass points read from across the room.
  function enamel(p) {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.translate(512, 512);
    function circle(r, color, width = 0) {
      g.beginPath();
      g.arc(0, 0, r, 0, tau);
      if (width) {
        g.lineWidth = width;
        g.strokeStyle = color;
        g.stroke();
      } else {
        g.fillStyle = color;
        g.fill();
      }
    }
    function poly(color, ...pts) {
      g.fillStyle = color;
      g.beginPath();
      for (let k = 0; k < pts.length; k += 2) g.lineTo(pts[k], pts[k+1]);
      g.closePath();
      g.fill();
    }
    const gold = g.createLinearGradient(-410, -380, 380, 440);
    for (const [q,color] of [[0,'#ffda7d'], [.32,'#fff4b8'], [.51,'#e5983d'], [.72,'#ffe998'], [1,'#ffbf56']]) gold.addColorStop(q, color);
    const coat = g.createRadialGradient(-120,-215,10, 0,0,672);
    coat.addColorStop(0, p[0]);
    coat.addColorStop(.46, p[1]);
    coat.addColorStop(.9, p[2]);
    coat.addColorStop(1, p[3]);
    g.fillStyle = coat;
    g.fillRect(-512,-512,1024,1024);
    // A hairline of gold set into a shallow, bevelled groove.
    function border(a, clip, width, col) {
      g.lineWidth = width;
      g.strokeStyle = col;
      g.beginPath();
      for (let i=0; i<4; i++) {
        g.lineTo(-a + clip, -a);
        g.lineTo(a - clip, -a);
        g.rotate(tau/4);
      }
      g.closePath();
      g.stroke();
    }
    border(421,84,15,p[3]);
    border(421,84,8,gold);
    border(400,96,3,gold);
    circle(317, p[3], 4);
    circle(314, gold, 4);
    circle(278, p[3], 14);
    circle(278, gold, 9);
    circle(266, gold, 2);
    for (let i=0; i<64; i++) {
      if (i%8) {
        g.fillStyle = '#ffdf92';
        g.fillRect(-1.75, -308, 3.5, i%2 ? 8 : 18);
      }
      g.rotate(tau/64);
    }
    for (let i=0; i<4; i++) {
      // Corner ornaments and the short intercardinal rays.
      g.save();
      g.rotate(tau/8);
      poly(p[3], 0,-450, 28,-401, 0,-352, -28,-401);
      poly('#ffdc7c', 0,-439, 21,-401, 0,-363, -21,-401);
      poly('#fff6d1', 0,-434, 0,-368, -19,-401);
      poly(p[3], 0,-257, 25,-173, 0,-144, -25,-173);
      poly('#ffda75', 0,-250, 21,-174, 0,-152, -21,-174);
      poly('#fff4c4', 0,-250, 0,-152, -21,-174);
      g.restore();
      // Raised two-tone needle.
      poly(p[3],0,-379, 58,-104, -58,-104);
      poly('#ffd779',0,-363, 50,-111, -50,-111);
      poly('#fff7ce',0,-363, 0,-111, -50,-111);
      for(const sign of [-1,1]) {
        g.save();
        g.rotate(sign*tau/16);
        g.translate(0,-208);
        circle(6,'#fff5bc');
        g.restore();
      }
      g.rotate(tau/4);
    }
    circle(145,p[3]);
    circle(140,gold);
    circle(129,p[3]);
    circle(116,gold);
    circle(93,p[3]);
    const halo = g.createRadialGradient(0,0,75,0,0,221);
    halo.addColorStop(0,p[4]);
    halo.addColorStop(1,'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'screen';
    circle(222,halo);
    g.globalCompositeOperation = 'source-over';
    // Small deterministic variations counter banding on the gradients.
    const img = g.getImageData(0,0,1024,1024);
    let s=231;
    for (let i=0; i<img.data.length; i+=4) {
      s = (Math.imul(s,1664525)+1013904223) >>> 0;
      const n = (s>>>29)-3;
      for (let j=0;j<3;j++) img.data[i+j]+=n;
    }
    g.putImageData(img,0,0);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }

  // Batch each family of details into a single mesh; share the same rounded
  // profile on the twelve edges and avoid a visible seam at the octants.
  function rounded(size,radius,offsets) {
    const v=[], n=[], uv=[], ix=[];
    const a=size*.5, b=a-radius;
    const q=[-a,-a+radius*.333,-a+radius*.666,-b,b,a-radius*.666,a-radius*.333,a];
    const d=new T.Vector3(), f=new T.Vector3(), u=new T.Vector3();
    for(const offset of offsets) {
      for (let k=0; k<3; k++) for (const sign of [-1,1]) {
        const base = v.length/3;
        for (let j=0; j<q.length; j++) for (let i=0; i<q.length; i++) {
          d.setComponent(k,sign*a);
          d.setComponent((k+1)%3,q[i]*sign);
          d.setComponent((k+2)%3,q[j]);
          f.copy(d).clampScalar(-b,b);
          u.subVectors(d,f).normalize();
          f.addScaledVector(u,radius);
          n.push(u.x,u.y,u.z);
          uv.push(.5+sign*f.getComponent((k+1)%3)/size, .5+f.getComponent((k+2)%3)/size);
          v.push(f.x+offset[0], f.y+offset[1], f.z+offset[2]);
          if (i&&j) {
            const h=base+j*q.length+i, l=h-q.length;
            ix.push(l-1,l,h, l-1,h,h-1);
          }
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(ix);
    return geo;
  }

  function inlays() {
    const gems=[], colors=[], edging=[];
    for (let k=0; k<3; k++) for (const sign of [-1,1]) {
      const point=(x,y,z)=>{
        const a=[];
        a[k]=sign*z;
        a[(k+1)%3]=x*sign;
        a[(k+2)%3]=y;
        return a;
      };
      for (let i=0;i<16;i++) {
        const a=i*tau/16, b=(i+1)*tau/16;
        gems.push(...point(0,0,.5), ...point(.081*Math.cos(a),.081*Math.sin(a),.485),
          ...point(.081*Math.cos(b),.081*Math.sin(b),.485));
        const tone = i%2 ? .89 : .67;
        colors.push(1,1,1, 1,tone,.4, 1,tone,.57);
      }
      for (const j of [-1,1]) {
        const a=.410*j,b=.424*j,c=.36;
        for(const swap of [true,false]) {
          const pt=(x,y)=>swap ? point(y,x,.4855) : point(x,y,.4855);
          edging.push(...pt(a,-c),...pt(a,c),...pt(b,c),...pt(b,c),...pt(b,-c),...pt(a,-c));
        }
      }
    }
    function geo(pts) {
      const g = new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      return g;
    }
    const core=geo(gems);
    core.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    return [core,geo(edging)];
  }

  window.makeRelic = function(index=0) {
    const group=new T.Group();
    const map=enamel(palettes[index%palettes.length] || palettes[0]);
    const lacquer=new T.MeshPhongMaterial({
      map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.27,
      specular:0x534032,shininess:52
    });
    const brass=new T.MeshPhongMaterial({
      color:0xffbf61,emissive:0xff9b40,emissiveIntensity:.28,
      specular:0xffe3a4,shininess:38
    });
    const heart=new T.MeshBasicMaterial({vertexColors:true});
    const edge=new T.MeshBasicMaterial({color:0xfff9cc,side:T.DoubleSide});
    function part(geo,mat,solid=true) {
      const m=new T.Mesh(geo,mat);
      m.castShadow=m.receiveShadow=solid;
      group.add(m);
      return m;
    }
    const offsets=[];
    const signs=[-.428,.428];
    for(const x of signs) for(const y of signs) for(const z of signs) offsets.push([x,y,z]);
    part(rounded(.97,.055,[[0,0,0]]),lacquer);
    part(rounded(.144,.026,offsets),brass);
    const [cores,edges]=inlays();
    part(cores,heart,false);
    const contour=part(edges,edge,false);
    contour.visible=false;
    let selected=false, carried=false;
    return {
      group,
      hover(flag,held) {
        selected=!!(flag||held);
        carried=!!held;
        contour.visible=selected;
        edge.color.setHex(carried ? 0xbafffa : 0xfffacd);
      },
      update(dt,elapsed) {
        const wave=.5+.5*Math.sin((elapsed||0)*3.1);
        lacquer.emissiveIntensity=selected ? .42+wave*.09 : .27;
        brass.emissiveIntensity=selected ? .72+wave*.19 : .28;
        heart.color.setRGB(1.25,1.04+wave*.2,.85+wave*.4);
      }
    };
  };
})();
