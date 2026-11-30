/* A simple passcode screen for the shared previews. It keeps out casual visitors only: the code is checked
   against a hash in the browser, so this is not real security. Entry is remembered on this device. */
(function(){
  "use strict";
  var H="e3d9e8b9ad56888dc0826179ebba0053186bb3e7353cda8086daccf26e095425", K="beenhere-preview:in";
  try{ if(localStorage.getItem(K)===H) return; }catch(e){}
  var css='#bhGate{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px max(16px,env(safe-area-inset-left,0px));'+
    'background:radial-gradient(120% 60% at 80% -10%,#3A1C3E 0%,transparent 60%),#1C0F20;color:#FBEAEE;font:400 1rem/1.5 "Atkinson Hyperlegible",system-ui,sans-serif}'+
    '#bhGate form{width:100%;max-width:340px;display:flex;flex-direction:column;gap:14px;text-align:center}'+
    '#bhGate h1{margin:0;font:400 2.6rem/1 "Gloock",Georgia,serif;color:#F2B8C6}'+
    '#bhGate p{margin:0;color:rgba(251,234,238,.66)}'+
    '#bhGate input{font:inherit;font-size:1.1rem;text-align:center;letter-spacing:.2em;padding:13px 14px;border:1px solid rgba(242,216,222,.2);border-radius:12px;background:#2E1A33;color:#FBEAEE}'+
    '#bhGate input:focus{outline:3px solid #F2B8C6;outline-offset:2px}'+
    '#bhGate button{font-family:inherit;font-weight:700;font-size:1rem;line-height:1;padding:14px;border:0;border-radius:999px;background:#F2D8DE;color:#2A1531;cursor:pointer}'+
    '#bhGate .err{min-height:1.4em;color:#F2B8C6;font-weight:700}'+
    'html.bh-locked,html.bh-locked body{overflow:hidden}';
  var st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);
  document.documentElement.classList.add("bh-locked");
  /* Hold back the site's own pop-up sheets (like the first-visit services question) until the passcode is in. */
  var held=[], show=HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal=function(){ if(document.getElementById("bhGate")){ held.push(this); return; } return show.call(this); };
  function release(){ HTMLDialogElement.prototype.showModal=show; held.forEach(function(d){ try{ if(!d.open) show.call(d); }catch(e){} }); held=[]; }
  var g=document.createElement("div"); g.id="bhGate";
  g.innerHTML='<form novalidate><h1>Been Here</h1><p>A private preview. Enter the passcode you were given.</p>'+
    '<label for="bhCode" style="position:absolute;left:-999px">Passcode</label><input id="bhCode" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text">'+
    '<button type="submit">Enter</button><p class="err" role="alert"></p></form>';
  function mount(){ document.body.appendChild(g); var i=g.querySelector("input"); setTimeout(function(){ i.focus(); },50); }
  if(document.body) mount(); else document.addEventListener("DOMContentLoaded",mount);
  function sha(t){ return crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)).then(function(b){ return Array.prototype.map.call(new Uint8Array(b),function(x){ return ("0"+x.toString(16)).slice(-2); }).join(""); }); }
  g.addEventListener("submit",function(ev){ ev.preventDefault();
    var v=g.querySelector("input").value.trim().toUpperCase(), err=g.querySelector(".err");
    if(!v){ err.textContent="Enter the passcode."; return; }
    sha("been-here:"+v).then(function(h){
      if(h!==H){ err.textContent="That passcode doesn't match. Check it and try again."; return; }
      try{ localStorage.setItem(K,H); }catch(e){}
      document.documentElement.classList.remove("bh-locked"); g.remove(); release();
    }).catch(function(){ err.textContent="This browser can't check the passcode. Try another browser."; });
  });
})();
