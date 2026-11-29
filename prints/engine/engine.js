/* Stand-in for the engine team's browser client (engine/client/easyfind.js), with the same calls and shapes as
   engine/CONTRACT.md version 1.1. It runs on the bundled sample catalogue and keeps the pretend account in this
   browser. When easyfind.js is ready, load it instead and call createEngine({url, key, sampleUrl}); app.js
   does not change. Nothing here sends analytics or touches a real database or payment. */
(function(){
  "use strict";
  var KEY = "beenhere:";
  function read(k){ try{ var v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : null; }catch(e){ return null; } }
  function write(k, v){ try{ if(v == null) localStorage.removeItem(KEY + k); else localStorage.setItem(KEY + k, JSON.stringify(v)); }catch(e){} }

  function createEngine(opts){
    opts = opts || {};
    var listeners = [];
    var account = read("account");
    function save(){ write("account", account); listeners.forEach(function(cb){ try{ cb(account); }catch(e){} }); return Promise.resolve(); }
    function blankAccount(email){
      return { userId: "preview-" + Date.now(), email: email, region: null, services: [], weeklyEmail: false,
        membership: { status: "none", plan: null, renews: null, cancelAtPeriodEnd: false, active: false },
        alerts: [], notifications: [] };
    }
    var cache = null;
    function loadSample(){ if(!cache) cache = fetch(opts.sampleUrl || "data/catalogue.json").then(function(r){ if(!r.ok) throw new Error("catalogue " + r.status); return r.json(); }); return cache; }

    return {
      live: false,
      catalogue: function(region){
        return loadSample().then(function(c){
          var r = region || c.region || "US";
          var member = !!(account && account.membership.active);
          var out = Object.assign({}, c, { region: r, viewer: { signedIn: !!account, member: member } });
          out.titles = c.titles.map(function(t){ return Object.assign({}, t, { watchHere: (t.watch && t.watch[r]) || [] }); });
          /* Format 1.1: sponsored spots carry regions (null means everywhere); the engine returns only this region's. */
          out.sponsored = (c.sponsored || []).filter(function(s){ return !s.regions || s.regions.indexOf(r) > -1; });
          /* Locked lists: a pretend member sees the sample's _previewTitles; nobody sees that field itself. */
          out.lists = (c.lists || []).map(function(l){
            var o = Object.assign({}, l), preview = l._previewTitles || [];
            delete o._previewTitles;
            if(l.locked && member && preview.length){ o.titles = preview.slice(); o.locked = false; }
            return o;
          });
          out.editions = (c.editions || []).map(function(e){ return e.locked && !member ? Object.assign({}, e, { items: [] }) : e; });
          return out;
        });
      },
      account: {
        /* Real engine: emails a sign-in link. Preview: signs in at once. */
        signIn: function(email){ if(!account || account.email !== email) account = blankAccount(email); return save(); },
        signOut: function(){ account = null; return save(); },
        me: function(){ return Promise.resolve(account); },
        onChange: function(cb){ listeners.push(cb); return function(){ listeners = listeners.filter(function(x){ return x !== cb; }); }; },
        setRegion: function(code){ if(account){ account.region = code; return save(); } return Promise.resolve(); },
        setServices: function(ids){ if(account){ account.services = ids.slice(); return save(); } return Promise.resolve(); },
        /* Real engine: opens Stripe Checkout. Preview: membership turns on, nothing is charged. */
        join: function(plan){
          if(!account) return Promise.reject(new Error("Sign in first"));
          var d = new Date(); d.setMonth(d.getMonth() + (plan === "yearly" ? 12 : 1));
          account.membership = { status: "active", plan: plan === "yearly" ? "yearly" : "monthly", renews: d.toISOString().slice(0, 10), cancelAtPeriodEnd: false, active: true };
          return save();
        },
        /* Real engine: opens the Stripe page to change or cancel. Preview: cancels straight away. */
        manage: function(){ if(account){ account.membership = { status: "canceled", plan: null, renews: null, cancelAtPeriodEnd: false, active: false }; } return save(); },
        setAlert: function(slug, on){
          if(!account || !account.membership.active) return Promise.reject(new Error("Members only"));
          account.alerts = account.alerts.filter(function(s){ return s !== slug; });
          if(on) account.alerts.unshift(slug);
          return save();
        },
        markRead: function(){ return Promise.resolve(); }
      },
      /* Real engine: rpc/report_link. Preview: kept in this browser. */
      reportLink: function(slug, service, problem, note, region){
        var ok = ["broken","wrong_title","not_on_service","wrong_region","other"];
        var r = { slug: slug, service: service || null, problem: ok.indexOf(problem) > -1 ? problem : "other", note: note || null, region: region || null, at: new Date().toISOString() };
        write("reports", [r].concat(read("reports") || []).slice(0, 100));
        this.track("wrong_link", { title_id: slug, service: r.service, problem: r.problem });
        return Promise.resolve();
      },
      assertLabelled: function(spot){
        if(!spot || spot.sponsored !== true || !spot.label || !String(spot.label).trim()) throw new Error("Sponsored spot without a visible label refused");
        return spot;
      },
      /* Event names from ids.json. No live tracking yet: this only keeps the last few events in the page for checking. */
      track: function(event, props){
        var allowed = ["click_out","search","list_view","list_click","email_signup","member_join","member_cancel","alert_request","wrong_link"];
        if(allowed.indexOf(event) < 0) return;
        var log = window.__beenHereEvents = window.__beenHereEvents || [];
        log.push({ event: event, props: props || {} });
        if(log.length > 50) log.shift();
      }
    };
  }
  window.createEngine = createEngine;
})();
