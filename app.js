/* Been Here: front end. Reads the standard catalogue (engine/CONTRACT.md 1.1) through the engine client. The week's
   nights and double bill come from catalogue.editions[]; thread tags come from the titles; only the thread names are site words. */
(function(){
"use strict";
/* The name lives here only. Change these two lines to rename the whole site. */
var BRAND = { name:"Been Here",
  why:"Been Here, because this work has been here all along, waiting to be found. And because the people in these films have been here before: in another decade, another country, another life." };
var NAME = BRAND.name;
var DATA = null, ME = null;
var ENGINE = window.createEngine({ sampleUrl: "data/catalogue.json" });
var $ = function(s, r){ return (r||document).querySelector(s); };
var main = $("#main");

/* ---------- small helpers ---------- */
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
function store(k,v){ try{ if(v===undefined){ var r=localStorage.getItem("beenhere:"+k); return r?JSON.parse(r):null; } localStorage.setItem("beenhere:"+k,JSON.stringify(v)); }catch(e){ return null; } }
var memo = {};
function get(k,d){ if(!(k in memo)){ var v=store(k); memo[k]= v==null?d:v; } return memo[k]; }
function put(k,v){ memo[k]=v; store(k,v); }
function track(event, props){ try{ ENGINE.track(event, props||{}); }catch(e){} }
function hash(s){ var h=0; for(var i=0;i<s.length;i++){ h=(h*31+s.charCodeAt(i))|0; } return Math.abs(h); }
function toast(msg){ var t=$("#toast"); t.textContent=msg; t.classList.add("show"); clearTimeout(toast._t); toast._t=setTimeout(function(){t.classList.remove("show");},3600); }
function fmtDate(iso, withYear){ var d=new Date(iso+"T12:00:00"); return d.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:withYear?"numeric":undefined}); }

/* ---------- viewer state (pretend accounts) ---------- */
function region(){ var r=get("region",null); return (DATA&&DATA.regions[r])?r:"US"; }
function myServices(){ return get("services",[]); }
function visited(){ return get("visited",[]); }
function member(){ return ME && ME.membership.active ? ME : null; }
function alerts(){ return ME ? ME.alerts : []; }
function cta(key, fallback, vars){ var s=(DATA.ctas&&DATA.ctas[key])||fallback; Object.keys(vars||{}).forEach(function(k){ s=s.replace("{"+k+"}",vars[k]); }); return s; }
function prices(){ return DATA.prices[region()]||null; }

/* ---------- the one place standard field names are mapped to this site's ---------- */
var QUAL={lead:"Black lead",creator:"Black creator",story:"Black story"};
/* Site words for the thread tags (format 1.1 keeps threads as plain tags on titles and editions). */
var THREADS={
  "memory":{name:"Memory, held in grain",blurb:"Films about what the body keeps after the mind lets go."},
  "returning-love":{name:"Love that comes back",blurb:"Lovers who find each other again, in this life or the next."},
  "spirits":{name:"The spirits stay",blurb:"Ghosts, ancestors and the uncanny, sitting in the room with us."},
  "homecoming":{name:"Coming home",blurb:"Journeys back to a place, a family, a self."},
  "loops":{name:"Time that loops",blurb:"Lives that circle, repeat and break the pattern."}
};
var DAYS=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
function adapt(cat){
  var D={ raw:cat, region:cat.region, ctas:cat.ctas||{}, prices:cat.membershipPrices||{}, regions:{}, services:{}, byId:{}, threads:{} };
  cat.regions.forEach(function(r){ D.regions[r.code]=r; });
  cat.services.forEach(function(v){ D.services[v.id]=v; });
  D.categories=cat.categories.map(function(c){ return {id:c.slug,name:c.name,blurb:c.blurb}; });
  D.titles=cat.titles.map(function(t){
    var watch={}; Object.keys(t.watch||{}).forEach(function(r){ watch[r]=t.watch[r].map(function(w){ return {service:w.service,kind:w.offer,url:w.url,price:w.price,verified:w.verified}; }); });
    var o={ id:t.slug, title:t.title, year:t.year, type:t.kind, runtimeMinutes:t.runtimeMinutes, length:t.seasons, countryName:t.country,
      colour:t.colour||"#5a2a4a", directors:t.directors||[], creators:t.creators||[], cast:t.cast||[], honours:t.honours,
      qualifies:(t.qualifies||[]).map(function(q){return QUAL[q]||q;}), hook:t.hook||"", note:t.note||t.hook||"", noteSource:t.noteSource,
      categories:t.categories||[], moods:t.moods||[], related:t.related||[], watch:watch,
      originalTitle:t.originalTitle||null, whyHere:t.whyHere||null, threads:t.threads||[] };
    D.byId[o.id]=o; return o;
  });
  var lists={}; cat.lists.forEach(function(l){ lists[l.slug]=l; });
  D.lists=cat.lists.filter(function(l){ return l.kind!=="top10"; });
  /* Thread tags with their site words, in the order the current edition gives, then any others. */
  var order=((cat.editions||[])[0]||{}).threads||[];
  D.titles.forEach(function(t){ t.threads.forEach(function(k){ if(order.indexOf(k)<0) order.push(k); }); });
  order.filter(function(k){ return THREADS[k]; }).forEach(function(k){ D.threads[k]=THREADS[k]; });
  D.titles.forEach(function(t){ t.threads=t.threads.filter(function(k){ return D.threads[k]; }); });
  /* Editions, newest first. Items with role "night" are the seven nights in order; "double-bill" is then and now. */
  D.editions=(cat.editions||[]).filter(function(e){ return !e.locked; }).map(function(e,ix){
    var tops=(e.lists||[]).map(function(s){return lists[s];}).filter(function(l){ return l && l.kind==="top10"; });
    var top=tops.filter(function(l){return l.edition===e.number;})[0]||tops[0]||{titles:[],edition:e.number,name:"The ten"};
    var next=tops.filter(function(l){return l!==top;})[0]||null;
    var items=(e.items||[]).filter(function(i){ return D.byId[i.title]; });
    var nights=items.filter(function(i){return i.role==="night";}).slice(0,7).map(function(i,n){ return {day:DAYS[n],titleId:i.title,why:i.note||D.byId[i.title].note}; });
    var pair=items.filter(function(i){return i.role==="double-bill";});
    if(pair.length>1 && D.byId[pair[0].title].year>D.byId[pair[1].title].year) pair.reverse();
    var db=pair.length>1 ? { then:pair[0].title, now:pair[1].title, thenNote:pair[0].note, nowNote:pair[1].note,
      gap:Math.abs(D.byId[pair[1].title].year-D.byId[pair[0].title].year) } : null;
    return { number:e.number, weekOf:e.weekOf, title:e.coverLine, opening:e.openingNote, current:ix===0, threads:e.threads||[],
      nights:nights, doubleBill:db, ten:{ slug:top.slug, name:top.name, intro:top.intro, strap:top.strap||top.name, ids:top.titles.filter(function(s){return D.byId[s];}) },
      nextTen: next ? { slug:next.slug, locked:next.locked, ids:next.titles, publicFrom:next.publicFrom, weekOf:next.weekOf, edition:next.edition } : null };
  });
  /* Sponsored spots must carry a visible label; the engine refuses any that do not. */
  D.sponsored=(cat.sponsored||[]).filter(function(sp){ try{ ENGINE.assertLabelled(sp); return !!D.byId[sp.title]; }catch(e){ return false; } })
    .map(function(sp){ return {titleId:sp.title, partner:sp.partner, line:sp.line, label:sp.label, placement:sp.placement}; });
  return D;
}
function load(){
  return Promise.all([ ENGINE.catalogue(get("region","US")), ENGINE.account.me() ])
    .then(function(res){ ME=res[1]; DATA=adapt(res[0]); });
}

/* ---------- catalogue ---------- */
function title(id){ return DATA.byId[id]; }
function inRegion(){ var r=region(), n=DATA.regions[r].name; return (r==='US'||r==='GB')?'the '+n:n; }
function svcName(k){ return (DATA.services[k]||{name:k}).name; }
function kindLabel(w){ return w.kind==="subscription"?"Included with "+svcName(w.service): w.kind==="free"?"Free with ads": w.kind==="rent"?"Rent"+(w.price?", "+w.price:""): w.kind==="buy"?"Buy"+(w.price?", "+w.price:""):w.kind; }
function ways(t){
  var list=(t.watch&&t.watch[region()])||[], mine=myServices();
  function score(w){ var m=mine.indexOf(w.service)>-1; if(m && (w.kind==="subscription"||w.kind==="free")) return 0; if(w.kind==="free") return 1; if(m) return 2; if(w.kind==="subscription") return 3; if(w.kind==="rent") return 4; return 5; }
  return list.slice().sort(function(a,b){return score(a)-score(b);}).map(function(w){ return Object.assign({mine:mine.indexOf(w.service)>-1 && (w.kind==="subscription"||w.kind==="free")},w); });
}
function onMine(t){ var w=ways(t)[0]; return !!(w && w.mine); }
function meta(t){
  var bits=[t.year, t.type==="series"?"Series":"Film"];
  if(t.runtimeMinutes) bits.push(t.runtimeMinutes+" min"); else if(t.length) bits.push(t.length);
  if(t.countryName) bits.push(t.countryName);
  return bits.join(", ");
}


