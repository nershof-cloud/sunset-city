(() => {
const works = [
  {
    slug: "kotlin-effect",
    name: "The Kotlin Effect",
    type: "Kotlin · Anniversary film",
    brief: "Celebrate Kotlin’s 15th birthday with a film developers would want to pass around.",
    idea: "What if everyday life followed the rules of Kotlin? A developer takes the habits of writing code into the real world, where those same expectations become absurd.",
    films: [{ name: "The Kotlin Effect", youtube: "4Qey8yExPNg" }],
  },
  {
    slug: "command-completion",
    name: "Command Completion",
    type: "IntelliJ IDEA · Feature launch",
    brief: "Introduce Command Completion, a new IntelliJ IDEA feature, to developers.",
    idea: "“Just dot dot.” Two keystrokes became the line for a series of films about finding IDE actions right where you write code.",
    films: [
      { name: "Heritage", file: "heritage", original: "1n8kFM1T-G5T1XUU1wcMfZWxdl7jer1-5" },
      { name: "Constellations", file: "constellations", original: "1Z2vT_HdWEkv2PPPpmW1DuuJw7Ui0IgyX" },
      { name: "Double Press", file: "double-press", original: "1CARORgbWS__S2jPI_1FYOVxOmu5PBCG6" },
    ],
    release: "https://www.youtube.com/watch?v=FdulTWCQfTQ"
  },
];

const detail=document.querySelector('#detail');
const pins=document.querySelector('#pins');
let returnFocus=null;
detail.addEventListener('cancel',event=>{event.preventDefault();location.hash=''});
detail.addEventListener('click',event=>{
  if(event.target===detail){
    const r=detail.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)location.hash='';
  }
});
const stops = works.flatMap(work => work.films.map((film, index) => ({work, film, index})));
const venues = ["Sala Beckett", "Can Felipa"];
let mission = {active:false, step:0};
try {
  const saved = JSON.parse(localStorage.getItem("pob.filmRoute"));
  if (saved && typeof saved.active === "boolean" && Number.isInteger(saved.step) &&
      saved.step >= 0 && saved.step <= stops.length) mission = saved;
} catch {}
const toggle = document.querySelector("#mission-toggle");
function updateMission(){
  const next = stops[mission.step];
  toggle.textContent = mission.active ? "Leave missions" :
    mission.step === stops.length ? "Replay film missions" : mission.step ? "Resume missions" : "Start film missions";
  document.querySelector("#mission-step").textContent = mission.active && next ?
    (mission.step+1)+"/"+stops.length+" · "+next.film.name+" · "+venues[works.indexOf(next.work)] :
    mission.step === stops.length ? "Film route complete" : "";
  for(const pin of pins.querySelectorAll("a"))
    pin.classList.toggle("mission-target", mission.active && next?.work.slug === pin.dataset.id);
  try { localStorage.setItem("pob.filmRoute",JSON.stringify(mission)); } catch {}
}
toggle.onclick = () => {
  if(!mission.active && mission.step === stops.length) mission.step=0;
  mission.active=!mission.active;
  updateMission();
};
updateMission();
let youtubeReady;
function attachYouTube(frame, finish){
  if(!youtubeReady) youtubeReady=new Promise(resolve=>{
    if(window.YT?.Player) return resolve();
    window.onYouTubeIframeAPIReady=resolve;
    const script=document.createElement("script");
    script.src="https://www.youtube.com/iframe_api";
    document.head.append(script);
  });
  youtubeReady.then(()=>{
    if(frame.isConnected) new YT.Player(frame,{events:{onStateChange:e=>{
      if(e.data===YT.PlayerState.ENDED && frame.isConnected)finish();
    }}});
  });
}
function showFilm(work, selection) {
  const film = work.films[selection];
  const player = detail.querySelector(".film-player");
  const source = detail.querySelector(".film-source");
  const status=detail.querySelector(".mission-status");
  status.replaceChildren();
  const checkpoint=stops.findIndex(stop=>stop.film===film);
  function finish(){
    if(!detail.open || !mission.active || mission.step!==checkpoint || !status.isConnected) return;
    mission.step++;
    if(mission.step===stops.length) mission.active=false;
    updateMission();
    status.replaceChildren();
    if(!mission.active){status.textContent="Film route complete · 4 of 4";return}
    const next=stops[mission.step];
    const action=document.createElement("button");
    action.className="mission-action";
    action.textContent=next.work===work ? "Next screening · "+next.film.name : "Back to map · Drive to Can Felipa";
    action.onclick=()=>{if(next.work===work) route();else location.hash=""};
    status.append(action);
  }
  if (film.youtube) {
    player.innerHTML = `<iframe class="player" title="${film.name}" src="https://www.youtube-nocookie.com/embed/${film.youtube}?hl=en&amp;enablejsapi=1&amp;origin=${encodeURIComponent(location.origin)}" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    if(mission.active) attachYouTube(player.firstElementChild,finish);
    source.href = "https://www.youtube.com/watch?v=" + film.youtube;
    source.textContent = "Watch on YouTube";
  } else {
    if (!document.querySelector('meta[name="local-films"]')) {
      player.innerHTML='<iframe class="player" title="'+film.name+'" src="https://drive.google.com/file/d/'+film.original+'/preview" allowfullscreen></iframe>';
    } else player.innerHTML = `<video class="player" aria-label="${film.name}" controls playsinline preload="metadata" poster="films/${film.file}.jpg" src="films/${film.file}.mp4"></video>`;
    source.href = "https://drive.google.com/file/d/" + film.original + "/view";
    source.textContent = "Open original film";
  }
  if(mission.active && mission.step===checkpoint){
    const video=player.querySelector("video");
    if(video) video.addEventListener("ended",finish,{once:true});
    else {
      const confirm=document.createElement("button");
      confirm.className="mission-action";confirm.hidden=true;
      confirm.textContent="I watched the external screening";
      confirm.onclick=finish;status.append(confirm);
      source.onclick=()=>{confirm.hidden=false};
      if(!film.youtube) {confirm.hidden=false;confirm.textContent="I finished this screening"}
    }
  }
  detail.querySelectorAll(".film-choice").forEach((button, i) => {
    button.setAttribute("aria-pressed", String(i === selection));
  });
}

function route() {
  const slug = location.hash.slice(1);
  const work = works.find(item => item.slug === slug);
  if(work&&!detail.open){returnFocus=document.activeElement;detail.showModal()}
  if(!work&&detail.open){detail.close();if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true})}
  detail.replaceChildren();
  document.title = (work ? work.name : "Selected Films") + " — Nik Ershov";
  if(work && mission.active && stops[mission.step]?.work!==work){
    const next=stops[mission.step];
    detail.innerHTML='<a class="close" href="#">← Back to Poblenou</a><h1>Next screening</h1><p></p>';
    detail.querySelector("p").textContent=next.film.name+" at "+venues[works.indexOf(next.work)]+". Follow the highlighted marker.";
    return;
  }
  if (work) {
    detail.innerHTML = `<a class="close" href="#" aria-label="Close screening">← Back to Poblenou</a><h1 tabindex="-1">${work.name}</h1>
      <p class="meta">JetBrains / ${work.type}</p>
      <div class="film-selection" role="group" aria-label="Choose a film"></div>
      <div class="film-player"></div>
      <div class="film-links"><a class="film-source" target="_blank" rel="noopener"></a></div>
      <div class="mission-status" aria-live="polite"></div><div class="copy"><div><h2>The brief</h2><p>${work.brief}</p></div>
      <div><h2>${work.films.length > 1 ? "The campaign" : "The film"}</h2><p>${work.idea}</p></div></div>`;
    const group = detail.querySelector(".film-selection");
    if (work.films.length > 1) {
      work.films.forEach((film, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "film-choice";
        button.textContent = film.name;
        button.disabled=mission.active && stops[mission.step].index!==i;
        button.addEventListener("click", () => showFilm(work, i));
        group.append(button);
      });
    } else {
      group.hidden = true;
    }
    if (work.release) {
      detail.querySelector(".film-links").insertAdjacentHTML("beforeend", `<a href="${work.release}" target="_blank" rel="noopener">Campaign on YouTube</a>`);
    }
    showFilm(work, mission.active ? stops[mission.step].index : 0);
    detail.querySelector("h1").focus({ preventScroll: true });
  }
  detail.scrollTop=0;
}
window.addEventListener("hashchange", route);
route();
})();
