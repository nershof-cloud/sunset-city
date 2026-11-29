/* Local street-network navigation. Coordinates are east/south in meters. */
window.createNavigation = function createNavigation(map) {
  const cellSize = 40;
  const buckets = new Map();
  const nodeIndex = new Map();
  const nodes = [];
  const segments = [];
  function nodeFor(p) {
    const key = p.join(',');
    if (nodeIndex.has(key)) return nodeIndex.get(key);
    const id = nodes.length;
    nodes.push({p, edges: []});
    nodeIndex.set(key, id);
    return id;
  }
  for (const road of map.roads) {
    if (road.type === 'pedestrian' || road.type === 'service') continue;
    for (let i = 1; i < road.p.length; i++) {
      const a = road.p[i - 1], b = road.p[i];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const length = Math.hypot(dx, dz);
      if (length < .05) continue;
      const from = nodeFor(a), to = nodeFor(b);
      const seg = {a, b, dx, dz, length, from, to, name: road.name, width: road.width, yaw: Math.atan2(dx, dz)};
      segments.push(seg);
      nodes[from].edges.push({to, seg});
      nodes[to].edges.push({to: from, seg});
      const minX = Math.floor(Math.min(a[0], b[0]) / cellSize), maxX = Math.floor(Math.max(a[0], b[0]) / cellSize);
      const minZ = Math.floor(Math.min(a[1], b[1]) / cellSize), maxZ = Math.floor(Math.max(a[1], b[1]) / cellSize);
      for (let x = minX; x <= maxX; x++) {
        for (let z = minZ; z <= maxZ; z++) {
          const key = x + ':' + z;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(seg);
        }
      }
    }
  }
  // Traffic and pin routes use the continuous street network.
  const components = [];
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].component !== undefined) continue;
    const id = components.length, stack = [i];
    let count = 0;
    nodes[i].component = id;
    while (stack.length) {
      const n = nodes[stack.pop()];
      count++;
      for (const {to} of n.edges) {
        if (nodes[to].component !== undefined) continue;
        nodes[to].component = id;
        stack.push(to);
      }
    }
    components.push(count);
  }
  const main = components.indexOf(Math.max(...components));
  function nearest(x, z, component) {
    const gx = Math.floor(x/cellSize), gz = Math.floor(z/cellSize);
    let bestDistance = Infinity, bestSeg, bestT;
    function test(seg) {
      if (component !== undefined && nodes[seg.from].component !== component) return;
      const t = Math.max(0, Math.min(1, ((x-seg.a[0])*seg.dx + (z-seg.a[1])*seg.dz)/(seg.length*seg.length)));
      const px = seg.a[0]+t*seg.dx, pz = seg.a[1]+t*seg.dz;
      const dsq = (px-x)**2 + (pz-z)**2;
      if (dsq < bestDistance) { bestDistance = dsq; bestSeg = seg; bestT = t; }
    }
    for (let i=gx-1; i<=gx+1; i++) {
      for (let j=gz-1; j<=gz+1; j++) {
        const list = buckets.get(i+':'+j);
        if (list) for (const seg of list) test(seg);
      }
    }
    if (bestDistance > cellSize*cellSize) for (const seg of segments) test(seg);
    if (!bestSeg) return null;
    return {distance: Math.sqrt(bestDistance), x: bestSeg.a[0]+bestT*bestSeg.dx, z: bestSeg.a[1]+bestT*bestSeg.dz,
      width: bestSeg.width, name: bestSeg.name, yaw: bestSeg.yaw, seg: bestSeg, t: bestT};
  }
  function route(x, z, tx, tz) {
    const src = nearest(x,z,main), dst = nearest(tx,tz,main);
    if (!src || !dst) return [];
    const start = [src.x,src.z], end = [dst.x,dst.z];
    if (src.seg === dst.seg) return [start,end];
    const costs = new Float64Array(nodes.length).fill(Infinity);
    const previous = new Int32Array(nodes.length).fill(-1);
    const pending = new Set([src.seg.from,src.seg.to]);
    costs[src.seg.from] = src.t*src.seg.length;
    costs[src.seg.to] = (1-src.t)*src.seg.length;
    let finish = -1, best = Infinity;
    while (pending.size) {
      let id, next = Infinity;
      for (const i of pending) {
        const est = costs[i]+Math.hypot(nodes[i].p[0]-dst.x,nodes[i].p[1]-dst.z);
        if (est < next) {id=i; next=est;}
      }
      if (next >= best) break;
      pending.delete(id);
      const node = nodes[id];
      if (id === dst.seg.from || id === dst.seg.to) {
        best = next;
        finish = id;
      }
      for (const edge of node.edges) {
        const d = costs[id] + edge.seg.length;
        if (d >= costs[edge.to]) continue;
        previous[edge.to] = id;
        costs[edge.to] = d;
        pending.add(edge.to);
      }
    }
    if (finish < 0) return [];
    const points = [end];
    for (let id=finish; id!==-1; id=previous[id]) points.push(nodes[id].p);
    points.push(start);
    points.reverse();
    return points.filter((p,i) => !i || Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1])>.01);
  }
  return {nearest,route,segments,nodes,main};
};

