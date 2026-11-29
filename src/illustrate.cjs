/* Original overhead artwork. Map coordinates and dimensions are in metres. */
const fs = require('node:fs');
const path = require('node:path');
const {createCanvas, DOMMatrix} = require('@napi-rs/canvas');
const venueRoof = require('./venue-roofs.cjs');
const sharp = require('sharp');
global.window = {};
require('../portfolio/geography.js');
const output = path.join(__dirname, '../portfolio/art');
fs.mkdirSync(output, {recursive:true});
(async () => {
  'use strict';
  const TILE=96, DENSITY=4, TAU=Math.PI*2;

  function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296}
  function poly(g,pts,dx=0,dz=0){g.beginPath();g.moveTo(pts[0][0]+dx,pts[0][1]+dz);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0]+dx,pts[i][1]+dz);g.closePath()}
  function line(g,x,z,x2,z2,col,w){g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,z);g.lineTo(x2,z2);g.stroke()}
  function ellipse(g,x,z,rx,rz,col){g.beginPath();g.ellipse(x,z,rx,rz,0,0,TAU);g.fillStyle=col;g.fill()}
  function rect(g,x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
  function canvas(w,h){return createCanvas(w,h)}
  function patterns(g){
    const out={};
    const defs={asphalt:['#3f5154','#485959','#263d44'],pavement:['#bbac8e','#d6c7a5','#998f7e'],block:['#c69475','#dfa889','#ae7e67'],tile:['#b66a4d','#d38b65','#995a49'],warehouse:['#6c9491','#9fb2a6','#5c797a'],tar:['#798486','#97a19a','#646f75'],cream:['#ceba94','#e1cfaa','#b49a7f'],park:['#87976b','#aeb381','#71835e'],courtyard:['#b09f86','#d0bfa2','#8f8675']};
    for(const [name,[base,light,dark]] of Object.entries(defs)){
      const c=canvas(96,96),t=c.getContext('2d'),r=rng(388+name.length*354);
      rect(t,0,0,96,96,base);
      if(name==='tile'){
        for(let j=0;j<96;j+=4){rect(t,0,j,96,.9,dark);for(let i=(j%8)*.9;i<96;i+=7){rect(t,i,j+1,1,2,dark);rect(t,i+1,j+1,4,1,light)}}
      } else if(name==='warehouse'){
        for(let i=0;i<96;i+=5){rect(t,i,0,1,96,light);rect(t,i+2,0,1,96,dark)}rect(t,0,47,96,1,dark);
      } else if(name==='pavement'){
        for(let j=0;j<96;j+=8)for(let i=-8+(j%16);i<96;i+=16){rect(t,i,j,15,1,light);rect(t,i,j,1,7,dark)}
      } else if(name==='courtyard'){
        for(let j=0;j<96;j+=16){
          rect(t,0,j,96,1,'#a99a86');
          for(let i=(j%32)/2;i<96;i+=24)rect(t,i,j,1,16,'#a79885');
        }
      } else if(name==='tar'||name==='cream'||name==='block'){
        for(let j=0;j<96;j+=24){rect(t,0,j,96,1,dark);rect(t,(j*3)%96,j,1,24,dark)}
      }
      const im=t.getImageData(0,0,96,96),px=im.data;
      for(let i=0;i<px.length;i+=4){const n=(r()-.5)*(name==='asphalt'?19:14);px[i]+=n;px[i+1]+=n;px[i+2]+=n}
      t.putImageData(im,0,0);const p=g.createPattern(c,'repeat');p.setTransform(new DOMMatrix().scale(1/DENSITY));out[name]=p;
    }
    return out;
  }
  function makeTree(seed){
    const c=canvas(76,76),g=c.getContext('2d'),r=rng(seed);let fr=seed%4;
    const colors=[['#244b47','#306353','#507f62','#789957','#a1ae6d'],['#354c43','#496548','#66854f','#8c995c','#b8b46c'],['#294f49','#366756','#4c8266','#719861','#a2ae73'],['#304b46','#426650','#5f8062','#829865','#acb275']][fr];
    for(let i=0;i<38;i++){
      const a=r()*TAU,d=Math.sqrt(r())*22,x=38+Math.cos(a)*d,y=38+Math.sin(a)*d,rad=7+r()*7;
      ellipse(g,x+1,y+2,rad,rad*.92,colors[0]);ellipse(g,x,y,rad*.94,rad*.85,colors[1]);
      ellipse(g,x-2,y-2,rad*.79,rad*.75,colors[2]);
      for(let j=0;j<9;j++){const v=r()*TAU,k=r()*rad*.66;ellipse(g,x+Math.cos(v)*k-2,y+Math.sin(v)*k-2,1+r()*2.6,1.2+r()*2.1,colors[j%4===0?4:3]);}
    }
    return c;
  }
  function bounds(points){let l=Infinity,t=l,r=-l,b=-l;for(const [x,z] of points){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z)}return [l,t,r,b]}
  function build(map,points,ctx){
    const w={cells:new Map(),cache:new Map(),p:patterns(ctx),trees:Array.from({length:12},(_,i)=>makeTree(i+62))};
    function add(key,item,box,pad){
      for(let i=Math.floor((box[0]-pad)/TILE);i<=Math.floor((box[2]+pad)/TILE);i++){
        for(let j=Math.floor((box[1]-pad)/TILE);j<=Math.floor((box[3]+pad)/TILE);j++){
          const k=i+','+j;if(!w.cells.has(k))w.cells.set(k,{area:[],road:[],building:[],tree:[],chimney:[]});
          w.cells.get(k)[key].push(item)
        }
      }
    }
    const venues=(points||[]).map(p=>({...p,dist:Infinity}));
    for(const a of map.areas||[])if(a.p.length>2)add('area',a,bounds(a.p),0);
    for(let i=0;i<map.roads.length;i++){const r=map.roads[i];if(!r.p||r.p.length<2)continue;add('road',{...r,seed:i+1},bounds(r.p),12)}
    const bg=[];
    for(let i=0;i<map.buildings.length;i++){
      const b=map.buildings[i],p=b.p;if(p.length<3)continue;let area=0,len=0,ang=0;
      for(let j=0;j<p.length;j++){const a=p[j],d=p[(j+1)%p.length],dx=d[0]-a[0],dz=d[1]-a[1],v=Math.hypot(dx,dz);if(v>len){len=v;ang=Math.atan2(dz,dx)}area+=a[0]*d[1]-a[1]*d[0];}
      const box=bounds(p),x=(box[0]+box[2])/2,z=(box[1]+box[3])/2,bd={...b,x,z,ang,area:Math.abs(area/2),box,seed:i+294};
      bg.push(bd);
      for(const v of venues){const d=Math.hypot(x-v.x,z-v.z);if(d<v.dist&&bd.area>45){v.dist=d;v.building=bd}}
    }
    for(const v of venues)if(v.building)v.building.venue=v.color;
    bg.sort((a,b)=>a.z-b.z);for(const b of bg)add('building',b,b.box,26);
    for(let i=0;i<(map.trees||[]).length;i++){const [x,z]=map.trees[i];add('tree',{x,z,seed:i+193},[x,z,x,z],8)}
    for(const c of map.chimneys||[])add('chimney',c,[c.x,c.z,c.x,c.z],22);
    return w;
  }
  function roadPath(g,r){g.beginPath();g.moveTo(...r.p[0]);for(let i=1;i<r.p.length;i++)g.lineTo(...r.p[i])}
  function paintRoads(g,roads,tex){
    g.lineCap='round';g.lineJoin='round';
    for(const [add,color] of [[4.6,tex.pavement],[.9,'#aaa197'],[0,null]]){
      for(const r of [...roads].sort((a,b)=>Number(b.type==='pedestrian')-Number(a.type==='pedestrian'))){
        g.lineWidth=r.width+add;g.strokeStyle=color||(r.type==='pedestrian'?tex.pavement:tex.asphalt);roadPath(g,r);g.stroke();
      }
    }
    g.lineCap='butt';
    for(const r of roads){
      const walk=r.type==='pedestrian',service=r.type==='service';if(walk||service)continue;
      const random=rng(r.seed*541),p=r.p;
      if(r.width>=9){g.lineWidth=.15;g.strokeStyle='#a7a6a0';g.setLineDash([2.6,5]);roadPath(g,r);g.stroke();g.setLineDash([])}
      for(let i=1;i<p.length;i++){
        const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<12)continue;
        g.save();g.translate(...a);g.rotate(Math.atan2(dz,dx));const h=r.width/2;
        if(l>29 && i%3===1){
          const t=4.3;for(let n=-h+.5;n<h-.2;n+=.97)rect(g,t,n,2.4,.42,'#d9d2b8');
        }
        for(let t=7+random()*2;t<l-5;t+=7.4+random()*3){
          const side=random()<.5?-1:1;
          if(random()<.43 && r.width>=8){
            const y=side*(h-.2);
            line(g,t-1.8,y,t+1.8,y,'#ddbe73',.15);
          }
          if(random()<.24){rect(g,t,h+1.3,.85,.56,'#3a4b4a');rect(g,t-.07,h+1.16,.98,.22,'#85908a')}
        }
        if(l>20){
          rect(g,l*.51,-h+.3,.58,.35,'#293740');rect(g,l*.51+1.4,h-.55,.54,.3,'#27343c');
          if(l>38){rect(g,l*.55,-h-1.8,.55,1.45,'#413e38');rect(g,l*.55+.1,-h-1.8,.28,1.45,'#a88968')}
        }
        g.restore()
      }
    }
  }
  function drawRoof(g,b,pats){
    const p=b.p,random=rng(b.seed*1931),industrial=/warehouse|industrial|shed|garage|factory/.test(b.type)||b.area>980;
    const roof=industrial?(random()<.68?'warehouse':'tar'):['tile','tile','block','cream','tar','cream','block'][Math.floor(random()*7)];
    g.save();poly(g,p);g.clip();
    g.translate(b.x,b.z);g.rotate(b.ang);
    const local=p.map(([x,z])=>[(x-b.x)*Math.cos(b.ang)+(z-b.z)*Math.sin(b.ang),-(x-b.x)*Math.sin(b.ang)+(z-b.z)*Math.cos(b.ang)]);
    const [lx,lz,rx,rz]=bounds(local),W=rx-lx,H=rz-lz,A=b.area;
    rect(g,lx-2,lz-2,W+4,H+4,pats[roof]);
    if(random()<.55)rect(g,lx-2,lz-2,W+4,H+4,['#8c575015','#657c7f22','#28384920','#c5a37e23'][Math.floor(random()*4)]);
    // Distinct roof vocabulary: sawtooth skylights, parapets, access huts, photovoltaic panels and plumbing.
    if(industrial&&W>8&&H>7){
      const bay=5.6+random()*3;
      for(let z=lz+bay*.55;z<rz-1;z+=bay){
        rect(g,lx+.5,z+.66,W-1,.52,'#404c54');rect(g,lx+.8,z-.48,W-1.6,1.09,'#bbc1b6');
        rect(g,lx+1,z-.36,W-2,.8,'#627d88');
        for(let x=lx+1;x<rx-1;x+=2.4)rect(g,x,z-.48,.13,1.09,'#d0c9b8');
      }
    }else if(roof==='tile'){
      const z=lz+H*(.41+random()*.18);rect(g,lx,z,W,rz-z,'#4d383d29');
      rect(g,lx,z-.18,W,.44,'#b68e70');rect(g,lx,z+.26,W,.2,'#665652');
      if(W>13&&H>7){line(g,lx,lz,lx+Math.min(W/3,H/2),z,'#bd8f6f',.28);line(g,rx,lz,rx-Math.min(W/3,H/2),z,'#c09579',.26);}
    }else if(H>8&&W>10&&random()<.72){
      const x=lx+1.25,z=lz+.9,ww=Math.min(6,W*.4),hh=Math.min(4.5,H*.4);
      rect(g,x+.52,z+.75,ww,hh,'#4a46494f');rect(g,x,z,ww,hh,'#525358');rect(g,x+.18,z+.15,ww-.35,hh-.36,pats.block);
      line(g,x,z,x+ww,z,'#c0ac91',.21);
      if(random()<.49){
        rect(g,x+.5,z+.42,ww-1,Math.max(.55,hh-1),'#41636f');
        for(let dx=.55;dx<ww-.28;dx+=1.04)line(g,x+dx,z+.4,x+dx,z+hh-.55,'#90a4a6',.11)
      }
    }
    if(A>34){
      const extras=Math.min(16,Math.max(2,Math.round(A/80)));
      for(let j=0;j<extras;j++){
        const x=lx+1+random()*Math.max(1,W-3),z=lz+1+random()*Math.max(1,H-3),obj=random();
        if(obj<.40){
          const ww=1.05+random()*1.25,hh=.8+random()*1.05;
          rect(g,x+.32,z+.43,ww,hh,'#30394269');rect(g,x-.1,z-.08,ww+.18,hh+.17,'#4e5556');
          rect(g,x,z,ww,hh,'#aca999');rect(g,x,z,ww,.15,'#c9c7ae');
          ellipse(g,x+ww*.48,z+hh*.51,Math.min(.39,ww*.33),Math.min(.34,hh*.33),'#575e61');
          for(let a=0;a<TAU;a+=TAU/4)line(g,x+ww*.48,z+hh*.51,x+ww*.48+Math.cos(a)*.27,z+hh*.51+Math.sin(a)*.24,'#898f86',.12);
          if(random()<.39){line(g,x+ww,z+hh*.65,x+ww+1.2,z+hh*.65,'#b6ae9c',.18);line(g,x+ww+1.2,z+hh*.65,x+ww+1.2,z+hh+1.5,'#b6ae9c',.18)}
        }else if(obj<.58){
          rect(g,x+.4,z+.49,1.2,1,'#383b435d');rect(g,x,z,1.12,.96,'#9b715b');rect(g,x-.10,z-.12,1.29,.92,'#ceac86');rect(g,x+.2,z+.04,.66,.43,'#5d5551');
        }else if(obj<.76 && A>90){
          const cols=2+Math.floor(random()*3);rect(g,x+.2,z+.4,cols*1.04,1.76,'#414c55');
          for(let k=0;k<cols;k++){rect(g,x+1.04*k,z,1,1.63,'#35505c');rect(g,x+1.04*k,z,.90,.14,'#95a8a8');rect(g,x+1.04*k+.47,z,.05,1.58,'#687a82');line(g,x+1.04*k,z+.77,x+1.04*k+.97,z+.77,'#81949a',.065)}
        }else if(obj<.87){
          line(g,x,z,x+1.1,z+1.85,'#393b4459',.15);ellipse(g,x,z,.54,.38,'#b9b6a4');line(g,x-.1,z-.1,x+.33,z-.44,'#666868',.11);
        }else{rect(g,x,z,.65,.5,'#a29680');rect(g,x+.1,z+.04,.50,.26,'#756e64')}
      }
    }
    if(!venueRoof(g,b,lx,lz,W,H) && !industrial && W>12 && H>8 && random()<.45){
      const xx=lx+2.5,zz=lz+2.2;
      rect(g,xx+.26,zz+.36,4.2,2.6,'#413d423c');
      for(let k=0;k<6;k++)rect(g,xx+k*.7,zz,.7,2.3,k%2?'#dfc49a':'#498780');
      for(let k=0;k<3;k++){
        rect(g,xx+k*1.1,zz+3.3,.8,.72,'#ae644d');
        ellipse(g,xx+k*1.1+.4,zz+3.46,.42,.38,'#5e7958');
      }
    }
    g.restore();
    poly(g,p);g.lineWidth=.35;g.strokeStyle='#494850';g.stroke();
    if(A>45){for(let i=0;i<p.length;i++){
      const a=p[i],d=p[(i+1)%p.length],dx=d[0]-a[0],dz=d[1]-a[1];
      if(dx-dz>.7)line(g,a[0],a[1],d[0],d[1],b.venue||'#e5c6a1',b.venue?.66:.21);
    }}
    if(b.venue){
      g.save();poly(g,p);g.strokeStyle=b.venue;g.lineWidth=.63;g.shadowColor=b.venue;g.shadowBlur=7;g.stroke();g.restore()
    }
  }
  function renderTile(world,i,j){
    const px=TILE*DENSITY,c=canvas(px,px),g=c.getContext('2d',{alpha:false});
    const x=i*TILE,z=j*TILE,p=world.p,data=world.cells.get(i+','+j);
    g.setTransform(DENSITY,0,0,DENSITY,-x*DENSITY,-z*DENSITY);
    rect(g,x,z,TILE,TILE,p.courtyard);
    if(!data)return c;
    for(const a of data.area){
      const typ=a.type||'';poly(g,a.p);
      g.fillStyle=/water/.test(typ)?'#49727a':/square|pavement|plaza/.test(typ)?p.pavement:/sand|beach/.test(typ)?p.cream:p.park;g.fill()
    }
    paintRoads(g,data.road,p);
    for(const b of data.building){
      const d=Math.min(19,Math.max(1.7,b.h*.34)),dx=d*.60,dz=d*.73;
      poly(g,b.p,dx,dz);g.fillStyle='#1d27335c';g.fill();
      for(let k=0;k<b.p.length;k++){
        const a=b.p[k],v=b.p[(k+1)%b.p.length];if((v[0]-a[0])*dz-(v[1]-a[1])*dx<0)continue;
        poly(g,[a,v,[v[0]+dx,v[1]+dz],[a[0]+dx,a[1]+dz]]);g.fillStyle='#24303b47';g.fill()
      }
    }
    for(const t of data.tree){const s=1.95+(t.seed%9)*.12;ellipse(g,t.x+1.9,t.z+2.3,s*1.04,s*.8,'#26373f45')}
    for(const b of data.building)drawRoof(g,b,p);
    for(const t of data.tree){
      const s=4.7+(t.seed%23)*.10;g.drawImage(world.trees[t.seed%world.trees.length],t.x-s/2,t.z-s*.52,s,s);
    }
    for(const k of data.chimney){
      const h=k.h||25,dx=-.05*h,dy=-.16*h;line(g,k.x,k.z,k.x+8,k.z+9,'#26313a70',1.5);
      line(g,k.x,k.z,k.x+dx,k.z+dy,'#86695b',2.25);ellipse(g,k.x+dx,k.z+dy,1.22,1.16,'#c4a18a');ellipse(g,k.x+dx,k.z+dy,.73,.68,'#4f4950');
    }
    return c;
  }

  const map=window.districtMap;
  const [west,north,east,south]=map.bounds;
  const layer=canvas((east-west)*DENSITY,(south-north)*DENSITY);
  const ctx=layer.getContext('2d');
  const world=build(map,[],ctx);
  for(let x=Math.floor(west/TILE);x*TILE<east;x++){
    for(let z=Math.floor(north/TILE);z*TILE<south;z++){
      ctx.drawImage(renderTile(world,x,z),(x*TILE-west)*DENSITY,(z*TILE-north)*DENSITY);
    }
  }
  const buffer=layer.toBuffer('image/png');
  for(const [name,tx,tz] of [['nw',0,0],['ne',1,0],['sw',0,1],['se',1,1]]){
    const width=layer.width/2,height=layer.height/2;
    await sharp(buffer).extract({left:tx*width,top:tz*height,width,height}).webp({quality:88}).toFile(path.join(output,name+'.webp'));
  }
  await sharp(buffer).resize(2112).webp({quality:86}).toFile(path.join(output,'district.webp'));
})().catch(error=>{console.error(error);process.exitCode=1});
