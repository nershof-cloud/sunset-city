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
function showFilm(work, selection) {
  const film = work.films[selection];
  const player = detail.querySelector(".film-player");
  const source = detail.querySelector(".film-source");
  if (film.youtube) {
    player.innerHTML = `<iframe class="player" title="${film.name}" src="https://www.youtube-nocookie.com/embed/${film.youtube}?hl=en" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    source.href = "https://www.youtube.com/watch?v=" + film.youtube;
    source.textContent = "Watch on YouTube";
  } else {
    if (!document.querySelector('meta[name="local-films"]')) {
      player.innerHTML='<iframe class="player" title="'+film.name+'" src="https://drive.google.com/file/d/'+film.original+'/preview" allowfullscreen></iframe>';
    } else player.innerHTML = `<video class="player" aria-label="${film.name}" controls playsinline preload="metadata" poster="films/${film.file}.jpg" src="films/${film.file}.mp4"></video>`;
    source.href = "https://drive.google.com/file/d/" + film.original + "/view";
    source.textContent = "Open original film";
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
  if (work) {
    detail.innerHTML = `<a class="close" href="#" aria-label="Close screening">← Back to Poblenou</a><h1 tabindex="-1">${work.name}</h1>
      <p class="meta">JetBrains / ${work.type}</p>
      <div class="film-selection" role="group" aria-label="Choose a film"></div>
      <div class="film-player"></div>
      <div class="film-links"><a class="film-source" target="_blank" rel="noopener"></a></div>
      <div class="copy"><div><h2>The brief</h2><p>${work.brief}</p></div>
      <div><h2>${work.films.length > 1 ? "The campaign" : "The film"}</h2><p>${work.idea}</p></div></div>`;
    const group = detail.querySelector(".film-selection");
    if (work.films.length > 1) {
      work.films.forEach((film, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "film-choice";
        button.textContent = film.name;
        button.addEventListener("click", () => showFilm(work, i));
        group.append(button);
      });
    } else {
      group.hidden = true;
    }
    if (work.release) {
      detail.querySelector(".film-links").insertAdjacentHTML("beforeend", `<a href="${work.release}" target="_blank" rel="noopener">Campaign on YouTube</a>`);
    }
    showFilm(work, 0);
    detail.querySelector("h1").focus({ preventScroll: true });
  }
  detail.scrollTop=0;
}
window.addEventListener("hashchange", route);
route();
