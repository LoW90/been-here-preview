/* Stand-in for the marketplace part of the engine (not in engine/CONTRACT.md yet; see README "Prints").
   Everything is pretend and kept in this browser: no payment, no file upload, no hosting.
   When the real engine grows these calls, app.js keeps calling the same names. */
(function(){
  "use strict";
  var KEY = "beenhere-prints:";
  function read(k, d){ try{ var v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d; }catch(e){ return d; } }
  function write(k, v){ try{ localStorage.setItem(KEY + k, JSON.stringify(v)); }catch(e){} }
  var mem = {};
  function get(k, d){ if(!(k in mem)) mem[k] = read(k, d); return mem[k]; }
  function put(k, v){ mem[k] = v; write(k, v); }

  function createMarket(opts){
    opts = opts || {};
    var cache = null;
    return {
      live: false,
      /* The shop's sample list (data/prints.json). Later: GET prints for the viewer's region. */
      prints: function(){ if(!cache) cache = fetch(opts.sampleUrl || "data/prints.json").then(function(r){ if(!r.ok) throw new Error("prints " + r.status); return r.json(); }); return cache; },
      /* Purchases. Later: Stripe Checkout for a one-off payment, then a webhook writes the purchase row. */
      owned: function(){ return get("owned", []); },
      owns: function(id){ return get("owned", []).some(function(o){ return o.print === id && !o.giftTo; }); },
      buy: function(id, o){ o = o || {};
        var row = { print: id, at: new Date().toISOString(), price: o.price, email: o.email || null, giftTo: o.giftTo || null };
        put("owned", [row].concat(get("owned", [])));
        return new Promise(function(res){ setTimeout(function(){ res(row); }, 900); }); },
      /* Saved for later. */
      saved: function(){ return get("saved", []); },
      toggleSave: function(id){ var s = get("saved", []), on = s.indexOf(id) < 0;
        put("saved", on ? [id].concat(s) : s.filter(function(x){ return x !== id; })); return on; },
      /* Where a print is up to when watching. */
      progress: function(id, v){ var p = get("progress", {}); if(v === undefined) return p[id] || 0; p[id] = v; put("progress", p); },
      /* Filmmaker submissions. Later: a form row plus a private upload link; a person reviews every one. */
      submissions: function(){ return get("subs", []); },
      submit: function(form){ var row = Object.assign({ id: "sub-" + Date.now(), at: new Date().toISOString(), status: "In review" }, form);
        put("subs", [row].concat(get("subs", []))); return Promise.resolve(row); }
    };
  }
  window.createMarket = createMarket;
})();