// Buildings are indexed in metre coordinates so narrow lanes remain open.
window.createFootprints = function(buildings) {
  const cells = new Map();
  const tile = n => Math.floor(n / 48);
  for (const building of buildings) {
    const xs = building.p.map(p=>p[0]), zs = building.p.map(p=>p[1]);
    for(let i=tile(Math.min(...xs)-4);i<=tile(Math.max(...xs)+4);i++){
      for(let j=tile(Math.min(...zs)-4);j<=tile(Math.max(...zs)+4);j++){
        const key=i+','+j;
        if(!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(building.p);
      }
    }
  }
  return function contact(x,z,radius,entity) {
    let impact=0;
    for(const ring of cells.get(tile(x)+','+tile(z))||[]){
      let inside=false,best=Infinity,nearX=0,nearZ=0;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const [ax,az]=ring[j],[bx,bz]=ring[i],dx=bx-ax,dz=bz-az;
        if((az>z)!==(bz>z) && x<ax+dx*(z-az)/dz) inside=!inside;
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
        const px=ax+t*dx,pz=az+t*dz,d=(x-px)**2+(z-pz)**2;
        if(d<best){best=d;nearX=px;nearZ=pz}
      }
      if(!inside && best>=radius*radius)continue;
      if(!entity)return true;
      const length=Math.sqrt(best)||0.0001, sign=inside?-1:1;
      const nx=sign*(x-nearX)/length,nz=sign*(z-nearZ)/length;
      entity.pos.x=x=nearX+nx*(radius+.01);entity.pos.z=z=nearZ+nz*(radius+.01);
      if(entity.vel){
        const vn=entity.vel.x*nx+entity.vel.z*nz;
        if(vn<0){entity.vel.x-=nx*vn*1.55;entity.vel.z-=nz*vn*1.55;impact=Math.max(impact,-vn)}
      }
    }
    return entity?impact:false;
  };
};

window.buildSurveyCity=function(scene,map,THREE,wallMats){
  const [west,north,east,south]=map.bounds;
  function illustration(file,bounds){
    const texture=new THREE.TextureLoader().load('portfolio/art/'+file+'.webp');
    texture.anisotropy=4;
    const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide});
    material.userData.canvasOverdraw=.65;
    return {material,bounds};
  }
  const all=illustration('district',map.bounds);
  const tiles=[illustration('nw',[west,north,0,0]),illustration('ne',[0,north,east,0]),
    illustration('sw',[west,0,0,south]),illustration('se',[0,0,east,south])];
  const tileAt=(x,z)=>tiles[(x>=0?1:0)+(z>=0?2:0)];
  // Local meshes allow frustum culling even with the software renderer.
  const chunks=new Map();
  function geometry(key,material,bounds=map.bounds){
    if(!chunks.has(key))chunks.set(key,{vertices:[],uv:[],material,bounds});
    return chunks.get(key);
  }
  function tri(batch,a,b,c,uv){
    batch.vertices.push(...a,...b,...c);
    const [west,north,east,south]=batch.bounds;
    if(uv)batch.uv.push(...uv);
    else for(const [x,y,z] of [a,b,c]) batch.uv.push((x-west)/(east-west),(south-z)/(south-north));
  }
  for(const tile of tiles){
    const [west,north,east,south]=tile.bounds;
    for(let x=west;x<east;x+=64)for(let z=north;z<south;z+=64){
    const ex=Math.min(east,x+64),ez=Math.min(south,z+64),g=geometry('ground'+x+','+z,tile.material,tile.bounds);
    tri(g,[x,0,z],[x,0,ez],[ex,0,z]);tri(g,[ex,0,z],[x,0,ez],[ex,0,ez]);
  }
  }
  for(const [index,b] of map.buildings.entries()){
    const p=b.p.filter((a,i)=>!i||a[0]!==b.p[i-1][0]||a[1]!==b.p[i-1][1]);
    if(p.length>1&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1])p.pop();
    if(p.length<3)continue;
    const [x,z]=p[0],key=Math.floor(x/64)+','+Math.floor(z/64);
    const first=tileAt(x,z);
    const tile=p.every(([px,pz])=>tileAt(px,pz)===first)?first:all;
    const h=b.h||9,roof=geometry('roof'+key+':'+tiles.indexOf(tile),tile.material,tile.bounds),mat=index%wallMats.length;
    const wall=geometry('wall'+key+':'+mat,wallMats[mat]);
    const triangles=THREE.ShapeUtils.triangulateShape(p.map(([u,v])=>new THREE.Vector2(u,v)),[]);
    for(const face of triangles)tri(roof,...face.map(i=>[p[i][0],h,p[i][1]]));
    for(let i=0;i<p.length;i++){
      const [ax,az]=p[i],[bx,bz]=p[(i+1)%p.length],w=Math.hypot(bx-ax,bz-az)/12;
      const a=[ax,0,az],b0=[bx,0,bz],c=[bx,h,bz],d=[ax,h,az];
      tri(wall,a,b0,c,[0,0,w,0,w,h/12]);tri(wall,a,c,d,[0,0,w,h/12,0,h/12]);
    }
  }
  for(const batch of chunks.values()){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(batch.vertices,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2));
    g.computeVertexNormals();g.computeBoundingSphere();
    scene.add(new THREE.Mesh(g,batch.material));
  }
};