function rt(t){ if(t.runtimeMinutes){ var h=Math.floor(t.runtimeMinutes/60), m=t.runtimeMinutes%60; return (h?h+"h ":"")+(m?m+"m":""); } return t.length||""; }
function metaDots(t){ return [t.year, t.type==="series"?"Series":"Film", rt(t), t.countryName].filter(Boolean).join(" · "); }

/* ---------- picking and ordering (the "algorithm", kept simple and explainable) ----------
   1. What you can play now on services you pay for comes first.
   2. Then titles that share threads or genres with what you looked at recently.
   3. Hand-ranked things (the ten, the seven nights) are never reordered: no one, including you, changes the ten.
   Guard rails so it never narrows to one lane:
   - Only one row on the home page ("Because you looked at") is shaped by taste; the rest are the same for everyone.
   - No genre fills more than a third of any personal row (spread()).
   - "Something different" shows what the person hasn't been opening.
   - Under You, people can see why, turn suggestions down or off, and reset in one tap. */
function suggestMode(){ return get("suggest","on"); }   /* on | fewer | off */
var BROAD={drama:1,international:1,"prestige-drama":1};
function genres(t){ return t.categories.filter(function(c){ return !BROAD[c]; }); }
function decade(t){ return Math.floor(t.year/10)*10; }
/* Pick n from an ordered list so no genre, country or decade takes more than a third of the row. */
function spread(list, n){
  var cap=Math.max(1,Math.ceil(n/3)), seen={}, out=[], rest=[];
  function keys(t){ return genres(t).map(function(g){return "g:"+g;}).concat(["c:"+t.countryName,"d:"+decade(t)]); }
  list.forEach(function(t){ if(out.length>=n) return;
    var k=keys(t), over=k.some(function(x){ return x.charAt(0)==="g" ? (seen[x]||0)>=cap : (seen[x]||0)>=Math.max(cap, Math.ceil(n/2)); });
    if(over){ rest.push(t); return; }
    k.forEach(function(x){ seen[x]=(seen[x]||0)+1; }); out.push(t); });
  return out.length>=Math.min(n,4) ? out : out.concat(rest).slice(0,n);
}
/* What the person has been leaning toward, for the "why" under You. */
function leanings(){
  var c={}; visited().slice(0,8).forEach(function(id){ var o=title(id); if(o) genres(o).forEach(function(g){ c[g]=(c[g]||0)+1; }); });
  return Object.keys(c).sort(function(a,b){ return c[b]-c[a]; }).slice(0,3);
}
function catName(id){ var c=(DATA.categories||[]).filter(function(x){return x.id===id;})[0]; return c?c.name:id; }
function different(n){
  var lean=leanings(), seenC={}, seenD={};
  visited().slice(0,8).forEach(function(id){ var o=title(id); if(o){ seenC[o.countryName]=1; seenD[decade(o)]=1; } });
  var pool=DATA.titles.filter(function(t){ return ways(t).length && visited().indexOf(t.id)<0 && !genres(t).some(function(g){ return lean.indexOf(g)>-1; }); })
    .map(function(t,i){ return {t:t,s:(seenC[t.countryName]?0:2)+(seenD[decade(t)]?0:1)-affinity(t),i:i}; })
    .sort(function(a,b){ return (b.s-a.s)||(a.i-b.i); }).map(function(x){ return x.t; });
  return spread(pool,n);
}
function affinity(t){
  if(suggestMode()==="off") return 0;
  var v=visited().slice(0,8), s=0;
  v.forEach(function(id,i){ var o=title(id); if(!o||o.id===t.id) return; var w=1-i*0.1;
    t.threads.forEach(function(k){ if(o.threads.indexOf(k)>-1) s+=2*w; });
    t.categories.forEach(function(c){ if(c!=="drama" && o.categories.indexOf(c)>-1) s+=w; });
    if((o.related||[]).indexOf(t.id)>-1) s+=3*w; });
  return suggestMode()==="fewer" ? s*0.4 : s;
}
function rank(list){
  return list.map(function(t,i){ var w=ways(t)[0]; return {t:t,i:i,s:(onMine(t)?10:0)+(w&&w.kind==="free"?2:0)+(w?1:0)+affinity(t)}; })
    .sort(function(a,b){ return (b.s-a.s)||(a.i-b.i); }).map(function(x){ return x.t; });
}

/* ---------- artwork ----------
   Each title is a poster made from its own colour, grain and a light leak, with the title set large. */
function art(t, cls){
  var h=hash(t.id), lx=40+(h%50), ly=6+((h>>3)%34);
  return '<span class="art v'+(h%4)+' '+(cls||"")+'" style="--from:'+t.colour+';--lx:'+lx+'%;--ly:'+ly+'%" aria-hidden="true"><span class="art-title">'+esc(t.title)+'</span></span>';
}
function card(t, opts){
  opts=opts||{};
  var badge = onMine(t) ? '<span class="badge">On yours</span>' : "";
  return '<a class="card'+(opts.wide?" wide":"")+'" href="#/t/'+t.id+'"'+(opts.list?' data-list="'+opts.list+'"':'')+' aria-label="'+(opts.no?"Number "+opts.no+": ":"")+esc(t.title)+', '+t.year+(onMine(t)?", on your services":"")+'">'+
    art(t)+badge+(opts.no?'<span class="card-rank" aria-hidden="true">No. '+opts.no+'</span>':'')+(opts.label?'<span class="card-label'+(opts.hot?" hot":"")+'">'+esc(opts.label)+'</span>':'')+'</a>';
}
function rail(titleHtml, items, opts){
  opts=opts||{};
  if(!items.length) return "";
  return '<section class="row'+(opts.cls?" "+opts.cls:"")+'"><div class="row-head"><h2>'+titleHtml+'</h2>'+(opts.action||"")+'</div>'+
    '<div class="rail" role="list">'+items.map(function(x){ return '<div role="listitem">'+x+'</div>'; }).join("")+'</div></section>';
}

