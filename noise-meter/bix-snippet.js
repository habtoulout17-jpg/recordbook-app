/* ---------- Noise meter (v2, 26 Nov 2026): the GitHub app (bkteach-web-apps/noise-meter, hosted at recordbook-app/noise-meter) in a draggable panel. Edit the app on GitHub, not here. ---------- */
  var NM={big:false,min:false,sx:null,sy:null};
  var NM_URL='https://habtoulout17-jpg.github.io/recordbook-app/noise-meter/';
  function ncss(){if(document.getElementById('bkt-nm-css'))return;var st=document.createElement('style');st.id='bkt-nm-css';
    st.textContent='#bkt-nm{position:fixed;left:0;top:0;z-index:2147483647;width:min(760px,96vw);background:#0b1020;border-radius:12px;overflow:hidden;box-shadow:0 0 0 3px #d4a537,0 0 46px 8px rgba(255,217,106,.33),0 24px 60px rgba(0,0,0,.6);transform:scale(0);opacity:0;transition:transform .45s cubic-bezier(.2,.9,.3,1.15),opacity .3s;font:15px/1.3 "Segoe UI",Roboto,Arial,sans-serif;direction:ltr}'+
    '#bkt-nm *{box-sizing:border-box;font-family:inherit}#bkt-nm.on{transform:scale(1);opacity:1}'+
    '#bkt-nm .bkt-nm-bar{display:flex;align-items:center;gap:6px;padding:6px 8px;cursor:grab;background:#141b33;touch-action:none;-webkit-user-select:none;user-select:none}#bkt-nm .bkt-nm-bar b{flex:1;text-align:left;font-size:13px;letter-spacing:1.5px;color:#d4a537}'+
    '#bkt-nm button{margin:0;box-shadow:none;text-transform:none;line-height:1;cursor:pointer;font-weight:700;border-radius:8px;border:0;background:#26305a;color:#fff;height:30px;min-width:30px;padding:0 8px;font-size:14px}'+
    '#bkt-nm iframe{display:block;width:100%;height:min(560px,72vh);border:0;background:#0b1020}'+
    '#bkt-nm.big{width:96vw}#bkt-nm.big iframe{height:calc(94vh - 42px)}'+
    '#bkt-nm.min{width:auto}#bkt-nm.min iframe{height:0}';
    (document.head||document.documentElement).appendChild(st);}
  function meter(host){
    ncss();var ex=document.getElementById('bkt-nm');if(ex){if(ex._unmin)ex._unmin();return;}host=host||document.body;
    var s=document.createElement('div');s.id='bkt-nm';s.setAttribute('role','dialog');s.setAttribute('aria-label','Noise meter');
    s.innerHTML='<div class="bkt-nm-bar"><b>NOISE METER</b><button type="button" data-a="min" title="Make small (keeps listening)">–</button><button type="button" data-a="size" title="Bigger / smaller">⤢</button><button type="button" data-a="close" title="Close">✕</button></div>'+
      '<iframe src="'+NM_URL+'" allow="microphone; autoplay; fullscreen" allowfullscreen title="Noise meter"></iframe>';
    host.appendChild(s);
    var bar=s.querySelector('.bkt-nm-bar'),sx=0,sy=0;
    function W(){return document.documentElement.clientWidth||window.innerWidth;}
    function H(){return window.innerHeight||document.documentElement.clientHeight;}
    function put(){var w=s.offsetWidth,hh=s.offsetHeight;sx=Math.max(6,Math.min(W()-w-6,sx));sy=Math.max(6,Math.min(H()-hh-6,sy));s.style.left=sx+'px';s.style.top=sy+'px';NM.sx=sx;NM.sy=sy;}
    function setMin(v){NM.min=v;s.classList.toggle('min',v);put();}
    s._unmin=function(){setMin(false);};
    function close(){s.classList.remove('on');window.removeEventListener('resize',put);setTimeout(function(){s.remove();},450);}
    bar.addEventListener('click',function(e){var t=e.target.closest('button');if(!t){if(NM.min)setMin(false);return;}var a=t.getAttribute('data-a');
      if(a==='min')setMin(!NM.min);
      else if(a==='size'){NM.big=!NM.big;s.classList.toggle('big',NM.big);if(NM.big){sx=W()*0.02;sy=H()*0.02;}put();}
      else if(a==='close')close();});
    var d=null,moved=false;
    bar.addEventListener('pointerdown',function(e){if(e.target.closest('button'))return;d={x:e.clientX,y:e.clientY};moved=false;try{bar.setPointerCapture(e.pointerId);}catch(er){}});
    bar.addEventListener('pointermove',function(e){if(!d)return;sx+=e.clientX-d.x;sy+=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;moved=true;put();});
    bar.addEventListener('pointerup',function(){d=null;});bar.addEventListener('pointercancel',function(){d=null;});
    window.addEventListener('resize',put);
    s.classList.toggle('big',NM.big);
    var w0=s.offsetWidth,h0=s.offsetHeight;
    if(NM.sx!==null){sx=NM.sx;sy=NM.sy;}else{sx=(W()-w0)/2;sy=Math.max(20,(H()-h0)/2);}
    put();
    requestAnimationFrame(function(){s.classList.add('on');});
  }
