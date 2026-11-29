// Roof photographs: Ortofoto Territorial de Catalunya 2025, ICGC, CC BY 4.0.
// Crops 4 px/m from layer ortofoto_25cm_color_2025, WMS 1.1.1 EPSG:4326.
// The exterior rings follow building footprints © OpenStreetMap contributors,
// ODbL 1.0. Interior ridges and game heights are visual approximations.
// https://www.icgc.cat/es/Geoinformacion-y-mapas/Datos-y-productos/Imagen/Ortofoto-Territorial
// https://creativecommons.org/licenses/by/4.0/ | https://www.openstreetmap.org/copyright
(() => {
  const venues = [
    {
      name: 'Sala Beckett', file: 'sala-beckett', size: [220, 220],
      // Longitude/latitude bounds, west, south, east, north.
      bbox: [2.199284409, 41.404327183, 2.199943098, 41.404822232],
      center: [239, 250], scale: 0.55, eave: 8.9, color: '#b39783',
      perimeter: [[11,106],[72,9],[204,113],[132,204],[11,110]],
      ridge: [[56,86,0.9],[91,36,0.8],[169,117,1.0],[118,173,0.7]],
      faces: [[0,1,6],[0,6,5],[1,2,7],[1,7,6],[2,3,8],[2,8,7],
              [3,4,5],[3,5,8],[4,0,5],[5,6,7],[5,7,8]],
    },
    {
      name: 'Centre Cívic Can Felipa', file: 'can-felipa', size: [220,260],
      bbox: [2.199991003, 41.403553105, 2.200649692, 41.404138164],
      center: [291,291], scale: 0.49, eave: 11.5, color: '#cab59d',
      perimeter: [[129,248],[30,162],[129,14],[207,64],[138,145],[184,185]],
      ridge: [[137,205,3.2],[83,161,3.2],[135,77,3.2]],
      faces: [[0,1,7],[0,7,6],[1,2,8],[1,8,7],[2,3,8],[3,4,7],
              [3,7,8],[4,5,6],[4,6,7],[5,0,6]],
    },
  ];

  function wallTexture(THREE, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0,0,96,64);
    ctx.fillStyle = '#96816d';
    ctx.fillRect(0,57,96,3);
    for (const x of [11,43,75]) {
      ctx.fillStyle = '#e1ceb8';
      ctx.fillRect(x-2,15,16,30);
      ctx.fillStyle = '#465254';
      ctx.fillRect(x,17,12,25);
      ctx.fillStyle = '#a8a69a';
      ctx.fillRect(x+5,17,1,25);
      ctx.fillRect(x,27,12,1);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  function mesh(THREE, scene, name, positions, uvs, material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs,2));
    geometry.computeVertexNormals();
    const result = new THREE.Mesh(geometry, material);
    result.name = name;
    result.castShadow = result.receiveShadow = true;
    scene.add(result);
  }

  function registerFootprint(ring, registerAABB) {
    // Intersect narrow horizontal bands with the actual concave footprint. This
    // leaves the L-shaped civic centre's courtyard open to pedestrians and cars.
    const low = Math.min(...ring.map(p => p.z)), high = Math.max(...ring.map(p => p.z));
    for (let z = low; z < high; z += 1) {
      const end = Math.min(z+1, high), mid = (z+end)/2, xs = [];
      ring.forEach((a,i) => {
        const b = ring[(i+1)%ring.length];
        if ((a.z > mid) !== (b.z > mid)) xs.push(a.x+(b.x-a.x)*(mid-a.z)/(b.z-a.z));
      });
      xs.sort((a,b) => a-b);
      for (let i=0; i+1<xs.length; i+=2) {
        registerAABB({minX:xs[i], maxX:xs[i+1], minZ:z, maxZ:end});
      }
    }
  }

  window.addSurveyedVenues = function(scene, THREE, registerAABB) {
    for (const venue of venues) {
      const points = [...venue.perimeter,...venue.ridge].map(([east,south,lift=0]) => ({
        // Rotate the district axes onto the native street grid, then convert
        // source pixels to local game units. The same transform applies to UVs.
        x:(0.79238*east+0.609995*south)*venue.scale/4,
        z:(-0.609995*east+0.79238*south)*venue.scale/4,
        y:venue.eave+lift, u:east/venue.size[0], v:1-south/venue.size[1],
      }));
      const ring = points.slice(0, venue.perimeter.length);
      for (const [axis,center] of [['x',venue.center[0]],['z',venue.center[1]]]) {
        const values = ring.map(p => p[axis]);
        const offset = center-(Math.min(...values)+Math.max(...values))/2;
        for (const p of points) p[axis] += offset;
      }
      const walls=[], wallUvs=[], roof=[], roofUvs=[];
      for (const face of venue.faces) {
        let [a,b,c] = face.map(i => points[i]);
        if ((b.x-a.x)*(c.z-a.z) > (b.z-a.z)*(c.x-a.x)) [b,c]=[c,b];
        for (const p of [a,b,c]) {
          roof.push(p.x,p.y,p.z);
          roofUvs.push(p.u,p.v);
        }
      }
      ring.forEach((a,i) => {
        const b=ring[(i+1)%ring.length], span=Math.hypot(a.x-b.x,a.z-b.z)/8;
        const floors=Math.max(2,Math.round(venue.eave/3.2));
        for (const [p,y,u,v] of [[a,0,0,0],[b,0,span,0],[a,a.y,0,floors],
                                  [a,a.y,0,floors],[b,0,span,0],[b,b.y,span,floors]]) {
          walls.push(p.x,y,p.z);
          wallUvs.push(u,v);
        }
      });
      mesh(THREE,scene,venue.name+' façade',walls,wallUvs,new THREE.MeshLambertMaterial({
        map:wallTexture(THREE,venue.color), side:THREE.DoubleSide,
      }));
      const photo = new THREE.TextureLoader().load('portfolio/geo/'+venue.file+'.jpg');
      photo.minFilter = THREE.LinearFilter;
      mesh(THREE,scene,venue.name+' roof',roof,roofUvs,new THREE.MeshBasicMaterial({
        map:photo, side:THREE.DoubleSide,
      }));
      if (registerAABB) registerFootprint(ring,registerAABB);
    }
  };
})();