/* The Watch action: one button, the best way for you, always in the same place. */
function watchBtn(t, where, big){
  var w=ways(t)[0];
  if(!w) return '<button class="btn'+(big?" big":"")+' btn-ghost" data-alert="'+t.id+'" type="button">'+icon("bell")+'Tell me when it streams</button>';
  return '<a class="btn'+(big?" big":"")+'" href="'+esc(w.url)+'" target="_blank" rel="noopener" data-out="'+t.id+'" data-svc="'+w.service+'" data-where="'+(where||"")+'">'+icon("play")+esc(cta("watch.button","Watch on {service}",{service:svcName(w.service)}))+'</a>';
}
function watchCap(t){ var w=ways(t)[0]; if(!w) return "Not streaming in "+inRegion()+" yet"; return w.mine?"On your "+svcName(w.service):kindLabel(w); }
var ICONS={
  play:'<path d="M14 4h6v6h-2V7.4l-7.3 7.3-1.4-1.4L16.6 6H14zM5 6h6v2H6v10h10v-5h2v7H4V6z"/>',
  bell:'<path d="M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5-6.7V3.5a2 2 0 1 0-4 0v.8A7 7 0 0 0 5 11v5l-2 2v1h18v-1z"/>',
  share:'<path d="M18 16a3 3 0 0 0-2.4 1.2L8.9 13.7a3 3 0 0 0 0-1.4l6.7-3.5A3 3 0 1 0 15 7l-6.7 3.5a3 3 0 1 0 0 3l6.7 3.5A3 3 0 1 0 18 16z"/>',
  home:'<path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3z"/>',
  ten:'<path d="M4 4h4v16H4zm6 6h4v10h-4zm6-4h4v14h-4z"/>',
  search:'<path d="M10 3a7 7 0 1 0 4.2 12.6l5.1 5.1 1.4-1.4-5.1-5.1A7 7 0 0 0 10 3zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z"/>',
  you:'<path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z"/>',
  lock:'<path d="M17 9h-1V7a4 4 0 1 0-8 0v2H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zm-7-2a2 2 0 1 1 4 0v2h-4z"/>',
  chev:'<path d="m9 6 6 6-6 6-1.4-1.4L12.2 12 7.6 7.4z"/>',
  plus:'<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>',
  check:'<path d="m9.5 16.2-4.2-4.2-1.4 1.4 5.6 5.6 11-11-1.4-1.4z"/>',
  cal:'<path d="M7 2h2v2h6V2h2v2h3v17H4V4h3zm-1 7v10h12V9z"/>'
};
function icon(n){ return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">'+ICONS[n]+'</svg>'; }

/* Sponsored spots always carry the label; it is added here, not by whoever writes the copy. */
function sponsoredSpot(){
  var s=(DATA.sponsored||[]).filter(function(x){return x.placement==="home";})[0];
  if(!s) return "";
  var t=title(s.titleId);
  return '<section class="row"><aside class="promo" aria-label="'+esc(s.label)+': '+esc(s.partner)+'">'+card(t)+
    '<div><span class="tag-sponsored">'+esc(s.label)+'</span><h3>'+esc(t.title)+'</h3><p>'+esc(s.line)+'</p>'+watchBtn(t,"sponsored")+'<small>Paid for by '+esc(s.partner)+'. Never in the ten.</small></div></aside></section>';
}

/* ---------- pages ---------- */
function current(){ return DATA.editions.filter(function(e){return e.current;})[0]; }
function todayIdx(){ return (new Date().getDay()+6)%7; }

function pageHome(){
  var e=current(), ti=0, mine=myServices();
  var playable=DATA.titles.filter(function(x){ return ways(x).length; });
  var forYou=spread(rank(mine.length ? playable.filter(onMine) : playable), 12);
  var v=visited().filter(function(id){return title(id);}), mode=suggestMode();
  var because = (v.length && mode!=="off") ? spread(rank(DATA.titles.filter(function(x){ return v.indexOf(x.id)<0 && affinity(x)>0; })), mode==="fewer"?5:9) : [];
  var other = (v.length>=2 && mode!=="off") ? different(9) : [];
  /* The wide shelf: the same for everyone, mixing countries, decades and genres. */
  var wide = (function(){ var by={}, out=[];
    playable.slice().sort(function(a,b){ return (a.countryName==="United States")-(b.countryName==="United States") || a.year-b.year; })
      .forEach(function(t){ var k=t.countryName+decade(t); if(!by[k]){ by[k]=1; out.push(t); } });
    return spread(out,12); })();
  var db=e.doubleBill, p=prices();

  /* The stage: the week's seven nights, one at a time, like a projector changing reels. */
  var stage='<section class="stage" id="stage" aria-roledescription="carousel" aria-label="This week’s edition">'+
    '<p class="stage-line">Global Black film and TV, chosen for prestige</p>'+
    '<div class="stage-in">'+
      '<div class="stage-frames">'+e.nights.map(function(n,i){ var t=title(n.titleId);
        return '<a class="slide'+(i===ti?" on":"")+'" href="#/t/'+t.id+'" data-slide="'+i+'" tabindex="'+(i===ti?0:-1)+'" aria-label="'+esc(t.title)+'">'+art(t,"drift")+'</a>'; }).join("")+
        '<button class="nudge prev" type="button" data-step="-1" aria-label="Previous film">'+icon("chev")+'</button><button class="nudge next" type="button" data-step="1" aria-label="Next film">'+icon("chev")+'</button>'+
      '</div>'+
      (SWIPED?'':'<p class="swipe-hint" id="swipeHint"><span aria-hidden="true">'+icon("chev")+'</span>'+(window.matchMedia&&matchMedia("(hover:hover)").matches?"Use the arrows to see more":"Swipe to see more")+'<span aria-hidden="true">'+icon("chev")+'</span></p>')+
      '<div class="stage-text">'+
        '<div class="days dots" role="tablist" aria-label="Featured this week">'+e.nights.map(function(n,i){
          return '<button type="button" role="tab" class="day'+(i===ti?" on":"")+'" data-day="'+i+'" aria-selected="'+(i===ti)+'" aria-label="'+esc(title(n.titleId).title)+', '+(i+1)+' of '+e.nights.length+'"><span class="fill"></span></button>'; }).join("")+'</div>'+
        '<div id="stageCopy"></div>'+
      '</div>'+
    '</div>'+
    '<p class="stage-ed">Featured this week</p>'+
  '</section>';

  var threads='<section class="row"><div class="row-head"><h2>Follow a thread</h2></div><div class="rail" role="list">'+
    Object.keys(DATA.threads).map(function(k){
      var ts=rank(DATA.titles.filter(function(x){ return x.threads.indexOf(k)>-1; })).slice(0,3);
      return '<div role="listitem"><a class="thread" href="#/browse?thread='+k+'"><span class="fan">'+ts.map(function(t,j){ return '<span class="fan-'+j+'">'+art(t)+'</span>'; }).join("")+'</span><b>'+esc(DATA.threads[k].name)+'</b></a></div>';
    }).join("")+'</div></section>';

  var w=week(), tn=w[todayIdx()]&&title(w[todayIdx()]);
  var youStrip='<section class="row you-row"><a class="you-strip" href="#/me">'+
    '<span class="you-thumbs" aria-hidden="true">'+DAYS.map(function(d,i){ var x=w[i]&&title(w[i]); return '<span class="yt'+(i===todayIdx()?" now":"")+'">'+(x?art(x,"thumb"):'')+'</span>'; }).join("")+'</span>'+
    '<span class="you-text"><b>Your week</b><small>'+(tn?'Tonight: '+esc(tn.title):'Plan a film for each night')+'</small></span>'+icon("chev")+'</a></section>';
  main.innerHTML=stage+youStrip+
  rail(mine.length?"On your services":"Popular now", forYou.map(function(x){ return card(x); }),
    {action: mine.length?'':'<button class="chip" type="button" data-open-services>Pick your services</button>'})+
  '<section class="row ten-row"><div class="row-head"><h2>The ten</h2><a class="row-link" href="#/ten">All ten '+icon("chev")+'</a></div>'+
    '<div class="rail" role="list">'+e.ten.ids.map(function(id,i){ return '<div role="listitem">'+card(title(id),{list:e.ten.slug,no:i+1})+'</div>'; }).join("")+'</div></section>'+
  '<p class="whisper">Picked by hand, from Lagos and London to New York and Los Angeles. You choose what to watch. <a href="#/about">How we pick</a></p>'+
  (db ? '<section class="row duo-row"><div class="row-head"><h2>Double bill</h2></div><div class="duo">'+
      card(title(db.then),{label:String(title(db.then).year)})+'<span class="duo-gap" aria-label="'+db.gap+' years apart"><i>'+db.gap+'</i><small>years apart</small></span>'+card(title(db.now),{label:String(title(db.now).year)})+'</div></section>' : "")+
  threads+
  (v.length ? rail("You’ve been here", v.slice(0,12).map(function(id){ return card(title(id)); })) : "")+
  (because.length ? rail("Because you looked at "+esc(title(v[0]).title), because.map(function(x){ return card(x); }), {action:'<a class="row-link" href="#/me?why">Why '+icon("chev")+'</a>'}) : "")+
  (other.length ? rail("Something different", other.map(function(x){ return card(x); })) : "")+
  rail("Far and wide", wide.map(function(x){ return card(x,{label:x.countryName+" · "+x.year}); }))+
  sponsoredSpot()+
  '<section class="row"><div class="row-head"><h2>Browse by genre</h2></div><nav class="chip-row" aria-label="Genres">'+DATA.categories.map(function(c){ return '<a class="chip" href="#/browse?genre='+c.id+'">'+esc(c.name)+'</a>'; }).join("")+'</nav></section>'+
  DATA.lists.filter(function(l){ return !(l.locked && !member()); }).map(function(l){
    return rail(esc(l.name), l.titles.map(title).filter(Boolean).map(function(x){ return card(x,{list:l.slug}); }));
  }).join("")+
  (!member() && p ? '<section class="row"><a class="join-strip" href="#/member"><span><b>Get told when it lands on yours</b><small>'+esc(p.monthly.label)+'. Browsing stays free.</small></span><span class="btn small">Join</span></a></section>' : "");

  startStage(e, ti);
}

/* ---------- motion ---------- */
var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
var stageTimer=null;
/* The swipe hint shows on every visit and fades after that visit's first swipe or tap. */
var SWIPED=false;
function startStage(e, start){
  clearInterval(stageTimer);
  var st=$("#stage"); if(!st) return;
  var cur=start, DUR=7000, paused=false;
  function learned(){ if(!SWIPED){ SWIPED=true; var h=$("#swipeHint"); if(h){ h.classList.add("gone"); setTimeout(function(){ if(h.parentNode) h.parentNode.removeChild(h); },600); } st.classList.remove("teach"); } }
  function show(i, user){
    cur=(i+7)%7; var n=e.nights[cur], t=title(n.titleId);
    st.style.setProperty("--from", t.colour);
    st.querySelectorAll(".slide").forEach(function(s,j){ s.classList.toggle("on", j===cur); s.classList.toggle("peek-prev", j===(cur+6)%7); s.classList.toggle("peek-next", j===(cur+1)%7); s.tabIndex = j===cur?0:-1; });
    st.querySelectorAll(".day").forEach(function(d,j){ d.classList.toggle("on", j===cur); d.setAttribute("aria-selected", String(j===cur)); d.classList.remove("run"); });
    var c=$("#stageCopy");
    c.classList.remove("in"); void c.offsetWidth;
    c.innerHTML='<h1>'+esc(t.title)+'</h1><p class="hero-meta">'+esc(t.year+", "+(t.type==="series"?"series":"film")+(rt(t)?", "+rt(t):"")+", "+t.countryName)+'</p>'+
      '<div class="hero-acts">'+watchBtn(t,"stage",true)+'<a class="btn btn-line big" href="#/t/'+t.id+'">More</a></div>'+weekBtn(t)+'<p class="hero-cap">'+esc(watchCap(t))+'</p>';
    c.classList.add("in");
    if(!REDUCED && !paused){ var d=st.querySelectorAll(".day")[cur]; void d.offsetWidth; d.classList.add("run"); }
    if(user){ restart(); learned(); }
  }
  st.querySelectorAll(".nudge").forEach(function(b){ b.addEventListener("click",function(ev){ ev.preventDefault(); show(cur+(+b.dataset.step),true); }); });
  /* first visit: the poster leans aside once, to show there is more behind it */
  if(!SWIPED && !REDUCED){ setTimeout(function(){ if(document.body.contains(st)) st.classList.add("teach"); },1600); }
  function restart(){ clearInterval(stageTimer); if(REDUCED||paused) return; stageTimer=setInterval(function(){ if(!document.hidden && document.body.contains(st)) show(cur+1); else if(!document.body.contains(st)) clearInterval(stageTimer); }, DUR); }
  st.querySelectorAll(".day").forEach(function(d){ d.addEventListener("click",function(){ show(+d.dataset.day,true); }); });
  st.addEventListener("keydown",function(ev){ if(ev.target.closest(".days")&&(ev.key==="ArrowRight"||ev.key==="ArrowLeft")){ show(cur+(ev.key==="ArrowRight"?1:-1),true); st.querySelectorAll(".day")[cur].focus(); } });
  function pause(on){ paused=on; st.classList.toggle("paused",on); if(on){ clearInterval(stageTimer); st.querySelectorAll(".day").forEach(function(d){d.classList.remove("run");}); } else show(cur,true); }
  st.addEventListener("pointerenter",function(ev){ if(ev.pointerType==="mouse") pause(true); });
  st.addEventListener("pointerleave",function(ev){ if(ev.pointerType==="mouse") pause(false); });
  st.addEventListener("focusin",function(){ pause(true); });
  st.addEventListener("focusout",function(ev){ if(!st.contains(ev.relatedTarget)) pause(false); });
  /* Swipe between nights: the poster follows the finger, then the next night slides in.
     Only clearly sideways drags count, so scrolling the page up and down still works. */
  var fr=st.querySelector(".stage-frames"), drag=null, eat=false;
  function onSlide(){ return st.querySelector(".slide.on"); }
  fr.addEventListener("pointerdown",function(ev){ if(ev.pointerType==="mouse") return; drag={x:ev.clientX,y:ev.clientY,id:ev.pointerId,on:null,dx:0}; });
  fr.addEventListener("pointermove",function(ev){
    if(!drag||ev.pointerId!==drag.id) return;
    var dx=ev.clientX-drag.x, dy=ev.clientY-drag.y;
    if(drag.on===null){ if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.2){ drag.on=true; try{ fr.setPointerCapture(ev.pointerId); }catch(e){} st.classList.add("dragging"); clearInterval(stageTimer); } else if(Math.abs(dy)>10){ drag=null; return; } else return; }
    drag.dx=dx; var sl=onSlide(); if(sl){ sl.style.translate=(dx*0.7)+"px 0"; sl.style.rotate=(dx*0.02)+"deg"; }
  });
  function endDrag(ev){
    if(!drag) return; var d=drag; drag=null; st.classList.remove("dragging");
    var sl=onSlide(); if(sl){ sl.style.translate=""; sl.style.rotate=""; }
    if(d.on){ eat=true; setTimeout(function(){ eat=false; },350); if(Math.abs(d.dx)>45) show(cur+(d.dx<0?1:-1),true); else restart(); }
  }
  fr.addEventListener("pointerup",endDrag); fr.addEventListener("pointercancel",endDrag);
  fr.addEventListener("click",function(ev){ if(eat){ ev.preventDefault(); ev.stopPropagation(); } },true);
  show(cur); restart();
}
/* The room dims as you scroll past the stage: the lights going down. */
function onScrollDim(){ var st=$("#stage"); if(!st) return; var r=st.getBoundingClientRect(); var k=Math.min(1,Math.max(0,-r.top/(r.height*0.8))); st.style.setProperty("--dim",k.toFixed(3)); }
window.addEventListener("scroll",function(){ if(!onScrollDim._q){ onScrollDim._q=true; requestAnimationFrame(function(){ onScrollDim._q=false; onScrollDim(); }); } },{passive:true});
/* Posters lean toward the pointer, and the light inside them follows. */
if(!REDUCED && window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches){
  document.addEventListener("pointermove",function(ev){
    var c=ev.target.closest&&ev.target.closest(".card,.slide.on,.t-poster"); if(!c) return;
    var r=c.getBoundingClientRect(), px=(ev.clientX-r.left)/r.width, py=(ev.clientY-r.top)/r.height;
    c.style.setProperty("--rx",((0.5-py)*7).toFixed(2)+"deg"); c.style.setProperty("--ry",((px-0.5)*9).toFixed(2)+"deg");
    var a=c.classList.contains("art")?c:c.querySelector(".art"); if(a){ a.style.setProperty("--lx",(px*100).toFixed(0)+"%"); a.style.setProperty("--ly",(py*60).toFixed(0)+"%"); }
  });
  document.addEventListener("pointerout",function(ev){ var c=ev.target.closest&&ev.target.closest(".card,.slide.on,.t-poster"); if(c && !c.contains(ev.relatedTarget)){ c.style.removeProperty("--rx"); c.style.removeProperty("--ry"); } });
}

