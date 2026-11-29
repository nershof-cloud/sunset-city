(() => {
  const dialog=document.querySelector('#detail');
  const guide=document.querySelector('#district-guide');
  document.querySelector('#open-map').onclick=()=>{
    guide.showModal();
    const dot=document.querySelector('#you-are-here');
    dot.setAttribute('cx',lastX);dot.setAttribute('cy',lastZ);
    const active=document.querySelector('#pins .mission-target');
    const district=window.PoblenouDistrict;
    const venue=district.venues.find(v=>v.id===active?.dataset.id);
    const path=venue?district.route(lastX,lastZ,venue.gate.x,venue.gate.z):[];
    document.querySelector('#guide-route').setAttribute('d',path.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' '));
  };
  document.querySelector('#close-map').onclick=()=>guide.close();
  guide.querySelectorAll('a[href^="#"]').forEach(link=>link.onclick=()=>guide.close());
  const links=[...document.querySelectorAll('#pins a')];
  let lastGate=null, lastX=Infinity, lastZ=Infinity;
  const street=document.querySelector("#street-name");
  const point=new THREE.Vector3();
  window.portfolioUI={
    showing:()=>dialog.open||guide.open,
    update(district,camera,x,z,playing){
      if(Math.hypot(x-lastX,z-lastZ)>2){
        street.textContent=district.streetAt(x,z);lastX=x;lastZ=z;
      }
      let gate=null,previous=null;
      for(const link of links){
        const v= district.venues.find(p=>p.id===link.dataset.id);
        if(!v)continue;
        point.set(v.x,5,v.z).project(camera);
        const pad=link.offsetWidth*.5+8;
        const left=Math.max(pad,Math.min(innerWidth-pad,(point.x+1)*innerWidth*.5));
        let top=Math.max(174,Math.min(innerHeight-86,(1-point.y)*innerHeight*.5));
        if(previous && Math.abs(left-previous.left)<(link.offsetWidth+previous.width)*.5+8 && Math.abs(top-previous.top)<56)
          top=previous.top>innerHeight*.6?previous.top-58:previous.top+58;
        link.style.left=left+'px';link.style.top=top+'px';previous={left,top,width:link.offsetWidth};
        if(Math.hypot(x-v.gate.x,z-v.gate.z)<4.6)gate=v.id;
      }
      if(playing&&gate&&gate!==lastGate&&!dialog.open)location.hash=gate;
      lastGate=gate;
    }
  };
  for(const button of document.querySelectorAll('[data-gamekey]')){
    const fire=type=>window.dispatchEvent(new KeyboardEvent(type,{code:button.dataset.gamekey,bubbles:true}));
    button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);fire('keydown')};
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>fire('keyup');
  }
})();
