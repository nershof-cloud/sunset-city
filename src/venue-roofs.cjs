// Local coordinates are metres along the longest footprint edge and its left normal.
// Roof details are hand-drawn, with the slate hip and valley positions taken from
// Can Felipa's L-shaped plan. The caller provides the exterior footprint clip.
module.exports = function drawVenueRoof(g, b, lx, lz, W, H) {
  const beckett = b.name === 'Sala Beckett';
  if (!beckett && b.name !== 'Centre Cívic Can Felipa') return false;
  g.save();
  g.translate(lx,lz);
  g.scale(W/(beckett ? 42.1 : 49.1), H/(beckett ? 29.3 : 35.2));
  g.lineJoin = 'round';

  function path(points, close) {
    g.beginPath();
    g.moveTo(points[0][0],points[0][1]);
    for (const [x,y] of points.slice(1)) g.lineTo(x,y);
    if (close) g.closePath();
  }

  function paint(points,color) {
    path(points,true);
    g.fillStyle = color;
    g.fill();
  }

  function rule(points,color,width) {
    path(points,false);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }

  function rect(x,y,w,h,color) {
    g.fillStyle = color;
    g.fillRect(x,y,w,h);
  }

  if (beckett) {
    rect(-1,-1,45,32,'#8c8074');
    // Low workshop bays, flashing and soot against their parapets.
    for (const [x,y,w,h,top] of [[1.1,0.6,11.6,13.1,'#b39d83'],[13.4,0.6,28.0,9.3,'#8e8980'],
            [3.1,14.2,21.3,13.6,'#958779'],[25.3,10.5,16.1,17.4,'#a79b88']]) {
      rect(x+.45,y+.55,w,h,'#514d4a');
      rect(x,y,w,h,top);
      for (let s=.75;s<w-.35;s+=1.62) rect(x+s,y+.2,.12,h-.4,'#766f68');
      rule([[x,y+h],[x,y],[x+w,y]],'#d0baa0',.26);
    }
    // Frosted factory glass; individual panels have wire-glass highlights and
    // frames thick enough to remain readable from the driving camera.
    function roofLight(x,y,w,h) {
      rect(x+.55,y+.55,w,h,'#504e4b');
      rect(x,y,w,h,'#464e50');
      rect(x+.21,y+.21,w-.42,h*.49,'#8fb0ac');
      rect(x+.21,y+h*.51,w-.42,h*.44,'#678b8e');
      for (let s=1.4;s<w-.3;s+=1.45) rect(x+s,y+.1,.2,h-.2,'#c7ccc0');
      rect(x+.1,y+.13,w-.2,.22,'#d7d6bf');
    }
    roofLight(4.5,6.0,6.4,3.4);
    roofLight(14.4,2.5,14.0,2.1);
    roofLight(6.0,16.8,9.8,2.45);
    roofLight(29.4,23.9,8.7,2.1);

    // Raised brick service house and terracotta coping.
    rect(16.7,11.6,9.6,3.8,'#514d4c');
    rect(16.15,10.95,9.6,3.8,'#955e48');
    rect(16.15,10.95,9.6,1.5,'#bc8064');
    rule([[16.15,10.95],[25.7,10.95]],'#dec1a0',.22);
    for (const [x,y] of [[11.3,22],[31.7,13.6],[35.1,13.6]]) {
      rect(x+.3,y+.36,1.8,1.65,'#534e4a');
      rect(x,y,1.8,1.65,'#c6b9a4');
      for (let n=0;n<3;n++) rect(x+.35,y+.3+n*.31,1.1,.17,'#6a6961');
    }
  } else {
    const eave=[[0,32.4],[4.2,0],[48.7,0],[49.1,23.2],[22.7,20.1],[20.7,35.2]];
    const west=[10,28.1], elbow=[11.7,10.8], east=[36.4,10];
    const slopes=[
      [[eave[0],eave[1],elbow,west],'#7d9195',false],
      [[eave[1],eave[2],east,elbow],'#8399a1',true],
      [[eave[2],eave[3],east],'#697483',false],
      [[eave[3],eave[4],elbow,east],'#566675',true],
      [[eave[4],eave[5],west,elbow],'#5f717c',false],
      [[eave[5],eave[0],west],'#74858c',true],
    ];
    rect(-1,-1,52,38,'#788891');
    for (const [outline,color,horizontal] of slopes) {
      g.save();
      paint(outline,color);
      g.clip();
      // Broken rows of zinc-grey slate, with staggered joints and soft patina.
      for(let i=0;i<60;i++){
        const row=i*.82;
        if(horizontal) rect(0,row,51,.10,'#52636e');
        else rect(row,0,.11,36,'#52636e');
        for(let j=0;j<18;j++){
          const col=j*3.3+(i%2)*1.65;
          if(horizontal) rect(col,row+.12,.14,.70,'#697b83');
          else rect(row+.12,col,.70,.14,'#697b83');
        }
      }
      g.restore();
    }
    for (const [a,c] of [[eave[0],west],[eave[1],elbow],[eave[2],east],
                          [eave[3],east],[eave[4],elbow],[eave[5],west],[west,elbow],[elbow,east]]) {
      rule([a,c],'#455961',.55);
      rule([a,c],'#b6b7a7',.20);
    }
    // Street-facing dormers have gable caps, ochre cheek walls and recessed glass.
    function dormer(x,y,angle) {
      g.save();g.translate(x,y);g.rotate(angle);
      paint([[-1.12,.8],[1.32,1.08],[1.1,-.82],[-.85,-1.45]],'#4e5860');
      rect(-.87,-.64,1.7,1.48,'#bca78d');
      rect(-.52,.05,1.0,.64,'#435963');
      rect(-.04,.03,.12,.66,'#d6c6a9');
      paint([[-1.04,-.05],[0,-1.38],[1.03,-.05]],'#677983');
      rule([[-1.04,-.05],[0,-1.38],[1.03,-.05]],'#c6ba9e',.2);
      g.restore();
    }
    for(let x=8.0;x<46;x+=5.6) dormer(x,2.95,Math.PI);
    for(let z=6.0;z<30;z+=5.7) dormer(6.7-z*.10,z,Math.PI/2);
    for(let x=25.0;x<46;x+=5.5) dormer(x,18.3+(x-25)*.10,0);
    rule([...eave,eave[0]],'#c1ad91',.60);
  }
  g.restore();
  return true;
};