function pageTen(){
  var e=current(), n=e.nextTen;
  var rows=e.ten.ids.map(function(id,i){ var t=title(id);
    return '<li><span class="rank-tag" aria-hidden="true">No. '+(i+1)+'</span><a class="ten-link" href="#/t/'+t.id+'" data-list="'+e.ten.slug+'">'+art(t,"thumb")+'<span><b>'+esc(t.title)+'</b><small>'+esc(t.year+" · "+watchCap(t))+'</small></span></a>'+watchBtn(t,"ten")+'</li>'; }).join("");
  var next="";
  if(n){
    var ids=(n.ids||[]).filter(function(s){return DATA.byId[s];});
    if(n.locked && !member()) next='<a class="locked" href="#/member">'+icon("lock")+'<span><b>Next week’s ten</b><small>Members see it first</small></span>'+icon("chev")+'</a>';
    else if(ids.length) next=rail("Next week’s ten", ids.map(function(id,i){ return card(title(id),{label:String(i+1)}); }));
  }
  main.innerHTML='<section class="page-head"><div><h1>The ten</h1><p>Edition '+e.number+' · Ranked by hand, never paid for</p></div>'+
    '<button class="btn btn-ghost" type="button" data-share-ten>'+icon("share")+'Share</button></section>'+
    '<ol class="ten-list">'+rows+'</ol>'+next;
  track("list_view",{list_id:e.ten.slug});
}
/* ---------- sharing the ten ----------
   A 1080x1350 picture (a phone-story and group-chat shape), drawn in the browser. The sheet shows the picture
   first, so it works even where downloads are blocked: on a phone, press and hold it to save. */
function tenPicture(e){
  return (document.fonts && document.fonts.load ? Promise.all([document.fonts.load("42px Gloock"),document.fonts.load("28px 'Atkinson Hyperlegible'")]).catch(function(){}) : Promise.resolve()).then(function(){
    var W=1080, H=1350, c=document.createElement("canvas"); c.width=W; c.height=H;
    var x=c.getContext("2d");
    x.fillStyle="#F2D8DE"; x.fillRect(0,0,W,H);
    var g=x.createRadialGradient(W*.82,H*.12,10,W*.82,H*.12,700); g.addColorStop(0,"rgba(224,67,94,.55)"); g.addColorStop(1,"rgba(224,67,94,0)"); x.fillStyle=g; x.fillRect(0,0,W,H);
    var g2=x.createRadialGradient(W*.1,H*.95,10,W*.1,H*.95,600); g2.addColorStop(0,"rgba(183,163,218,.7)"); g2.addColorStop(1,"rgba(183,163,218,0)"); x.fillStyle=g2; x.fillRect(0,0,W,H);
    var seed=e.number*9973; function rnd(){ seed=(seed*16807)%2147483647; return seed/2147483647; }
    for(var i=0;i<26000;i++){ x.fillStyle="rgba(42,21,49,"+(rnd()*.07)+")"; x.fillRect(rnd()*W,rnd()*H,1.6,1.6); }
    x.fillStyle="#2A1531"; x.font="64px Gloock, Georgia, serif"; x.fillText(NAME,80,140);
    x.font="30px 'Atkinson Hyperlegible', sans-serif"; x.fillText("The ten, edition "+e.number+", week of "+fmtDate(e.weekOf,true),80,196);
    x.font="50px Gloock, Georgia, serif"; var y=wrap(x,e.ten.strap,80,290,920,58)+96;
    var ids=e.ten.ids.slice(0,10), step=Math.min(80,(H-170-y)/Math.max(ids.length,1));
    ids.forEach(function(id,i){ var t=title(id), w=ways(t)[0];
      x.fillStyle=t.colour||"#5a2a4a"; x.fillRect(80,y-40,10,50);
      x.fillStyle="#2A1531"; x.font="italic 28px Gloock, Georgia, serif"; x.fillStyle="#9A2F48"; x.fillText("No. "+(i+1),108,y); x.fillStyle="#2A1531";
      x.font="40px Gloock, Georgia, serif"; var name=fit(x,t.title,560); x.fillText(name,212,y); var tw=x.measureText(name).width;
      x.font="26px 'Atkinson Hyperlegible', sans-serif"; x.fillStyle="#5B4163"; x.fillText(String(t.year),212+tw+16,y);
      if(w){ x.textAlign="right"; x.fillText(fit(x,svcName(w.service),200),1000,y); x.textAlign="left"; }
      x.fillStyle="#2A1531"; y+=step;
    });
    x.fillStyle="#2A1531"; x.fillRect(80,H-132,920,2);
    x.font="28px 'Atkinson Hyperlegible', sans-serif"; x.fillStyle="#5B4163"; x.fillText("Ranked by hand. Never paid for. Where to watch in "+inRegion()+".",80,H-82);
    return c;
  });
}
function fit(x,text,max){ if(x.measureText(text).width<=max) return text; while(text.length>1 && x.measureText(text+"…").width>max) text=text.slice(0,-1); return text.replace(/\s+$/,"")+"…"; }
function fileName(e){ return NAME.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z]+/g,"-")+"-the-ten-"+e.number+".png"; }
function tenLink(){ return location.href.split("#")[0]+"#/ten"; }
function shareTen(){
  var e=current(), d=$("#shareSheet");
  d.innerHTML='<div class="sheet-in"><h2 id="shareTitle">Share the ten</h2><p class="quiet" id="shareHint">Drawing the picture…</p><div class="share-pic" id="sharePic"></div>'+
    '<div class="share-acts"><button class="btn" type="button" id="shareNative" hidden>Share picture</button><a class="btn" id="shareSave" download="'+esc(fileName(e))+'" href="#" aria-disabled="true">Save picture</a><button class="btn btn-ghost" type="button" id="shareCopy">Copy link to the ten</button></div>'+
    '<form method="dialog" class="sheet-acts"><button class="linkish" type="submit">Close</button></form></div>';
  if(!d.open){ try{ d.showModal(); }catch(err){ d.setAttribute("open",""); } }
  $("#shareCopy",d).addEventListener("click",function(){ var link=tenLink();
    (navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(link):Promise.reject()).then(function(){ toast("Link copied."); },function(){ prompt("Copy this link", link); }); });
  tenPicture(e).then(function(c){
    var url=c.toDataURL("image/png");
    $("#sharePic",d).innerHTML='<img src="'+url+'" alt="The ten for edition '+e.number+': '+esc(e.ten.ids.map(function(id){return title(id).title;}).join(", "))+'" width="1080" height="1350">';
    $("#shareHint",d).textContent="On a phone, press and hold the picture to save it. On a computer, use Save picture.";
    var save=$("#shareSave",d); save.href=url; save.removeAttribute("aria-disabled");
    save.addEventListener("click",function(){ setTimeout(function(){ toast("Saved. Look in your downloads."); },300); });
    if(c.toBlob) c.toBlob(function(blob){
      if(!blob || !window.File || !navigator.canShare) return;
      var file=new File([blob],fileName(e),{type:"image/png"});
      if(!navigator.canShare({files:[file]})) return;
      var b=$("#shareNative",d); b.hidden=false;
      b.addEventListener("click",function(){ navigator.share({files:[file],title:NAME+": the ten",text:e.ten.strap+". "+tenLink()}).catch(function(){}); });
    },"image/png");
  }).catch(function(){ $("#shareHint",d).textContent="The picture couldn't be drawn here. The link still works."; });
}
function shareTitle(t){
  var link=location.href.split("#")[0]+"#/t/"+t.id, text=t.title+" ("+t.year+"), and where to watch it.";
  if(navigator.share){ navigator.share({title:t.title,text:text,url:link}).catch(function(){}); return; }
  (navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(link):Promise.reject()).then(function(){ toast("Link copied."); },function(){ prompt("Copy this link", link); });
}

/* ---------- wrong link? ----------
   Sent with engine.reportLink (format 1.1). The page also remembers it here so it can show the report was received. */
function reports(){ return get("reports",[]); }
function reported(id){ return reports().filter(function(r){return r.title===id;}); }
function openWrong(id, svc){
  var t=title(id), d=$("#wrongSheet"), w=ways(t);
  var opts=w.map(function(x){ return '<option value="'+x.service+'"'+(x.service===svc?" selected":"")+'>'+esc(svcName(x.service))+'</option>'; }).join("")+'<option value="elsewhere"'+(!w.length||svc==="elsewhere"?" selected":"")+'>'+(w.length?"Somewhere else":"It is streaming here")+'</option>';
  var probs=[["broken","The link doesn't open"],["wrong_title","It opens a different title"],["not_on_service","It isn't on that service any more"],["other","Something else"]];
  d.innerHTML='<form method="dialog" class="sheet-in" id="wrongForm"><h2 id="wrongTitle">Wrong link?</h2><p>Tell us what\'s off with <b>'+esc(t.title)+'</b> in '+esc(inRegion())+'. We check every report by hand.</p>'+
    '<div class="field"><label for="wrongSvc">Which service</label><select id="wrongSvc">'+opts+'</select></div>'+
    '<fieldset class="field wrong-probs"><legend>What\'s wrong</legend>'+probs.map(function(p,i){ return '<label><input type="radio" name="prob" value="'+p[0]+'"'+(i===(w.length?0:3)?" checked":"")+'> '+p[1]+'</label>'; }).join("")+'</fieldset>'+
    '<div class="field"><label for="wrongNote">Anything else? (optional)</label><textarea id="wrongNote" rows="2" maxlength="280" placeholder="'+(w.length?"For example, it opens a different film":"For example, it is on Netflix now")+'"></textarea></div>'+
    '<div class="sheet-acts"><button class="linkish" value="cancel" type="submit">Cancel</button><button class="btn" value="send" type="submit">Send report</button></div></form>';
  d.addEventListener("close",function onClose(){ d.removeEventListener("close",onClose);
    if(d.returnValue!=="send") return;
    var r={title:t.id, service:$("#wrongSvc",d).value, problem:(d.querySelector("input[name=prob]:checked")||{}).value||"other", note:$("#wrongNote",d).value.trim().slice(0,280), region:region(), at:new Date().toISOString()};
    put("reports",[r].concat(reports()).slice(0,100));
    try{ ENGINE.reportLink(r.title, r.service==="elsewhere"?null:r.service, r.problem, r.note||null, r.region); }catch(e){}
    toast("Thanks. We'll check "+t.title+" within a day."); route(); });
  d.returnValue="";
  if(!d.open){ try{ d.showModal(); }catch(e){ d.setAttribute("open",""); } }
}

function wrap(x,text,X,Y,max,lh){ var words=text.split(" "),line=""; words.forEach(function(w){ var test=line?line+" "+w:w; if(x.measureText(test).width>max&&line){ x.fillText(line,X,Y); Y+=lh; line=w; } else line=test; }); x.fillText(line,X,Y); return Y; }

function pageTitle(id){
  var t=title(id);
  if(!t){ main.innerHTML='<section class="narrow"><h1>Not found</h1><p>It may have been renamed.</p><a class="btn" href="#/browse">Search</a></section>'; return; }
  var w=ways(t), rep=reported(t.id), onM=onMine(t);
  var kin=DATA.titles.filter(function(o){ if(o.id===t.id) return false;
    return o.threads.some(function(k){return t.threads.indexOf(k)>-1;}) || o.categories.filter(function(c){return t.categories.indexOf(c)>-1 && c!=="drama";}).length || (t.related||[]).indexOf(o.id)>-1; });
  kin.sort(function(a,b){ return Math.abs(a.year-t.year)-Math.abs(b.year-t.year); });
  var past=kin.filter(function(o){return o.year<t.year;}).slice(0,10), next=kin.filter(function(o){return o.year>=t.year;}).slice(0,10);
  var waysHtml = w.length ? '<ul class="ways">'+w.map(function(x){
      return '<li><span><b>'+esc(svcName(x.service))+'</b>'+(x.mine?' <span class="badge inline">Yours</span>':'')+'<small>'+esc(kindLabel(x))+'</small></span>'+
        '<a class="btn small btn-ghost" href="'+esc(x.url)+'" target="_blank" rel="noopener" data-out="'+t.id+'" data-svc="'+x.service+'" data-where="ways">Open</a>'+
        '<button class="linkish wrong-one" type="button" data-wrong="'+t.id+'" data-svc="'+x.service+'" aria-label="Wrong link for '+esc(svcName(x.service))+'? Tell us">Wrong link?</button></li>'; }).join("")+'</ul>'
    : '<p class="soft">Not streaming in '+esc(inRegion())+' right now.</p>';
  var credits=[(t.directors&&t.directors.length?'<p><b>Directed by</b> '+esc(t.directors.join(", "))+'</p>':''),(t.creators&&t.creators.length?'<p><b>Created by</b> '+esc(t.creators.join(", "))+'</p>':''),(t.cast&&t.cast.length?'<p><b>With</b> '+esc(t.cast.join(", "))+'</p>':'')].join("");
  main.innerHTML=
  '<article class="t-hero" style="--from:'+t.colour+'">'+art(t,"t-backdrop")+
    '<div class="t-in">'+art(t,"t-poster vt")+
    '<div class="t-body">'+
      '<h1>'+esc(t.title)+'</h1>'+(t.originalTitle&&t.originalTitle!==t.title?'<p class="orig"><i lang="und">'+esc(t.originalTitle)+'</i></p>':'')+
      '<p class="hero-meta">'+esc(metaDots(t))+'</p>'+
      '<ul class="chips" aria-label="Why it is here">'+t.qualifies.map(function(q){return '<li>'+esc(q)+'</li>';}).join("")+(t.sponsored?'<li class="tag-sponsored">Sponsored</li>':'')+'</ul>'+
      '<div class="t-watch">'+watchBtn(t,"title",true)+'<p class="hero-cap">'+esc(watchCap(t))+'</p></div>'+
      '<div class="t-acts">'+
        (w.length&&!onM?'<button class="icon-btn" type="button" data-alert="'+t.id+'">'+icon("bell")+'<span>Alert me</span></button>':'')+
        '<button class="icon-btn" type="button" data-week="'+t.id+'">'+icon(inWeek(t.id)>-1?"check":"plus")+'<span>'+(inWeek(t.id)>-1?esc(DAYS[inWeek(t.id)].slice(0,3)):"My week")+'</span></button>'+
        '<button class="icon-btn" type="button" data-share="'+t.id+'">'+icon("share")+'<span>Share</span></button>'+
      '</div>'+
      '<p class="t-hook">'+esc(t.hook)+'</p>'+
      '<details class="more"><summary>About</summary><p>'+esc(t.note)+'</p>'+(t.whyHere?'<p class="soft">'+esc(t.whyHere)+'</p>':'')+credits+'</details>'+
    '</div></div></article>'+
  '<section class="block"><h2 class="h-small">Where to watch in '+esc(inRegion())+'</h2>'+waysHtml+
    (rep.length?'<p class="reported" role="status">Reported '+fmtDate(rep[0].at.slice(0,10))+'. We’re checking it.</p>':'')+
    (w.length?'':'<button class="linkish soft" type="button" data-wrong="'+t.id+'">Seen it streaming here? Tell us</button>')+'</section>'+
  rail("Its past lives", past.map(function(o){ return card(o); }))+
  rail("Its next lives", next.map(function(o){ return card(o); }));
  if(visited()[0]!==t.id) put("visited",[t.id].concat(visited().filter(function(x){return x!==t.id;})).slice(0,200));
}

function pageBrowse(params){
  var q=params.get("q")||"", thread=params.get("thread")||"", genre=params.get("genre")||"", mineOnly=params.get("mine")==="1", listSlug=params.get("list")||"";
  var list=DATA.lists.filter(function(l){return l.slug===listSlug && !(l.locked&&!member());})[0];
  var filtering=!!(q||thread||genre||mineOnly||list);
  var chips='<button type="button" class="chip" data-f="mine" data-v="1" aria-pressed="'+mineOnly+'">On my services</button>'+
    DATA.categories.map(function(c){return '<button type="button" class="chip" data-f="genre" data-v="'+c.id+'" aria-pressed="'+(genre===c.id)+'">'+esc(c.name)+'</button>';}).join("")+
    Object.keys(DATA.threads).map(function(k){return '<button type="button" class="chip" data-f="thread" data-v="'+k+'" aria-pressed="'+(thread===k)+'">'+esc(DATA.threads[k].name)+'</button>';}).join("");
  main.innerHTML='<section class="search-top"><form class="find-bar" role="search" id="findForm"><label class="vh" for="q">Search titles, directors, actors</label>'+icon("search")+
    '<input id="q" name="q" type="search" placeholder="Titles, directors, actors" value="'+esc(q)+'" autocomplete="off" enterkeyhint="search"></form>'+
    '<div class="chip-row" role="group" aria-label="Filters">'+chips+'</div></section><div id="results"></div>';
  var R=$("#results");
  if(!filtering){
    R.innerHTML='<section class="block"><h2 class="h-small">Browse</h2><ul class="tiles">'+DATA.categories.map(function(c,i){
        var any=DATA.titles.filter(function(t){return t.categories.indexOf(c.id)>-1;})[0];
        return '<li><a class="tile" href="#/browse?genre='+c.id+'" style="--from:'+(any?any.colour:"#5a2a4a")+'">'+esc(c.name)+'</a></li>'; }).join("")+'</ul></section>';
  } else {
    var ql=q.trim().toLowerCase();
    var res=DATA.titles.filter(function(t){
      if(list && list.titles.indexOf(t.id)<0) return false;
      if(thread && t.threads.indexOf(thread)<0) return false;
      if(genre && t.categories.indexOf(genre)<0) return false;
      if(mineOnly && !onMine(t)) return false;
      if(ql){ var hay=(t.title+" "+(t.originalTitle||"")+" "+(t.directors||[]).join(" ")+" "+(t.cast||[]).join(" ")+" "+t.year).toLowerCase(); if(hay.indexOf(ql)<0) return false; }
      return true;
    });
    res = list ? res.sort(function(a,b){ return list.titles.indexOf(a.id)-list.titles.indexOf(b.id); }) : rank(res);
    if(ql) track("search",{query:q,result_count:res.length});
    if(list) track("list_view",{list_id:list.slug});
    var head = list ? esc(list.name) : thread ? esc(DATA.threads[thread].name) : genre ? esc(DATA.categories.filter(function(c){return c.id===genre;})[0].name) : ql ? "Results" : "On your services";
    R.innerHTML='<section class="block"><h2 class="h-small">'+head+' <span class="soft">'+res.length+'</span></h2>'+(res.length ? '<div class="grid">'+res.map(function(t){ return card(t,{list:list&&list.slug}); }).join("")+'</div>'
      : '<p class="soft">Nothing matches. Try fewer filters.</p><a class="btn btn-ghost" href="#/browse">Clear</a>')+'</section>';
  }
  $("#findForm").addEventListener("submit",function(ev){ ev.preventDefault(); $("#q").blur(); setParam("q",$("#q").value.trim()); });
  main.querySelectorAll("[data-f]").forEach(function(b){ b.addEventListener("click",function(){ var f=b.dataset.f, v=b.dataset.v; setParam(f, params.get(f)===v?"":v); }); });
}
function setParam(k,v){ var p=new URLSearchParams((location.hash.split("?")[1])||""); if(v) p.set(k,v); else p.delete(k); var s=p.toString(); location.hash="#/browse"+(s?"?"+s:""); }

function pageMe(){
  var m=member(), p=prices(), mine=myServices(), v=visited().filter(function(id){return title(id);});
  var waiting=alerts().filter(function(id){return title(id);});
  main.innerHTML='<section class="page-head"><div><h1>You</h1><p>'+esc(DATA.regions[region()].name)+'</p></div></section>'+
    myWeekBlock()+
    '<section class="block"><div class="row-head"><h2 class="h-small">Your services</h2><button class="chip" type="button" data-open-services>Edit</button></div>'+
      (mine.length?'<ul class="chips">'+mine.map(function(k){return '<li>'+esc(svcName(k))+'</li>';}).join("")+'</ul>':'<p class="soft">None chosen. Pick yours and we’ll put what you can play first.</p>')+'</section>'+
    '<section class="block">'+(m
      ? '<div class="row-head"><h2 class="h-small">Membership</h2><a class="chip" href="#/member">Manage</a></div><p class="soft">'+esc(m.membership.plan==="yearly"?"Yearly":"Monthly")+(m.membership.renews?', renews '+fmtDate(m.membership.renews,true):'')+'</p>'
      : p ? '<a class="join-strip" href="#/member"><span><b>Get told when it lands on yours</b><small>'+esc(p.monthly.label)+' or '+esc(p.yearly.label)+'</small></span><span class="btn small">Join</span></a>'
          : '<p class="soft">Membership is coming to '+esc(inRegion())+'. Everything else is free.</p>')+'</section>'+
    (waiting.length?rail("Waiting for", waiting.map(function(id){ return card(title(id)); })):"")+
    whyBlock()+
    (v.length?rail("You’ve been here", v.slice(0,20).map(function(id){ return card(title(id)); })):"")+
    '<section class="block links"><a href="#/editions">Past editions '+icon("chev")+'</a><a href="#/about">How it works '+icon("chev")+'</a></section>';
}

/* ---------- My week: the viewer plans their own nights. We never fill it in for them. ---------- */
/* Our seven picks fill the week to start, shaped to the viewer: a pick that isn't on their services is
   swapped for the closest film that is. Anything they change is theirs and overrides ours. */
function ourWeek(){
  var e=current(), used={}, out={}, mine=myServices().length;
  e.nights.forEach(function(n){ var t=title(n.titleId); if(!mine || onMine(t)) used[t.id]=1; });
  e.nights.forEach(function(n,i){ var t=title(n.titleId);
    if(mine && !onMine(t)){
      var alt=DATA.titles.filter(function(o){ return onMine(o) && !used[o.id] && o.threads.some(function(k){ return t.threads.indexOf(k)>-1; }); })
        .sort(function(a,b){ return (b.categories.filter(function(c){return t.categories.indexOf(c)>-1;}).length)-(a.categories.filter(function(c){return t.categories.indexOf(c)>-1;}).length); })[0];
      if(alt) t=alt;
    }
    used[t.id]=1; out[i]=t.id; });
  return out;
}
function week(){ var mine=get("week",{}), base=ourWeek(), w={};
  for(var d=0; d<7; d++){ var v = (d in mine) ? mine[d] : base[d]; if(v && title(v)) w[d]=v; }
  return w; }
function isOurs(d){ return !(d in get("week",{})); }
function inWeek(id){ var w=week(); for(var d=0; d<7; d++){ if(w[d]===id) return d; } return -1; }
function weekBtn(t){ var d=inWeek(t.id); return '<button class="linkish week-link" type="button" data-week="'+t.id+'">'+icon(d>-1?"check":"plus")+(d>-1?'In my week, '+DAYS[d]:'Add to my week')+'</button>'; }
function setWeek(day, id){ var mine=Object.assign({},get("week",{})), cur=week();
  Object.keys(cur).forEach(function(k){ if(cur[k]===id) mine[k]=null; });
  if(id!=null && day!=null) mine[day]=id; put("week",mine); }
function openWeek(id, day){
  var d=$("#weekSheet"), t=id&&title(id), w=week();
  if(t){
    var cur=inWeek(t.id);
    d.innerHTML='<form method="dialog" class="sheet-in"><h2 id="weekTitle">Which night?</h2><p class="soft">Put '+esc(t.title)+' on a night in your week.</p>'+
      '<div class="night-pick">'+DAYS.map(function(n,i){ var other=w[i]&&w[i]!==t.id?title(w[i]):null; return '<button class="night-opt'+(cur===i?" on":"")+'" type="submit" value="'+i+'"><b>'+n+'</b><small>'+(other?esc(other.title):cur===i?"Here now":"Free")+'</small></button>'; }).join("")+'</div>'+
      '<div class="sheet-acts">'+(cur>-1?'<button class="linkish" type="submit" value="remove">Take it out</button>':'<span></span>')+'<button class="linkish" type="submit" value="">Cancel</button></div></form>';
    d.returnValue="";
    d.addEventListener("close",function onC(){ d.removeEventListener("close",onC); var v=d.returnValue; if(v==="") return;
      if(v==="remove"){ setWeek(null,t.id); toast("Taken out of your week."); } else { setWeek(+v,t.id); toast("Added to "+DAYS[+v]+"."); } route(); });
  } else {
    var pool=[]; function add(x){ if(x && pool.indexOf(x)<0 && inWeek(x.id)<0) pool.push(x); }
    visited().forEach(function(v){ add(title(v)); }); rank(DATA.titles).forEach(add);
    d.innerHTML='<div class="sheet-in"><h2 id="weekTitle">'+DAYS[day]+'</h2><input class="week-q" id="weekQ" type="search" placeholder="Find a title" aria-label="Find a title" autocomplete="off"><div class="week-grid" id="weekGrid"></div><form method="dialog" class="sheet-acts"><span></span><button class="linkish" type="submit">Cancel</button></form></div>';
    function draw(q){ q=(q||"").toLowerCase(); $("#weekGrid",d).innerHTML=pool.filter(function(x){ return !q || x.title.toLowerCase().indexOf(q)>-1; }).slice(0,12).map(function(x){ return '<button type="button" class="week-pick" data-pick="'+x.id+'">'+art(x)+'</button>'; }).join("")||'<p class="soft">Nothing by that name.</p>'; }
    draw(""); $("#weekQ",d).addEventListener("input",function(){ draw(this.value); });
    $("#weekGrid",d).addEventListener("click",function(ev){ var b=ev.target.closest("[data-pick]"); if(!b) return; setWeek(day,b.dataset.pick); d.close(); toast("Added to "+DAYS[day]+"."); route(); });
  }
  if(!d.open){ try{ d.showModal(); }catch(e){ d.setAttribute("open",""); } }
}
/* Why you see what you see, and a say in it. */
function whyBlock(){
  var mode=suggestMode(), v=visited().filter(function(id){return title(id);}).slice(0,3), lean=leanings();
  var opts=[["on","On"],["fewer","Fewer"],["off","Off"]];
  return '<section class="block" id="why"><div class="row-head"><h2 class="h-small">Suggestions</h2>'+(visited().length?'<button class="chip" type="button" data-reset-suggest>Start fresh</button>':'')+'</div>'+
    '<div class="seg" role="radiogroup" aria-label="Suggestions">'+opts.map(function(o){ return '<button type="button" role="radio" class="seg-o'+(mode===o[0]?" on":"")+'" aria-checked="'+(mode===o[0])+'" data-suggest="'+o[0]+'">'+o[1]+'</button>'; }).join("")+'</div>'+
    '<p class="soft">'+(mode==="off" ? 'Off. Everyone sees the same shelves.'
      : v.length ? 'From what you opened: '+v.map(function(id){ return esc(title(id).title); }).join(", ")+'.'+(lean.length?' Leaning toward '+lean.map(function(g){ return esc(catName(g).toLowerCase()); }).join(", ")+'.':'')+' No genre fills more than a third of a row.'
      : 'Nothing yet. Open a few titles and one row will lean your way.')+'</p></section>';
}
function myWeekBlock(){
  var w=week(), filled=Object.keys(w).length;
  return '<section class="block" id="my-week"><div class="row-head"><h2 class="h-small">Your week</h2>'+(Object.keys(get("week",{})).length?'<button class="chip" type="button" data-clear-week>Back to our picks</button>':'')+'</div>'+
    '<p class="soft">We start you with a film for each night'+(myServices().length?', on your services':'')+'. Change any night to make it yours.</p>'+
    '<ol class="my-week">'+DAYS.map(function(n,i){ var t=w[i]&&title(w[i]);
      return '<li>'+(t?'<a class="mw-film" href="#/t/'+t.id+'">'+art(t,"thumb")+'<span><b>'+(i===todayIdx()?"Tonight":n)+'</b><span>'+esc(t.title)+'</span><small>'+(isOurs(i)?"Our pick · ":"Your pick · ")+esc(watchCap(t))+'</small></span></a><button class="linkish soft" type="button" data-week="'+t.id+'">Change</button>'
        :'<button class="mw-empty" type="button" data-week-day="'+i+'"><b>'+(i===todayIdx()?"Tonight":n)+'</b><span>'+icon("plus")+'Add a film</span></button>')+'</li>'; }).join("")+'</ol></section>';
}

function pageEditions(){
  main.innerHTML='<section class="page-head"><div><h1>Editions</h1><p>A new one every Monday</p></div></section>'+
    DATA.editions.map(function(e){ return rail('Edition '+e.number+': '+esc(e.title)+(e.current?' <span class="soft">this week</span>':''), e.nights.map(function(n){ return card(title(n.titleId)); })); }).join("");
}
function pageEdition(n){ location.hash = "#/editions"; }

function pageMember(params){
  var m=member(), forId=params.get("for"), t=forId&&title(forId), p=prices();
  var perks='<ul class="perks"><li>'+icon("bell")+'A note when a title lands on your services</li><li>'+icon("ten")+'Next week’s ten, first</li><li>'+icon("lock")+'Members’ lists</li></ul>';
  if(m){
    main.innerHTML='<section class="narrow"><h1>Membership</h1><p class="soft">'+esc(m.membership.plan==="yearly"?(p?p.yearly.label:"Yearly"):(p?p.monthly.label:"Monthly"))+(m.membership.renews?' · renews '+fmtDate(m.membership.renews,true):'')+' · '+esc(m.email)+'</p>'+perks+
      '<button class="btn btn-ghost" type="button" id="manageM">Change plan or cancel</button><p class="preview-note">Preview: nothing is charged. Cancel works straight away here.</p></section>';
    $("#manageM").addEventListener("click",function(){ var plan=m.membership.plan; ENGINE.account.manage().then(function(){ track("member_cancel",{plan:plan==="yearly"?"yearly":"monthly"}); return refresh(); }).then(function(){ toast("Cancelled. Browsing stays free."); route(); }); });
    return;
  }
  if(!p){
    main.innerHTML='<section class="narrow"><h1>Coming soon</h1><p class="soft">Membership opens in the US and UK first. Everything else is free in '+esc(inRegion())+'.</p><button class="btn btn-ghost" type="button" data-open-services>Change country</button></section>';
    return;
  }
  main.innerHTML='<section class="narrow">'+(t?'<div class="member-for">'+art(t,"thumb")+'<p><b>'+esc(t.title)+'</b><br><span class="soft">Not on your services yet</span></p></div>':'')+
    '<h1>Tell me when it lands on mine</h1>'+perks+
    '<form id="joinForm"><fieldset class="plans"><legend class="vh">Choose a plan</legend>'+
      '<label class="plan"><input type="radio" name="plan" value="monthly" checked><span>Monthly</span><b>'+esc(p.monthly.label.split(" ")[0])+'</b></label>'+
      '<label class="plan"><input type="radio" name="plan" value="yearly"><span>Yearly</span><b>'+esc(p.yearly.label.split(" ")[0])+'</b><small>2 months free</small></label></fieldset>'+
    '<div class="field"><label for="email">Email</label><input id="email" type="email" required autocomplete="email" placeholder="you@example.com"></div>'+
    '<button class="btn big" type="submit">'+esc(cta("member.join","Become a member"))+'</button><p class="preview-note">Preview: pretend sign-in and payment. Nothing is charged.</p></form></section>';
  $("#joinForm").addEventListener("submit",function(ev){ ev.preventDefault();
    var email=$("#email").value.trim(), plan=main.querySelector("input[name=plan]:checked").value;
    ENGINE.account.signIn(email)
      .then(function(){ return ENGINE.account.setRegion(region()); })
      .then(function(){ return ENGINE.account.setServices(myServices()); })
      .then(function(){ return ENGINE.account.join(plan); })
      .then(function(){ track("member_join",{plan:plan==="yearly"?"yearly":"monthly"}); return t?ENGINE.account.setAlert(t.id,true):null; })
      .then(refresh)
      .then(function(){ toast(t?"You’re in. We’ll tell you when "+t.title+" lands.":"You’re in. Welcome."); location.hash = t ? "#/t/"+t.id : "#/me"; })
      .catch(function(err){ toast("That didn’t go through: "+err.message); });
  });
}
function refresh(){ return load(); }

function pageAbout(){
  main.innerHTML='<section class="narrow"><h1>How it works</h1>'+
  '<p>A new edition every Monday: seven nights, a double bill and the ten.</p>'+
  '<p>A title gets in with a Black lead, a Black creator or a Black story, and it has to be very good.</p>'+
  '<p>We host nothing. Watch opens the streamer, and your services come first.</p>'+
  '<p>Browsing is free. Membership is $1.99 a month or $19.99 a year. Paid spots always say Sponsored and never enter the ten.</p>'+
  '<p class="preview-note">'+esc(BRAND.why)+'</p></section>';
}
/* ---------- services sheet: asked on the first visit ---------- */
function openServices(first){
  var d=$("#servicesSheet"), r=region(), mine=myServices();
  var avail={}; DATA.titles.forEach(function(t){ ((t.watch||{})[r]||[]).forEach(function(w){ avail[w.service]=(avail[w.service]||0)+1; }); });
  var svcs=Object.keys(DATA.services).filter(function(k){return avail[k];}).sort(function(a,b){return avail[b]-avail[a];});
  d.innerHTML='<form method="dialog" class="sheet-in" id="svcForm"><h2 id="sheetTitle">'+(first?"Which services do you have?":"Your services")+'</h2>'+
    '<p class="soft">What you can play comes first. Saved on this device.</p>'+
    '<div class="field"><label for="regionSel">Country</label><select id="regionSel">'+Object.keys(DATA.regions).map(function(k){return '<option value="'+k+'"'+(k===r?" selected":"")+'>'+esc(DATA.regions[k].name)+'</option>';}).join("")+'</select></div>'+
    '<div class="svc-grid" role="group" aria-label="Services you pay for">'+svcs.map(function(k){return '<label><input type="checkbox" value="'+k+'"'+(mine.indexOf(k)>-1?" checked":"")+'>'+esc(svcName(k))+'</label>';}).join("")+'</div>'+
    '<div class="sheet-acts"><button class="linkish" value="skip" type="submit">'+(first?"Skip for now":"Cancel")+'</button><button class="btn" value="save" type="submit">Done</button></div></form>';
  $("#regionSel",d).addEventListener("change",function(){ put("region",this.value); ENGINE.account.setRegion(this.value); load().then(function(){ openServices(first); }); });
  d.addEventListener("close",function onClose(){ d.removeEventListener("close",onClose);
    if(d.returnValue==="save"){ put("services",Array.prototype.map.call(d.querySelectorAll("input:checked"),function(i){return i.value;})); ENGINE.account.setServices(myServices()); toast(myServices().length?"Saved. Your services come first.":"Saved."); }
    put("asked",true); route(); });
  if(!d.open){ try{ d.showModal(); }catch(e){ d.setAttribute("open",""); } }
}

/* ---------- router ---------- */
function applyBrand(){
  document.querySelectorAll("[data-brand]").forEach(function(el){ el.textContent=NAME; });
  var m=$(".mark"); if(m) m.setAttribute("aria-label",NAME+", home");
}
function route(){
  var h=location.hash.replace(/^#/,"")||"/";
  if(h.charAt(0)!=="/"){ if(!main.innerHTML) pageHome(); return; }
  var parts=h.split("?"), path=parts[0], params=new URLSearchParams(parts[1]||"");
  var seg=path.split("/").filter(Boolean), nav="home";
  if(!seg.length) pageHome();
  else if(seg[0]==="t") { pageTitle(seg[1]); nav=""; }
  else if(seg[0]==="ten") { pageTen(); nav="ten"; }
  else if(seg[0]==="browse") { pageBrowse(params); nav="browse"; }
  else if(seg[0]==="me") { pageMe(); nav="me"; }
  else if(seg[0]==="editions"||seg[0]==="edition") { pageEditions(); nav="me"; }
  else if(seg[0]==="member") { pageMember(params); nav="me"; }
  else if(seg[0]==="about") { pageAbout(); nav="me"; }
  else pageHome();
  document.body.dataset.page = seg[0] || "home";
  document.querySelectorAll("[data-nav]").forEach(function(a){ if(a.dataset.nav===nav) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current"); });
  var t = seg[0]==="t" && title(seg[1]);
  document.title = t ? t.title+" ("+t.year+"), where to watch: "+NAME : NAME+": Black film and TV, and where to watch it";
  if(route._ran) { window.scrollTo(0,0); main.focus({preventScroll:true}); }
  if(seg[0]==="me" && params.has("why")){ var wy=$("#why"); if(wy) wy.scrollIntoView({block:"start"}); }
  route._ran=true;
  onScrollDim();
}
/* Page changes crossfade, and the poster you tapped grows into the title page. */
function go(){
  if(!route._ran || REDUCED || !document.startViewTransition){ route(); return; }
  var vt=document.startViewTransition(function(){ route(); });
  [vt.ready,vt.finished,vt.updateCallbackDone].forEach(function(pr){ if(pr&&pr.catch) pr.catch(function(){}); });
}

/* ---------- one delegated click handler ---------- */
document.addEventListener("click",function(ev){
  var el=ev.target.closest("[data-alert],[data-out],[data-list],[data-open-services],[data-wrong],[data-share],[data-share-ten],[data-week],[data-week-day],[data-clear-week],[data-suggest],[data-reset-suggest]");
  var tapped=ev.target.closest&&ev.target.closest("a.card,a.slide");
  if(tapped){ document.querySelectorAll("[style*='view-transition-name']").forEach(function(x){ x.style.viewTransitionName=""; }); document.querySelectorAll(".vt").forEach(function(x){ x.style.viewTransitionName="none"; }); var ta=tapped.querySelector(".art"); if(ta) ta.style.viewTransitionName="poster"; }
  if(!el) return;
  if(el.dataset.out){ track("click_out",{title_id:el.dataset.out,service:el.dataset.svc,region:region(),pays_referral:false}); return; }
  if(el.dataset.list){ var m=(el.getAttribute("href")||"").match(/#\/t\/(.+)$/); if(m) track("list_click",{list_id:el.dataset.list,title_id:m[1]}); return; }
  if(el.dataset.alert){ var t=title(el.dataset.alert);
    var w=ways(t)[0]; track("alert_request",{title_id:t.id,service:(myServices()[0]||(w&&w.service)||null)});
    if(!member()){ location.hash="#/member?for="+t.id; return; }
    ENGINE.account.setAlert(t.id,true).then(refresh);
    toast("Done. We’ll tell you when "+t.title+" lands on "+(myServices().length?myServices().map(svcName).join(" or "):"your services")+"."); return; }
  if(el.dataset.wrong){ openWrong(el.dataset.wrong, el.dataset.svc); return; }
  if(el.dataset.week){ openWeek(el.dataset.week); return; }
  if(el.dataset.weekDay){ openWeek(null, +el.dataset.weekDay); return; }
  if(el.dataset.suggest){ put("suggest",el.dataset.suggest); toast(el.dataset.suggest==="off"?"Suggestions off.":el.dataset.suggest==="fewer"?"Fewer suggestions.":"Suggestions on."); pageMe(); return; }
  if(el.hasAttribute("data-reset-suggest")){ put("visited",[]); toast("Started fresh."); pageMe(); return; }
  if(el.hasAttribute("data-clear-week")){ put("week",{}); toast("Back to our picks."); route(); return; }
  if(el.dataset.share){ shareTitle(title(el.dataset.share)); return; }
  if(el.hasAttribute("data-share-ten")){ shareTen(); return; }
  if(el.hasAttribute("data-open-services")){ openServices(false); return; }
});
window.addEventListener("hashchange",go);

/* ---------- start ---------- */
applyBrand();
load().then(function(){
  route();
  if(!get("asked",false)) setTimeout(function(){ openServices(true); }, 1400);
}).catch(function(){
  main.innerHTML='<section class="narrow"><h1>Didn’t load</h1><p>Check your connection.</p><button class="btn" type="button" onclick="location.reload()">Reload</button></section>';
});
})();
