/* BKTeach Living Sky v7 - fully code-drawn hero scene (sky, Atlas mountains, Casablanca-inspired skyline,
   lake, date palms, reeds, plants) with real sun/moon position + live weather for the visitor. */
(function () {
'use strict';
if (window.BKSky7) return;
var VERSION = '7.4';
var D2R = Math.PI / 180;
var HY = 0.47;               /* horizon height (from bottom, fraction of scene height) */
var VIEW_AZ = 212;           /* the lake looks towards SSW */
var AZK = 0.62;              /* screen units (scene heights) per radian of azimuth */
var ALTK = 0.80;             /* screen units per radian of altitude */
var WX_KEY = 'bksky_wx_v7';
var FALLBACK = { lat: 35.7595, lon: -5.834, city: 'Tangier' };

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ------------------------------------------------------------------ astronomy (suncalc style) */
function toDays(ms) { return ms / 864e5 - 0.5 + 2440588 - 2451545; }
var OBL = D2R * 23.4397;
function raOf(l, b) { return Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)); }
function decOf(l, b) { return Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)); }
function altAz(d, lat, lon, ra, dec) {
  var th = D2R * (280.16 + 360.9856235 * d) + lon * D2R, H = th - ra, phi = lat * D2R;
  var alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  var az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  return { alt: alt / D2R, az: ((az / D2R + 180) % 360 + 360) % 360 };
}
function sunAt(ms, lat, lon) {
  var d = toDays(ms), M = D2R * (357.5291 + 0.98560028 * d);
  var C = D2R * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  var L = M + C + D2R * 102.9372 + Math.PI;
  return altAz(d, lat, lon, raOf(L, 0), decOf(L, 0));
}
function moonAt(ms, lat, lon) {
  var d = toDays(ms), L = D2R * (218.316 + 13.176396 * d), M = D2R * (134.963 + 13.064993 * d), F = D2R * (93.272 + 13.22935 * d);
  var l = L + D2R * 6.289 * Math.sin(M), b = D2R * 5.128 * Math.sin(F);
  var p = altAz(d, lat, lon, raOf(l, b), decOf(l, b));
  var syn = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14);
  p.phase = ((((ms - ref) / 864e5) % syn) + syn) % syn / syn;
  return p;
}

/* ------------------------------------------------------------------ weather */
var COND = {
  clear: ['Clear', '\u0635\u062d\u0648'], clearN: ['Clear night', '\u0644\u064a\u0644\u0629 \u0635\u0627\u0641\u064a\u0629'],
  partly: ['Partly cloudy', '\u063a\u0627\u0626\u0645 \u062c\u0632\u0626\u064a\u0627'], cloudy: ['Cloudy', '\u063a\u0627\u0626\u0645'],
  fog: ['Mist', '\u0636\u0628\u0627\u0628'], drizzle: ['Drizzle', '\u0631\u0630\u0627\u0630'], rain: ['Rain', '\u0645\u0637\u0631'],
  snow: ['Snow', '\u062b\u0644\u062c'], storm: ['Thunderstorm', '\u0639\u0627\u0635\u0641\u0629 \u0631\u0639\u062f\u064a\u0629'],
  windy: ['Windy', '\u0631\u064a\u0627\u062d']
};
function wxFromCode(c, cover, wind, precip) {
  var o = { cloud: clamp(cover / 100, 0, 1), rain: 0, snow: 0, storm: 0, fog: 0, wind: clamp(wind / 55, 0.05, 1), key: 'clear', icon: '\u2600' };
  if (c >= 95) { o.storm = 1; o.rain = 0.95; o.cloud = 1; o.key = 'storm'; o.icon = '\u26c8'; }
  else if ((c >= 71 && c <= 77) || c === 85 || c === 86) { o.snow = c >= 75 || c === 86 ? 1 : 0.6; o.cloud = Math.max(o.cloud, 0.92); o.key = 'snow'; o.icon = '\u2744'; }
  else if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) { o.rain = clamp(0.45 + (precip || 0) / 6, 0.45, 1); o.cloud = Math.max(o.cloud, 0.9); o.key = 'rain'; o.icon = '\u2614'; }
  else if (c >= 51 && c <= 57) { o.rain = 0.25; o.cloud = Math.max(o.cloud, 0.85); o.key = 'drizzle'; o.icon = '\u2614'; }
  else if (c === 45 || c === 48) { o.fog = 0.85; o.cloud = Math.max(o.cloud, 0.5); o.key = 'fog'; o.icon = '\u2601'; }
  else if (c === 3 || cover > 75) { o.key = 'cloudy'; o.icon = '\u2601'; o.cloud = Math.max(o.cloud, 0.8); }
  else if (c === 1 || c === 2 || cover > 30) { o.key = 'partly'; o.icon = '\u26c5'; }
  if (o.key === 'clear' && wind > 38) o.key = 'windy';
  return o;
}
function loadWeather(cb) {
  try { var raw = localStorage.getItem(WX_KEY); if (raw) { var c = JSON.parse(raw); if (c && Date.now() - c.ts < 20 * 60e3) { cb(c.d); return; } } } catch (e) {}
  function meteo(loc) {
    var u = 'https://api.open-meteo.com/v1/forecast?latitude=' + loc.lat.toFixed(3) + '&longitude=' + loc.lon.toFixed(3) +
      '&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,precipitation,is_day&timezone=auto';
    return fetch(u).then(function (r) { return r.json(); }).then(function (j) {
      var c = j && j.current; if (!c) throw 0;
      var d = { lat: loc.lat, lon: loc.lon, city: loc.city, temp: Math.round(c.temperature_2m), code: +c.weather_code || 0,
        cover: +c.cloud_cover || 0, wind: +c.wind_speed_10m || 0, precip: +c.precipitation || 0, ok: 1 };
      try { localStorage.setItem(WX_KEY, JSON.stringify({ ts: Date.now(), d: d })); } catch (e) {}
      cb(d);
    });
  }
  fetch('https://get.geojs.io/v1/ip/geo.json').then(function (r) { return r.json(); }).then(function (g) {
    var lat = parseFloat(g && g.latitude), lon = parseFloat(g && g.longitude);
    if (!isFinite(lat) || !isFinite(lon)) throw 0;
    return { lat: lat, lon: lon, city: (g.city || '').replace(/[^\w\s\-'\u00c0-\u017f]/g, '') };
  })['catch'](function () { return FALLBACK; }).then(meteo)['catch'](function () { cb(null); });
}

/* ------------------------------------------------------------------ shaders */
var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
var FS = [
'precision highp float;',
'uniform vec2 R;uniform float T,HZ,ASP,MS;',
'uniform vec4 SUN;',     /* x,y (uv), altitude deg, visibility */
'uniform vec4 MOON;',    /* x,y, phase, visible */
'uniform vec4 WX;',      /* cloud, rain, fog, wind */
'uniform vec4 FX;',      /* flash, snowcap, cityX, lights */
'uniform vec3 SUNC,AMB,HOR;',
'uniform sampler2D LAND,LMASK,LFL;',
'float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
'float fbm(vec2 p,float o){float s=0.,a=.5;mat2 m=mat2(.8,-.6,.6,.8);for(int i=0;i<6;i++){if(float(i)>=o)break;s+=a*vn(p);p=m*p*2.03+3.1;a*=.5;}return s;}',
'float ridge(float x){float s=0.,a=.55,f=1.;for(int i=0;i<5;i++){float n=1.-abs(vn(vec2(x*f,7.3+float(i)))*2.-1.);s+=a*n*n;f*=2.1;a*=.48;}return s;}',
'float dayF(){return smoothstep(-4.,8.,SUN.z);}',
'float nightF(){return 1.-smoothstep(-15.,-3.,SUN.z);}',
/* base sky gradient (no sun disc / clouds) */
'vec3 skyBase(vec2 u){',
' float e=clamp((u.y-HZ)/(1.-HZ),0.,1.);float d=dayF(),n=nightF();',
' float gold=exp(-pow((SUN.z-2.)/6.5,2.)),civ=exp(-pow((SUN.z+4.)/4.5,2.));',
' float sx=abs(u.x-SUN.x)*ASP;',
' vec3 dy=mix(vec3(.66,.80,.93),vec3(.14,.37,.78),pow(e,.55));',
' vec3 nt=mix(vec3(.038,.078,.156),vec3(.005,.014,.044),pow(e,.58));',
' vec3 bl=mix(vec3(.16,.22,.42),vec3(.03,.06,.20),pow(e,.6));',  /* blue hour */
' vec3 c=mix(nt,bl,smoothstep(-15.,-5.,SUN.z));c=mix(c,dy,d);',
' vec3 tw=mix(vec3(1.,.47,.17),vec3(.93,.52,.44),smoothstep(0.,.22,e));tw=mix(tw,vec3(.25,.29,.56),smoothstep(.18,.85,e));',
' float ta=max(gold*.9,civ*.85)*(.45+.55*exp(-sx*1.1))*(1.-smoothstep(.0,.95,e)*.75);',
' c=mix(c,tw,clamp(ta,0.,1.));',
' c+=vec3(.30,.13,.20)*civ*exp(-pow((e-.10)/.07,2.))*smoothstep(.4,1.4,sx)*.55;',  /* belt of Venus */
' c+=vec3(.95,.55,.25)*exp(-sx*3.)*exp(-e*5.)*gold*.35*(1.-WX.x*.7);',
' c+=vec3(.205,.098,.043)*n*exp(-e*8.5)*(.35+.65*exp(-abs(u.x-FX.z)*ASP*1.6))*.75;',  /* city light pollution */
' vec3 g=mix(vec3(.035,.045,.065),vec3(.55,.585,.63),d);g=mix(g,g*vec3(1.15,.82,.70),max(gold,civ)*.5);',
' float ov=clamp(WX.x*WX.x*.88+WX.y*.25,0.,.97);c=mix(c,g*(1.-.25*e),ov);',
' return c;}',
'vec3 stars(vec2 u){',
' vec2 p=u*vec2(ASP,1.);float e=clamp((u.y-HZ)/(1.-HZ),0.,1.);',
' float haze=smoothstep(.06,.63,e);float phase=.5-.5*cos(MOON.z*6.283185);',
' float skyglow=MOON.w*phase*exp(-length((u-MOON.xy)*vec2(ASP,1.))*3.2);',
' vec3 c=vec3(0.);',
' for(int j=0;j<3;j++){float S=j==0?32.:(j==1?70.:143.);vec2 v=p*S+float(j)*17.13;vec2 id=floor(v);',
' float h=h21(id+3.37);if(h<(j==0?.041:(j==1?.063:.041))){',
' vec2 off=vec2(h21(id+13.),h21(id+8.31))-.5;vec2 delta=(fract(v)-.5-off*.72)*(R.y/S);',
' float rr=dot(delta,delta);float size=h21(id+2.1);float mag=size*size*size;',
' float light=(j==0?.68:(j==1?.29:.12))*(.29+1.7*mag);',
' float scint=1.+(.042+.15*(1.-haze))*sin(T*(1.7+size*1.6)+size*132.5);',
' vec3 tint=mix(vec3(.66,.84,1.),vec3(1.,.88,.7),h21(id+19.6));',
' float core=exp(-rr/(.30+.32*mag));float glow=j==0?.085*mag*exp(-rr*.12):0.;',
' c+=tint*light*scint*(core+glow);}}',
' vec2 axis=vec2(.78,.626);vec2 disk=vec2(dot(p-vec2(.93,.76),axis),dot(p,vec2(-axis.y,axis.x)));',
' float dust=fbm(disk*vec2(5.,2.4)+7.8,4.);float gas=fbm(disk*vec2(14.,7.)+dust*1.5,3.);',
' float v=disk.x+(dust-.5)*.19;float belt=exp(-v*v*37.);float lane=exp(-pow(abs(v+.03*(gas-.5))*42.,2.));',
' c+=vec3(.072,.096,.149)*belt*gas*dust*(1.-.78*lane);',
' return c*haze*(1.-skyglow*.93);}',
'vec3 moonDisc(vec2 u,inout float cov){',
' vec2 q=(u-MOON.xy)*vec2(ASP,1.);float rm=.019;float d=length(q);vec3 c=vec3(0);',
' float ph=MOON.z*6.2831853;float ill=.5-.5*cos(ph);',
' if(d<rm*1.02){vec2 s=q/rm;float z=sqrt(max(0.,1.-dot(s,s)));vec3 nn=vec3(s,z);',
'  vec3 L=normalize(vec3(sin(ph),.08,-cos(ph)));float lit=smoothstep(-.06,.12,dot(nn,L));',
'  float al=.78-.30*smoothstep(.42,.68,fbm(s*2.3+4.,4.))-.08*smoothstep(.5,.8,fbm(s*7.,3.));',
'  float aa=smoothstep(rm*1.02,rm*.97,d);cov=aa;',
'  c=vec3(1.,.97,.92)*al*(lit*2.1+.03)*(.6+.4*z);}',
' c+=vec3(.62,.72,.95)*(exp(-d*36.)*.24+exp(-d*8.)*.045)*ill*(1.+WX.x*1.5);',
' return c;}',
'vec4 clouds(vec2 u,float o){',
' float e=(u.y-HZ)/(1.-HZ);if(e<=0.)return vec4(0);',
' float z=1./(e*1.7+.07);float spd=T*(.004+WX.w*.03);',
' vec2 cp=vec2((u.x-.5)*ASP*z*.42+spd,z*.75+spd*.12);',
' vec2 w=vec2(fbm(cp*.7+5.,3.),fbm(cp*.7+9.,3.));',
' float d=fbm(cp*1.25+w*1.2,o);',
' float cov=WX.x;float th=mix(.80,.30,cov);',
' float a=smoothstep(th,th+.22+.1*(1.-cov),d)*smoothstep(0.,.10,e);',
' if(a<.002)return vec4(0);',
' vec2 sd=normalize(vec2((SUN.x-u.x)*ASP,(SUN.y-u.y))+1e-4)*.18;',
' float d2=fbm(cp*1.25+w*1.2+sd,o);',
' float sh=clamp(.55+(d-d2)*3.2,0.,1.);',
' float n=nightF(),dd=dayF(),gold=exp(-pow((SUN.z-2.)/6.5,2.));',
' vec3 lit=mix(vec3(.10,.12,.17),vec3(1.,.99,.96),dd);lit=mix(lit,vec3(1.,.66,.42),gold*.85);',
' vec3 dk=mix(vec3(.025,.032,.05),vec3(.56,.62,.72),dd);dk=mix(dk,vec3(.42,.30,.40),gold*.7);',
' float wet=clamp(WX.y*.8+WX.x*.25,0.,.9);lit=mix(lit,lit*.55,wet);dk=mix(dk,dk*.6,wet);',
' vec3 c=mix(dk,lit,sh);',
' float ds=length((u-SUN.xy)*vec2(ASP,1.));c+=SUNC*pow(1.-a,2.)*exp(-ds*4.)*SUN.w*1.4;',
' float dm=length((u-MOON.xy)*vec2(ASP,1.));float mil=.5-.5*cos(MOON.z*6.283);',
' c+=vec3(.55,.65,.85)*(exp(-dm*5.)*.5+(1.-a)*exp(-dm*9.)*.9)*n*MOON.w*mil;',
' c+=vec3(.29,.20,.14)*n*exp(-e*4.5)*exp(-abs(u.x-FX.z)*ASP*1.2)*.45;',
' c+=vec3(.75,.80,1.)*FX.x*(.35+.65*d);',
' return vec4(c,a*.97);}',
'float mtnFar(float x){float q=x*ASP/MS;float r=ridge(q*.75+2.3);',
' float spine=.019+.216*pow(r,1.3)*(.40+.60*vn(vec2(q*.45,1.)));',
' return spine+(.010*vn(vec2(q*28.,2.))+.0042*vn(vec2(q*92.,7.))+.0016*vn(vec2(q*216.,4.)))*(.35+r);}',
'float mtnNear(float x){float q=x*ASP/MS;return .011+.074*pow(fbm(vec2(q*2.2+11.,3.),4.),1.5)+.004*vn(vec2(q*71.,9.));}',
/* everything above the horizon: sky, mountains, distant city plate */
'vec3 scene(vec2 u,float o,bool refl){',
' vec3 c=skyBase(u);vec3 hc=skyBase(vec2(u.x,HZ+.004));',
' float n=nightF(),dd=dayF();',
' if(!refl){',
'  float cov=0.;vec3 sv=stars(u)*n*pow(1.-WX.x,2.)*(1.-WX.z);',
'  vec3 md=MOON.w>.5?moonDisc(u,cov):vec3(0);',
'  c=c+sv*(1.-cov);c=mix(c,c*.25+md,cov);if(cov<1.)c+=md*(1.-cov)*(1.-WX.x*.6);',
' } else { if(MOON.w>.5){float dm=length((u-MOON.xy)*vec2(ASP,1.));c+=vec3(1.,.97,.9)*smoothstep(.023,.019,dm)*(.5-.5*cos(MOON.z*6.283))*1.2*(1.-WX.x);} }',
' float ds=length((u-SUN.xy)*vec2(ASP,1.));',
' c+=SUNC*(smoothstep(.0135,.0105,ds)*5.*(1.-WX.x*.85)+exp(-ds*22.)*.55+exp(-ds*5.)*.22)*SUN.w;',
' vec4 cl=clouds(u,o);c=mix(c,cl.rgb,cl.a);',
' c+=vec3(.28,.36,.55)*FX.x*.35;',
' float y=u.y-HZ;',
' float hf=mtnFar(u.x),hn=mtnNear(u.x),ym=y/MS;',
' if(ym<hf){float q=u.x*ASP/MS;float slope=(mtnFar(u.x+.003*MS/ASP)-hf)*sign(SUN.x-u.x);',
'  float cut=hf-ym;float fold=vn(vec2(q*62.+cut*32.,ym*13.))+ .45*vn(vec2(q*143.-ym*82.,cut*19.));',
'  float lam=clamp(.48+slope*52.+(fold-.72)*.39,.15,1.);',
'  vec3 rock=vec3(.245,.262,.315)*(AMB*.93+SUNC*lam*dd*.76);',
'  float snow=FX.y*smoothstep(.074,.119,hf)*smoothstep(.52,1.14,fold)*(1.-smoothstep(.002,.021,cut));',
'  rock=mix(rock,AMB+SUNC*lam*dd*.78,snow*(.16+.57*dd));',
'  float valley=.25*smoothstep(.005,.079,cut);',
'  c=mix(rock,hc,.38+valley+.10*(1.-dd));}',
' if(ym<hn){float q=u.x*ASP/MS;float f=vn(vec2(q*47.-ym*35.,ym*18.));',
'  float lam=clamp(.51+(mtnNear(u.x+.003*MS/ASP)-hn)*sign(SUN.x-u.x)*62.+(f-.5)*.34,.15,1.);',
'  vec3 rock=vec3(.154,.188,.197)*(AMB*.88+SUNC*lam*dd*.72);',
'  c=mix(rock,hc,.2+.085*(1.-dd)+.21*smoothstep(.0,.036,hn-ym));}',
' vec4 L=texture2D(LAND,u);vec4 M=texture2D(LMASK,u);',
' vec3 warm=vec3(1.,.62,.30);float fl=texture2D(LFL,u).r;',
' if(L.a>.003){',
'  float stone=smoothstep(.035,.17,fl);',
'  float air=mix(M.g,.49,stone);',
'  vec3 ambient=AMB*mix(.54,.72,dd);',
'  vec3 facade=mix(L.rgb,vec3(dot(L.rgb,vec3(.26,.62,.12))),stone*.24);',
'  vec3 lc=facade*(ambient+SUNC*dd*.60);',
'  lc*=1.-stone*(.105+.105*n);',
'  lc=mix(lc,hc,min(.84,air*(.47+.15*(1.-dd))+WX.z*.33));',
'  float trim=smoothstep(.71,.9,fl);',
'  lc+=facade*vec3(1.,.665,.36)*(.048*fl+.042*trim)*FX.w;',
'  c=mix(c,lc,L.a);}',
' c+=warm*(M.r*.59+M.b*.13)*FX.w*(refl?.72:1.);',
' c=mix(c,mix(hc,vec3(.6,.62,.65)*(.25+.75*dd),.5),WX.z*smoothstep(.45,0.,y)*.85);',
' return c;}',
/* water */
'vec2 wgrad(vec2 p,float dist){',
' vec2 g=vec2(0);float am=.25+WX.w*1.1;',
' vec2 D[6];D[0]=vec2(.96,.28);D[1]=vec2(-.6,.8);D[2]=vec2(.3,-.95);D[3]=vec2(.85,-.52);D[4]=vec2(-.95,-.3);D[5]=vec2(.1,1.);',
' for(int i=0;i<6;i++){float k=1.6*pow(1.85,float(i));float A=am*.035/pow(1.7,float(i));A*=exp(-dist*k*.012);',
'  float ph=dot(D[i],p)*k+T*sqrt(k*1.6)*(.55+WX.w*.5);g+=D[i]*A*k*cos(ph);}',
' return g;}',
'void main(){',
' vec2 u=gl_FragCoord.xy/R;vec3 col;',
' if(u.y>=HZ){col=scene(u,6.,false);}',
' else{',
'  float F=1.;vec3 r=vec3((u.x-.5)*ASP,u.y-HZ,-F);float t=1./(HZ-u.y);vec2 P=vec2(r.x*t,-r.z*t);',
'  vec2 g=wgrad(P,P.y);',
'  if(WX.y>.02){vec2 rp=P*vec2(2.2,1.6);vec2 id=floor(rp);vec2 f=fract(rp)-.5;float h=h21(id);',
'   if(h<WX.y*.85){float age=fract(T*(.7+h)+h*13.);vec2 cc=vec2(h21(id+1.3),h21(id+4.1))-.5;float dd=length(f-cc*.6);',
'    float ring=sin((dd-age*.45)*60.)*exp(-abs(dd-age*.45)*18.)*(1.-age);g+=normalize(f-cc*.6+1e-4)*ring*.25*exp(-P.y*.05);}}',
'  vec3 N=normalize(vec3(-g.x,1.,-g.y));vec3 rd=normalize(r);vec3 rr=reflect(rd,N);rr.y=max(rr.y,.0005);',
'  vec2 ru=vec2(.5+rr.x/(-rr.z)*F/ASP,HZ+rr.y/(-rr.z)*F);ru.y=min(ru.y,.995);',
'  vec3 rc=scene(ru,3.,true);rc*=1.-.39*nightF()*smoothstep(.012,.255,HZ-u.y);',
'  float ct=clamp(dot(-rd,N),0.,1.);float fr=.02+.98*pow(1.-ct,5.);fr=mix(fr,1.,.22);',
'  float dd=dayF(),n=nightF();',
'  vec3 deep=mix(vec3(.004,.016,.03),vec3(.03,.12,.15),dd);deep=mix(deep,vec3(.10,.07,.07),exp(-pow((SUN.z-2.)/6.,2.))*.6);',
'  deep*=(1.-WX.y*.3);',
'  col=mix(deep,rc,clamp(fr,0.,1.));',
'  vec3 Ls=normalize(vec3((SUN.x-.5)*ASP,SUN.y-HZ,-F));float sp=max(dot(rr,Ls),0.);',
'  col+=SUNC*(pow(sp,1400.)*28.+pow(sp,160.)*1.1)*SUN.w*(1.-WX.x*.75);',
'  if(MOON.w>.5){vec3 Lm=normalize(vec3((MOON.x-.5)*ASP,MOON.y-HZ,-F));float sm=max(dot(rr,Lm),0.);',
'   col+=vec3(.75,.82,1.)*(pow(sm,1500.)*9.+pow(sm,180.)*.35)*(.5-.5*cos(MOON.z*6.283))*(1.-WX.x*.8)*n;}',
'  col*=mix(.82,1.,smoothstep(0.,.02,HZ-u.y));',
' }',
' col=max(col,0.);col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);',
' col=pow(col,vec3(.92));',
' col+=(h21(gl_FragCoord.xy+fract(T)*91.)-.5)/255.;',
' gl_FragColor=vec4(col,1.);}'
].join('\n');

/* ------------------------------------------------------------------ CSS */
var CSS = [
'.bk-scene.bksky-on{background:#061428!important;overflow:hidden!important}',
'.bk-scene.bksky-on>canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}',
'.bk-scene.bksky-on>.bksky-gl{z-index:1}.bk-scene.bksky-on>.bksky-fx{z-index:2}',
'.bk-scene.bksky-on>.bksky-fade{position:absolute;inset:0;z-index:3;pointer-events:none;background:linear-gradient(180deg,rgba(4,16,32,.30) 0%,rgba(4,16,32,0) 18%,rgba(4,16,32,0) 80%,rgba(4,19,36,.85) 100%),linear-gradient(90deg,rgba(4,16,32,.50) 0%,rgba(4,16,32,.26) 30%,rgba(4,16,32,.03) 48%,transparent 60%)}',
'.bksky-pill{position:absolute;right:18px;bottom:22px;z-index:6;display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(6,20,38,.56);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#eef4fc;font:600 12px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer;box-shadow:0 10px 24px -12px rgba(0,0,0,.75);transition:background .2s,border-color .2s,transform .2s;white-space:nowrap}',
'.bksky-pill:hover{background:rgba(10,30,56,.78);border-color:rgba(239,210,145,.55);transform:translateY(-1px)}',
'.bksky-pill i{font-style:normal;font-size:14px;line-height:1}.bksky-pill small{color:#efd291;font-weight:700;font-size:11px}',
'html[dir="rtl"] .bksky-pill{right:auto;left:18px}',
'@media (max-width:600px){.bksky-pill{bottom:8px;right:4px;padding:6px 11px;font-size:11px}html[dir="rtl"] .bksky-pill{left:4px}}'
].join('\n');

/* ------------------------------------------------------------------ state */
var PRESETS = {
  day:    { sunAlt: 34, sunAz: 195, moonAlt: -20, moonAz: 90, phase: .5, cloud: .22, rain: 0, snow: 0, storm: 0, fog: 0, wind: .25, key: 'clear', icon: '\u2600', en: 'Sunny day', ar: '\u064a\u0648\u0645 \u0645\u0634\u0645\u0633' },
  sunset: { sunAlt: 2.2, sunAz: 238, moonAlt: -10, moonAz: 90, phase: .5, cloud: .34, rain: 0, snow: 0, storm: 0, fog: 0, wind: .2, key: 'clear', icon: '\ud83c\udf05', en: 'Golden sunset', ar: '\u063a\u0631\u0648\u0628 \u0630\u0647\u0628\u064a' },
  night:  { sunAlt: -38, sunAz: 330, moonAlt: 22, moonAz: 209, phase: .36, cloud: .12, rain: 0, snow: 0, storm: 0, fog: 0, wind: .15, key: 'clearN', icon: '\ud83c\udf19', en: 'Starry night', ar: '\u0644\u064a\u0644\u0629 \u0645\u0631\u0635\u0639\u0629 \u0628\u0627\u0644\u0646\u062c\u0648\u0645' },
  cloudy: { sunAlt: 26, sunAz: 200, moonAlt: -20, moonAz: 90, phase: .5, cloud: .82, rain: 0, snow: 0, storm: 0, fog: 0, wind: .45, key: 'cloudy', icon: '\u2601', en: 'Cloudy', ar: '\u063a\u0627\u0626\u0645' },
  rain:   { sunAlt: 20, sunAz: 215, moonAlt: -20, moonAz: 90, phase: .5, cloud: .95, rain: .85, snow: 0, storm: 0, fog: .15, wind: .55, key: 'rain', icon: '\u2614', en: 'Rainy', ar: '\u0645\u0645\u0637\u0631' },
  storm:  { sunAlt: -8, sunAz: 250, moonAlt: -20, moonAz: 90, phase: .5, cloud: 1, rain: 1, snow: 0, storm: 1, fog: .1, wind: .9, key: 'storm', icon: '\u26c8', en: 'Thunderstorm', ar: '\u0639\u0627\u0635\u0641\u0629' },
  snow:   { sunAlt: 12, sunAz: 205, moonAlt: -20, moonAz: 90, phase: .5, cloud: .92, rain: 0, snow: .9, storm: 0, fog: .25, wind: .3, key: 'snow', icon: '\u2744', en: 'Snowy', ar: '\u062b\u0644\u062c\u064a' }
};
var MODES = ['live', 'day', 'sunset', 'night', 'cloudy', 'rain', 'storm', 'snow'];
var KEYS = ['sunAlt', 'sunAz', 'moonAlt', 'moonAz', 'phase', 'cloud', 'rain', 'snow', 'storm', 'fog', 'wind'];

/* 27 Dec 2026 (Claude): building the shader froze the page for about 3 s on a first visit, because the page waited for the graphics card.
   Now the browser builds it in the background and the sky starts when it is ready; until then the normal picture stays. Old browsers work as before. */
var WARM = null, GLO = { alpha: false, antialias: false, depth: false, premultipliedAlpha: false, powerPreference: 'low-power' };
function warm(done) {
  var c, gl, x, p, t0 = performance.now();
  try {
    c = document.createElement('canvas'); gl = c.getContext('webgl', GLO); x = gl && gl.getExtension('KHR_parallel_shader_compile'); if (!x) return done();
    p = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (a) { var o = gl.createShader(a[0]); gl.shaderSource(o, a[1]); gl.compileShader(o); gl.attachShader(p, o); }); gl.linkProgram(p); gl.flush();
  } catch (e) { return done(); }
  (function look() {
    if (gl.isContextLost()) return done();
    if (!gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR) && performance.now() - t0 < 30000) return setTimeout(look, 60);
    WARM = { gc: c, gl: gl, p: p }; done();
  })();
}

function BKSky(hero, scene) {
  var self = this;
  this.hero = hero; this.scene = scene;
  this.mode = 'live'; this.wx = null;
  this.cur = null; this.tgt = null;
  this.flash = 0; this.flashT = 4; this.bolt = null;
  this.running = false; this.visible = true;
  this.chk = 0; this.quality = 1; this.frameAcc = 0; this.frameN = 0;
  this.lastLightKey = '';

  var st = document.createElement('style'); st.id = 'bksky-style'; st.textContent = CSS; document.head.appendChild(st);
  this.gc = WARM ? WARM.gc : document.createElement('canvas'); this.gc.className = 'bksky-gl';
  this.fc = document.createElement('canvas'); this.fc.className = 'bksky-fx';
  this.fade = document.createElement('div'); this.fade.className = 'bksky-fade';
  var gl = null;
  try { gl = this.gc.getContext('webgl', GLO) || this.gc.getContext('experimental-webgl'); } catch (e) {}
  if (gl) { this.gc.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.lost = true; }, false);
    this.gc.addEventListener('webglcontextrestored', function () { self.lost = false; if (self.initGL(self.gl)) { self.drawLand(); self.kick(); } }, false); }
  if (!gl || !this.initGL(gl)) { this.failed = true; st.parentNode.removeChild(st); return; }
  scene.classList.add('bksky-on');
  scene.appendChild(this.gc); scene.appendChild(this.fc); scene.appendChild(this.fade);
  this.ctx = this.fc.getContext('2d');
  this.landC = document.createElement('canvas'); this.maskC = document.createElement('canvas');
  this.palmC = document.createElement('canvas'); this.pctx = this.palmC.getContext('2d');
  this.bankC = document.createElement('canvas'); this.bankL = document.createElement('canvas');
  this.frontC = document.createElement('canvas'); this.frontL = document.createElement('canvas');

  this.pill = document.createElement('button'); this.pill.type = 'button'; this.pill.className = 'bksky-pill';
  this.pill.title = 'Live weather for your area - click to preview other skies';
  this.pill.onclick = function () { self.setMode(MODES[(MODES.indexOf(self.mode) + 1) % MODES.length]); };
  hero.appendChild(this.pill);

  this.reduce = false; try { this.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  this.resize();
  var to; window.addEventListener('resize', function () { clearTimeout(to); to = setTimeout(function () { self.resize(); }, 120); });
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { self.visible = es[0].isIntersecting; self.kick(); }).observe(scene);
  document.addEventListener('visibilitychange', function () { self.kick(); });
  window.addEventListener('bkteach:languagechange', function () { self.updatePill(); });

  var q = (location.search.match(/[?&]bksky=(\w+)/) || [])[1];
  this.tgt = this.liveState(); this.cur = copy(this.tgt);
  if (q && PRESETS[q]) this.setMode(q, true); else this.updatePill();
  loadWeather(function (d) { if (d) { self.wx = d; if (self.mode === 'live') { self.tgt = self.liveState(); } self.updatePill(); } });
  setInterval(function () { if (self.mode === 'live') self.tgt = self.liveState(); }, 30e3);
  this.t0 = performance.now(); this.kick();
}
function copy(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }

BKSky.prototype.liveState = function () {
  var w = this.wx, loc = w || FALLBACK, now = Date.now();
  var s = sunAt(now, loc.lat, loc.lon), m = moonAt(now, loc.lat, loc.lon);
  var c = w ? wxFromCode(w.code, w.cover, w.wind, w.precip) : wxFromCode(1, 25, 12, 0);
  var o = { sunAlt: s.alt, sunAz: s.az, moonAlt: m.alt, moonAz: m.az, phase: m.phase, cloud: c.cloud, rain: c.rain, snow: c.snow, storm: c.storm, fog: c.fog, wind: c.wind, key: c.key, icon: c.icon };
  if (s.alt < -6 && o.key === 'clear') { o.key = 'clearN'; o.icon = m.alt > 0 ? '\ud83c\udf19' : '\u2728'; }
  return o;
};
BKSky.prototype.setMode = function (m, instant) {
  this.mode = m;
  this.tgt = m === 'live' ? this.liveState() : copy(PRESETS[m]);
  if (m === 'storm') this.flashT = .6;
  if (instant) this.cur = copy(this.tgt);
  this.updatePill(); this.kick();
};
BKSky.prototype.updatePill = function () {
  var ar = (document.documentElement.lang || '').indexOf('ar') === 0, t = this.tgt, txt;
  if (this.mode === 'live') {
    var c = COND[t.key] || COND.clear, w = this.wx;
    txt = (w ? w.temp + '\u00b0C \u00b7 ' + (w.city ? w.city + ' \u00b7 ' : '') : '') + c[ar ? 1 : 0];
    this.pill.innerHTML = '<i>' + t.icon + '</i><span></span><small>\u00b7 ' + (ar ? '\u0645\u0628\u0627\u0634\u0631' : 'Live') + '</small>';
  } else {
    var p = PRESETS[this.mode]; txt = ar ? p.ar : p.en;
    this.pill.innerHTML = '<i>' + p.icon + '</i><span></span><small>\u00b7 ' + (ar ? '\u0645\u0639\u0627\u064a\u0646\u0629' : 'Preview') + '</small>';
  }
  this.pill.querySelector('span').textContent = txt;
};

/* --------------------------------------------------------------- WebGL setup */
BKSky.prototype.initGL = function (gl) {
  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { window.__bkskyErr = gl.getShaderInfoLog(o); return null; } return o; }
  var p = WARM && WARM.gl === gl ? WARM.p : null; WARM = null;
  if (!p) { var v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS); if (!v || !f) return false;
  p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); }
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
  gl.useProgram(p);
  var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['R', 'T', 'HZ', 'ASP', 'MS', 'SUN', 'MOON', 'WX', 'FX', 'SUNC', 'AMB', 'HOR', 'LAND', 'LMASK', 'LFL'].forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
  this.gl = gl; this.U = U;
  this.texL = this.mkTex(0); this.texM = this.mkTex(1); this.texF = this.mkTex(2);
  gl.uniform1i(U.LAND, 0); gl.uniform1i(U.LMASK, 1); gl.uniform1i(U.LFL, 2);
  return true;
};
BKSky.prototype.mkTex = function (unit) {
  var gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return t;
};
BKSky.prototype.upload = function (unit, tex, cv) {
  var gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
};

/* --------------------------------------------------------------- layout */
BKSky.prototype.resize = function () {
  var r = this.scene.getBoundingClientRect();
  var W = Math.max(300, Math.round(r.width)), H = Math.max(260, Math.round(r.height));
  this.W = W; this.H = H;
  var dpr = window.devicePixelRatio || 1;
  var weak = window.__bkskyWeak, phone = W <= 640;
  this.dpr2 = Math.min(dpr, phone ? (weak ? 2 : 2.5) : window.__bkskyPatch2 ? (weak ? 1 : 1.5) : 2);
  var gs = Math.min(dpr, phone ? 1.7 : 1.15) * this.quality;
  this.gc.width = Math.round(W * gs); this.gc.height = Math.round(H * gs);
  this.fc.width = Math.round(W * this.dpr2); this.fc.height = Math.round(H * this.dpr2);
  [this.palmC, this.bankC, this.bankL, this.frontC, this.frontL].forEach(function (c) { c.width = this.fc.width; c.height = this.fc.height; }, this);
  var s = phone ? Math.min(W / 600, H / 700) : Math.min(H / 700, W / 520), low = 0; this.s = s; this.ms = phone ? 700 * s / H : 1;
  if (phone) { var bt = this.hero.querySelector('.ac-primary'), br = bt && bt.getBoundingClientRect(); low = br && br.height ? br.bottom - r.top : H * .54; }
  this.low = low;
  HY = phone ? 1 - clamp((low + 262 * s) / H, .6, .8) : .47;
  this.yh = H * (1 - HY);
  /* shoreline of the right-hand bank (in css px) */
  var R = W, yh = this.yh, hs = s;
  this.shore = [[R + 20, yh + 14 * s], [R - 140 * hs, yh + 22 * s], [R - 300 * hs, yh + 58 * s], [R - 420 * hs, yh + 112 * s], [R - 520 * hs, yh + 200 * s], [R - 600 * hs, H + 30]];
  this.palms = [
    { x: R - 36 * s, y: yh + 18 * s, h: 196 * s, lean: 10 * s, sc: .62 * s, ph: 3.1, seed: 37 },
    { x: R - (phone ? 252 * s : Math.min(252 * s, W * .173)), y: yh + 72 * s, h: 272 * s, lean: -12 * s, sc: phone ? .80 * s : Math.min(.80 * s, W * .00078), ph: 0.3, seed: 11 },
    { x: R - (phone ? 129 * s : Math.min(129 * s, W * .091)), y: yh + 40 * s, h: 236 * s, lean: 23 * s, sc: phone ? .74 * s : Math.min(.74 * s, W * .00069), ph: 1.9, seed: 23 }
  ];
  this.cityX = phone ? (R - 492 * s) / W : clamp((R - 492 * s) / W, .603, .69);
  this.buildPalms();
  this.drawLand();
  this.drawBank();
  this.lastLightKey = '';
  this.renderOnce = true; this.kick();
};

/* --------------------------------------------------------------- distant Marrakech skyline */
BKSky.prototype.drawLand = function () {
  var W = this.W, H = this.H, s = this.s;
  var k = Math.min(W <= 640 ? 2 : 1.5, this.dpr2), cw = Math.round(W * k), ch = Math.round(H * k);
  var L = this.landC, M = this.maskC, FLc = this.flC || (this.flC = document.createElement('canvas')); L.width = M.width = FLc.width = cw; L.height = M.height = FLc.height = ch;
  var l = L.getContext('2d'), m = M.getContext('2d'), fq = FLc.getContext('2d');
  l.setTransform(k, 0, 0, k, 0, 0); m.setTransform(k, 0, 0, k, 0, 0); fq.setTransform(k, 0, 0, k, 0, 0); fq.fillStyle = '#000'; fq.fillRect(0, 0, W, H);
  var yh = this.yh, r = rng(4242), cx = this.cityX * W;
  m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
  function box(x, y, w, h, col, haze) { l.fillStyle = col; l.fillRect(x, y, w, h); m.fillStyle = 'rgb(0,' + Math.round(haze * 255) + ',0)'; m.fillRect(x, y, w, h); }
  function win(x, y, w, h, a) { m.fillStyle = 'rgba(255,0,0,' + a + ')'; m.fillRect(x, y, w, h); }
  var u = s * 1.05;
  /* Receding terraces behind the promenade, painted once per resize. */
  var brick=rng(1943),west=cx-525*u,east=Math.min(W+25*u,cx+575*u);
  for(var dx=west;dx<east;){
    var dw=(6.5+brick()*16)*u, dh=(7+brick()*11+Math.sin(dx/(u*42))*3)*u;
    if(brick()<.13)dh+=u*5;
    var dy=yh-dh;
    box(dx,dy,dw,dh+1,brick()>.5?'#ab9c90':'#95877e',.81);
    box(dx+dw*.69,dy,dw*.31,dh,'#7a7371',.79);
    if(brick()<.52)box(dx+dw*.19,dy-2*u,dw*.48,2*u,'#b5a492',.77);
    if(brick()<.42)win(dx+dw*.31,dy+2*u,1.2*u,1.1*u,.25+brick()*.22);
    dx+=dw*.93;
  }
  /* far low town band */
  var x0 = cx - 330 * u, x1 = Math.min(W + 10, cx + 420 * u);
  for (var x = x0; x < x1;) {
    var bw = (8 + r() * 22) * u, bh = (4 + r() * 9) * u;
    box(x, yh - bh, bw, bh + 2, r() > .5 ? '#a8836a' : '#9c7862', 0.75);
    if (r() > .55) win(x + bw * r() * .8, yh - bh * .6, 1.3 * u, 1.3 * u, .6 + r() * .4);
    x += bw * (0.75 + r() * 0.3);
  }
  /* city wall with towers */
  var wy = yh - 7 * u;
  box(x0 - 20 * u, wy, x1 - x0 + 40 * u, 7 * u + 2, '#b0805f', 0.55);
  for (var tx = x0; tx < x1; tx += (38 + r() * 20) * u) box(tx, wy - 4 * u, 7 * u, 11 * u, '#a97a5b', 0.55);
  for (var mx = x0; mx < x1; mx += 4 * u) box(mx, wy - 1.8 * u, 2.2 * u, 1.8 * u, '#a97a5b', 0.55);
  /* mid houses, domes, small palms */
  for (var i = 0; i < 70; i++) {
    var hx = x0 + r() * (x1 - x0), hw = (10 + r() * 26) * u, hh = (6 + r() * 16) * u;
    if (Math.abs(hx - cx) < 32 * u) continue;
    var by=yh-hh-3*u, stone=['#c5ac94','#b09d89','#c8b9a5','#baa393','#a99a91'][i%5];
    box(hx,by,hw,hh+3*u,stone,.47);
    var side=hw*(.15+.15*brick());
    box(hx+hw-side,by,side,hh+3*u,'#84766c',.50);
    box(hx-.25*u,by,hw+.55*u,1.05*u,'#ddccaf',.49);
    if(brick()>.35){var sw=hw*(.21+.25*brick()),sh=(1.5+brick()*3.2)*u,sx=hx+hw*.17;
      box(sx,by-sh,sw,sh,'#c6b39a',.5);box(sx+.7*sw,by-sh,.3*sw,sh,'#918073',.5);
      if(brick()<.42)box(sx+sw*.35,by-sh-2.9*u,.48*u,3*u,'#615956',.51);
    }
    var nw=Math.max(1,Math.floor((hw-side)/(4.15*u))),rows=Math.max(1,Math.floor(hh/(5.4*u)));
    for(var row=0;row<rows;row++){
      var wy2=by+2.1*u+row*5.25*u;
      for(var j=0;j<nw;j++){
        var wx2=hx+(j+.5)*(hw-side)/nw-.75*u;
        box(wx2,wy2,1.5*u,2.32*u,brick()<.4?'#70675b':'#5c5b55',.47);
        if(brick()<.235)win(wx2+.1*u,wy2+.24*u,1.24*u,1.8*u,.18+brick()*.55);
      }
      if(row&&brick()<.39)box(hx+.4*u,wy2+2.5*u,hw-side,.71*u,'#dcc09f',.48);
    }
  }
  function dome(x, y, rad, col) { l.fillStyle = col; l.beginPath(); l.arc(x, y, rad, Math.PI, 0); l.fill(); m.fillStyle = 'rgb(0,100,0)'; m.beginPath(); m.arc(x, y, rad, Math.PI, 0); m.fill(); }
  dome(cx - 190 * u, yh - 16 * u, 9 * u, '#e9e2d4'); box(cx - 199 * u, yh - 16 * u, 18 * u, 14 * u, '#e3dccd', .4);
  dome(cx + 230 * u, yh - 13 * u, 7 * u, '#e9e2d4'); box(cx + 223 * u, yh - 13 * u, 14 * u, 11 * u, '#e3dccd', .4);
  function sil(x, y, h, sc) { /* tiny far palm silhouette */
    l.strokeStyle = '#4c4a38'; l.lineWidth = 1.4 * sc; l.beginPath(); l.moveTo(x, y); l.quadraticCurveTo(x + 2 * sc, y - h * .5, x + 1 * sc, y - h); l.stroke();
    l.fillStyle = '#3f4a33';
    for (var f = 0; f < 9; f++) { var a = -Math.PI + f / 8 * Math.PI + (r() - .5) * .2, len = (7 + r() * 4) * sc;
      l.beginPath(); l.moveTo(x + 1 * sc, y - h); l.quadraticCurveTo(x + Math.cos(a) * len * .6, y - h + Math.sin(a) * len * .6 - 2 * sc, x + Math.cos(a) * len, y - h + Math.sin(a) * len * .5 + len * .35);
      l.lineTo(x + 1 * sc, y - h + 1.5 * sc); l.fill(); }
    m.fillStyle = 'rgb(0,90,0)'; m.fillRect(x - 12 * sc, y - h - 10 * sc, 24 * sc, h + 10 * sc);
  }
  for (var p = 0; p < 26; p++) { var px = x0 + r() * (x1 - x0); if (Math.abs(px - cx) < 39 * u) continue; sil(px, yh + 1, (16 + r() * 18) * u, u * (0.8 + r() * .5)); }
  /* waterfront promenade lamps (night) */
  for (var lp = x0 - 40 * u; lp < x1; lp += (16 + r() * 10) * u) {
    l.fillStyle = '#3a3530'; l.fillRect(lp, yh - 9 * u, .9 * u, 9 * u);
    m.fillStyle = 'rgba(255,0,0,.95)'; m.beginPath(); m.arc(lp + .45 * u, yh - 9.5 * u, 1.04 * u, 0, 7); m.fill();
    m.fillStyle = 'rgba(0,0,255,.23)'; m.beginPath(); m.arc(lp + .45 * u, yh - 9.5 * u, 4 * u, 0, 7); m.fill();
  }
  for (var ww = 0; ww < 28; ww++) { var wx = x0 + r() * (x1 - x0); if (Math.abs(wx - cx) < 48 * u) continue; win(wx, yh - (3 + r() * 6) * u, 1.4 * u, 1.8 * u, .35 + r() * .5); }
  /* Casablanca waterfront | Hassan II inspired stonework, tiled cornices, lantern and arcades. */
  var towerScale = .77*Math.min(u, W*.0017, yh/322), detail = rng(1137);
  [l,m,fq].forEach(function(c){c.save(); c.translate(cx,yh); c.scale(towerScale,towerScale);});
  (function(){
    function rect(x,y,w,h,col,power){l.fillStyle=col;l.fillRect(x,y,w,h);m.fillStyle='#000c00';m.fillRect(x,y,w,h);fq.fillStyle='rgb('+power+','+power+','+power+')';fq.fillRect(x,y,w,h);}
    function poly(pts,col,lum){[l,m,fq].forEach(function(c,i){c.beginPath();for(var j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);c.closePath();c.fillStyle=[col,'#000a00','rgb('+lum+','+lum+','+lum+')'][i];c.fill()})}
    function line(x,y,X,Y,w,col){l.beginPath();l.moveTo(x,y);l.lineTo(X,Y);l.lineWidth=w;l.strokeStyle=col;l.stroke()}
    function arch(x,y,w,h,col,power){var r=w/2,b=y+Math.min(w*.74,h*.53);[l,m,fq].forEach(function(c,i){c.beginPath();c.moveTo(x-r,y+h);c.lineTo(x-r,b);c.bezierCurveTo(x-r*1.17,b-w*.35,x-r*.72,y+w*.15,x,y);c.bezierCurveTo(x+r*.72,y+w*.15,x+r*1.17,b-w*.35,x+r,b);c.lineTo(x+r,y+h);c.closePath();c.fillStyle=[col,'#000900','rgb('+power+','+power+','+power+')'][i];c.fill()})}
    function tile(x,y,w,h,step){l.save();l.beginPath();l.rect(x,y,w,h);l.clip();for(var v=x-h;v<x+w+h;v+=step){line(v,y,v+h*.58,y+h,.72,'#e4c693');line(v,y,v-h*.58,y+h,.72,'#d2af7c')}l.restore()}
    function band(x,y,w,h){rect(x,y,w,h,'#105d57',120);for(var i=x+.7;i<x+w-.5;i+=2.7)rect(i,y+.7,1.25,h-1.4,'#60b3a3',160);rect(x-.7,y-.8,w+1.4,.9,'#fff0c5',201);rect(x-.5,y+h,w+1,.85,'#dbb477',202)}
    function canopy(x,y,w,h){poly([x,y,x+h*1.55,y-h,x+w-h*1.55,y-h,x+w,y],'#16675b',84);poly([x,y,x+h*1.55,y-h,x+h*2.5,y],'#237f6c',91);for(var i=x+h*1.6;i<x+w-h*1.5;i+=2.2)line(i,y-h,i-1,y,.55,'#16473d');rect(x-1,y,w+2,1.5,'#ffe6b6',214);rect(x+1,y+1.5,w-2,1.4,'#594437',54);line(x+h*1.5,y-h,x+w-h*1.5,y-h,.85,'#a8c494')}
    /* Terraced roof and colonnade, set back behind the tower. */
    rect(-44,-24,200,24,'#b8aa92',96);rect(15,-39,119,38,'#e6d6b4',142);canopy(11,-40,125,12);
    for(var i=0;i<9;i++){var x=21+i*12.3;arch(x,-33,9.5,24,'#8a735e',88);arch(x,-31,7.8,22,'#213d41',53);for(var t=-1;t<2;t++){arch(x+2.2*t,-25,1.5,11,'#cbaf87',159);win(x+2.2*t-.52,-24,1.05,8,.15+detail()*.26)}rect(x+5,-36,1.8,29,'#fff1cc',201);rect(x+4,-29,3.7,1.6,'#bc9057',171)}
    rect(15,-38,116,2,'#337665',111);rect(14,-12,139,11,'#d9c5a5',183);
    for(var i=0;i<22;i++){var ax=19+i*6.1;arch(ax,-10.9,4.2,8.5,'#27353d',28);win(ax-1,-8.5,2,5,.09+detail()*.19)}
    function gate(x,y,w){rect(x,y,w,-y-1,'#e9d8b4',178);band(x,y+2,w,2.4);rect(x+.5,y+6,w-1,1.1,'#c2995d',188);arch(x+w/2,y+9,w*.76,-y-10,'#9c7146',136);arch(x+w/2,y+10.7,w*.66,-y-12,'#fff3cc',184);arch(x+w/2,y+12.5,w*.56,-y-14,'#1b3f45',53);for(var j=-1;j<=1;j++){arch(x+w/2+j*w*.15,y+21,w*.115,-y-23,'#b38b5c',164);win(x+w/2+j*w*.15-.6,y+24,1.2,-y-27,.43)}rect(x,y,1.8,-y,'#fff3cd',209);rect(x+w-2,y,2,-y,'#886952',106);canopy(x-1,y-2,w+2,4)}
    gate(105,-39,23);gate(39,-47,25);gate(-41,-29,19);
    /* Main shaft, side elevation and vertical carved stone ribs. */
    rect(-18,-173,36,172,'#eee1c4',183);rect(8,-173,10,172,'#958672',101);
    rect(-16,-167,22,155,'#d4b993',170);rect(-14,-162,18,148,'#fbebca',185);rect(10,-164,6.5,151,'#867a68',100);
    for(var y=-160;y<-9;y+=3.75){line(-18,y,8,y,.35,'#ad926765');line(8,y,18,y-.45,.38,'#54473388')}
    for(var f=0;f<2;f++){var x=f?13:-5,w=f?5:17;
      rect(x-w/2,-145,w,55,f?'#44645a':'#427e70',f?102:149);tile(x-w/2,-145,w,55,f?3:5.1);
      for(var j=0;j<3;j++){var y=-140+j*17;arch(x,y,w*.47,11,'#e6c58a',166);arch(x,y+1,w*.32,9,'#172f34',44);win(x-.62,y+2,1.25,6,.28)}
      arch(x,-84,w,43,f?'#786654':'#ba915e',f?68:144);arch(x,-81,w*.83,40,'#ecd6af',f?96:170);arch(x,-78,w*.64,37,'#52756c',105);tile(x-w*.31,-69,w*.62,28,3.6);
      arch(x,-64,w*.34,14,'#19343a',49);win(x-.55,-61,1.1,9,.33);
      for(var z=-1;z<=1;z++)arch(x+z*w*.32,-160,w*.225,10,'#21383b',53);
    }
    for(var j=0;j<4;j++){var xx=[-18,-15,6,16.8][j];rect(xx,-169,1.25,166,j===3?'#ccb38a':'#fff4cf',j===3?151:219)}
    band(-18,-170,36,6);band(-17,-89,25,2.4);band(-16,-40,24,2.5);
    rect(-20,-175,40,3.3,'#fce9c0',208);rect(-19,-172,38,1.3,'#725638',90);
    for(var j=0;j<12;j++)rect(-19+j*3.25,-178,2,3.1,'#f5e2b9',186);
    rect(-10,-202,20,27,'#edd2a2',183);rect(4,-202,6,27,'#b3966d',123);
    for(var j=0;j<3;j++){arch(-7+j*4.1,-195,2.9,14,'#143534',51);win(-7.5+j*4.1,-192,1.2,9,.43)}arch(7,-195,2.5,13,'#2a4543',64);
    band(-10,-202,20,4);band(-10,-180,20,2);canopy(-11,-204,22,7);
    rect(-.56,-229,1.12,19,'#eab04c',217);[3.15,2.2,1.32].forEach(function(rad,i){var cy=[-214,-220.4,-225][i];l.fillStyle='#ffd279';l.beginPath();l.arc(0,cy,rad,0,6.29);l.fill();win(-rad*.56,cy-rad*.74,rad,rad*1.5,.95)});
    arch(-5,-32,15,31,'#ad8557',126);arch(-5,-30,12,29,'#fae9c6',176);arch(-5,-27,9,26,'#1a3b3a',64);win(-7,-22,4,17,.47);
    rect(-47,-3,205,3.8,'#5c5149',61);rect(-47,-5,205,1.8,'#e9cd97',181);
    for(var j=-45;j<159;j+=11){win(j,-5.4,1.3,1.3,.65);m.fillStyle='rgba(0,0,255,.25)';m.beginPath();m.arc(j+.7,-4.8,2.7,0,6.29);m.fill()}
    m.globalCompositeOperation='lighter';m.filter='blur('+Math.max(3,Math.round(k*towerScale*5))+'px)';m.fillStyle='rgba(0,0,255,.038)';m.fillRect(-16,-196,31,190);m.fillStyle='rgba(0,0,255,.072)';m.fillRect(-44,-10,191,10);
  })();
  [l,m,fq].forEach(function(c){c.restore()});
  m.globalCompositeOperation='lighter';
  m.filter = 'blur(' + Math.round(24 * u) + 'px)';
  m.fillStyle = 'rgba(0,0,200,.19)'; m.fillRect(x0, yh - 16 * u, x1 - x0, 16 * u);
  m.filter = 'none'; m.globalCompositeOperation = 'source-over';
  this.upload(0, this.texL, L); this.upload(1, this.texM, M); this.upload(2, this.texF, FLc);
};

/* --------------------------------------------------------------- palms (geometry) */
BKSky.prototype.buildPalms = function () {
  this.palms.forEach(function (P) {
    var r = rng(P.seed * 7919), fr = [];
    var n = 34;
    for (var i = 0; i < n; i++) {
      var az = (i / n) * Math.PI * 2 + (r() - .5) * .35;
      var tier = r();
      var elev = tier < .25 ? lerp(.55, .95, r()) : tier < .7 ? lerp(.05, .5, r()) : lerp(-.45, .0, r());
      var lf = [], m = 34;
      for (var j = 3; j < m; j++) { var t = j / m; lf.push({ t: t, len: Math.sin(Math.pow(t, .8) * Math.PI) * (.5 + r() * .25) * (1 - t * .35), ang: .5 + r() * .25, fl: r() * 6.28, sd: r() }); }
      fr.push({ az: az, elev: elev, len: (150 + r() * 50) * P.sc, stiff: .6 + r() * .5, ph: r() * 6.28, lf: lf, tone: r() });
    }
    fr.sort(function (a, b) { return Math.sin(a.az) - Math.sin(b.az); });
    var dead = [];
    for (var d = 0; d < 7; d++) dead.push({ az: (d / 7) * Math.PI * 2 + r(), len: (70 + r() * 40) * P.sc, ph: r() * 6 });
    P.fronds = fr; P.dead = dead;
    P.scars = []; for (var k = 0; k < 60; k++) P.scars.push(r());
  }, this);
};

/* --------------------------------------------------------------- lighting (JS side, mirrors shader) */
BKSky.prototype.light = function (c) {
  var a = c.sunAlt;
  var day = sstep(-4, 8, a), night = 1 - sstep(-15, -3, a), gold = Math.exp(-Math.pow((a - 2) / 6.5, 2)), civ = Math.exp(-Math.pow((a + 4) / 4.5, 2));
  var cl = c.cloud;
  var sunc = [lerp(1.0, 1.0, day), lerp(.42, .93, sstep(0, 25, a)), lerp(.16, .82, sstep(0, 30, a))];
  var sv = sstep(-1.5, .8, a) * (1 - cl * .92);
  var sunI = day * (1 - cl * .75);
  var amb = [lerp(.10, .50, day), lerp(.12, .55, day), lerp(.20, .63, day)];
  amb = [amb[0] + gold * .16 + civ * .10, amb[1] + gold * .06 + civ * .04, amb[2] + civ * .10];
  var moonI = c.moonAlt > 0 ? (0.5 - 0.5 * Math.cos(c.phase * 6.283)) * sstep(0, 12, c.moonAlt) * (1 - cl * .8) : 0;
  amb = [amb[0] + moonI * night * .07, amb[1] + moonI * night * .09, amb[2] + moonI * night * .14];
  var lt = sstep(3, -5, a) * (1 - cl * .3); amb = [amb[0] + lt * .07, amb[1] + lt * .04, amb[2] + lt * .015];
  var dim = 1 - c.rain * .25 - c.storm * .2;
  return { day: day, night: night, gold: gold, civ: civ, sunc: sunc, sunVis: sv, sunI: sunI, amb: [amb[0] * dim, amb[1] * dim, amb[2] * dim], moonI: moonI };
};
BKSky.prototype.screenPos = function (alt, az) {
  var dx = (((az - VIEW_AZ) + 540) % 360 - 180) * D2R * AZK;
  return [0.5 + dx / (this.W / this.H), HY + alt * D2R * ALTK];
};

/* --------------------------------------------------------------- bank + plants (albedo caches, relit by multiply) */
BKSky.prototype.drawBank = function () {
  var W = this.W, H = this.H, s = this.s, k = this.dpr2, sh = this.shore, yh = this.yh;
  var b = this.bankC.getContext('2d'), f = this.frontC.getContext('2d');
  [b, f].forEach(function (c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.fc.width, this.fc.height); c.setTransform(k, 0, 0, k, 0, 0); }, this);
  var r = rng(777);
  function shorePath(c) { c.beginPath(); c.moveTo(sh[0][0], sh[0][1]);
    for (var i = 1; i < sh.length - 1; i++) { var mx = (sh[i][0] + sh[i + 1][0]) / 2, my = (sh[i][1] + sh[i + 1][1]) / 2; c.quadraticCurveTo(sh[i][0], sh[i][1], mx, my); }
    c.lineTo(sh[sh.length - 1][0], sh[sh.length - 1][1]); c.lineTo(W + 20, H + 30); c.closePath(); }
  function shoreY(x) { for (var i = 0; i < sh.length - 1; i++) { var a = sh[i], c = sh[i + 1]; if (x <= a[0] && x >= c[0]) return lerp(a[1], c[1], (a[0] - x) / (a[0] - c[0])); } return H; }
  this.shoreY = shoreY;
  /* ground */
  var g = b.createLinearGradient(0, yh, 0, H); g.addColorStop(0, '#6f8a4a'); g.addColorStop(.35, '#58773a'); g.addColorStop(1, '#2f4a20');
  b.save(); shorePath(b); b.fillStyle = g; b.fill(); b.clip();
  for (var i = 0; i < 260; i++) { var x = W - r() * 620 * s, y = yh + r() * (H - yh); b.fillStyle = r() > .5 ? 'rgba(150,180,90,.13)' : 'rgba(25,45,15,.18)'; b.beginPath(); b.ellipse(x, y, (18 + r() * 60) * s, (4 + r() * 12) * s, 0, 0, 7); b.fill(); }
  /* soil + wet edge */
  b.filter = 'blur(' + Math.max(1, Math.round(3 * s * k)) + 'px)'; b.lineWidth = 14 * s; b.strokeStyle = 'rgba(70,56,36,.75)'; shorePath(b); b.stroke();
  b.lineWidth = 5 * s; b.strokeStyle = 'rgba(32,26,18,.8)'; shorePath(b); b.stroke(); b.filter = 'none';
  b.restore();
  /* rocks along shore */
  for (var q = 0; q < 16; q++) { var rx = W - (40 + r() * 560) * s, ry = shoreY(rx) - 2 * s + r() * 6 * s; if (ry > H) continue; var rw = (6 + r() * 16) * s, rh = rw * (.45 + r() * .2);
    var rg = b.createLinearGradient(rx, ry - rh, rx, ry + rh); rg.addColorStop(0, '#9a917f'); rg.addColorStop(1, '#4a443a'); b.fillStyle = rg; b.beginPath(); b.ellipse(rx, ry, rw, rh, (r() - .5) * .4, 0, 7); b.fill(); }
  /* grass blades over the bank */
  var cols = ['#7fa34c', '#6a8f3c', '#56782f', '#486a28', '#8daf58', '#3b5a22'];
  for (var c2 = 0; c2 < cols.length; c2++) {
    b.strokeStyle = cols[c2]; b.lineWidth = (1 + c2 % 2 * .4) * s; b.beginPath();
    for (var gb = 0; gb < 260; gb++) { var gx = W + 10 - r() * 640 * s, sy = shoreY(gx); if (sy >= H) continue; var gy = sy + 3 * s + r() * (H - sy), gh = (6 + r() * 16) * s * (0.6 + (gy - yh) / (H - yh)), ln = (r() - .4) * 8 * s;
      b.moveTo(gx, gy); b.quadraticCurveTo(gx + ln * .4, gy - gh * .6, gx + ln, gy - gh); }
    b.stroke();
  }
  /* palm ground shadows (cool, soft) */
  this.palms.forEach(function (P) { var sg = b.createRadialGradient(P.x, P.y + 4 * s, 2, P.x, P.y + 4 * s, 60 * P.sc); sg.addColorStop(0, 'rgba(15,25,10,.55)'); sg.addColorStop(1, 'rgba(15,25,10,0)'); b.fillStyle = sg; b.beginPath(); b.ellipse(P.x, P.y + 4 * s, 70 * P.sc, 16 * P.sc, 0, 0, 7); b.fill(); });
  /* FRONT: agave / aloe rosettes, flowers, front grass tufts */
  function agave(x, y, sc, seed) { var rr = rng(seed);
    for (var lf = 0; lf < 16; lf++) { var a = -Math.PI * (0.06 + rr() * .88), len = (34 + rr() * 30) * sc, w = (5 + rr() * 3) * sc;
      var ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len * .85 + (Math.abs(Math.cos(a)) > .7 ? len * .25 : 0);
      var nx = -Math.sin(a) * w, ny = Math.cos(a) * w * .5;
      var gg = f.createLinearGradient(x, y, ex, ey); gg.addColorStop(0, '#5f7f6a'); gg.addColorStop(1, rr() > .5 ? '#9bb7a0' : '#7f9f86');
      f.fillStyle = gg; f.beginPath(); f.moveTo(x - nx, y - ny); f.quadraticCurveTo((x + ex) / 2 - nx * .6, (y + ey) / 2 - ny * .6 - 3 * sc, ex, ey); f.quadraticCurveTo((x + ex) / 2 + nx * .6, (y + ey) / 2 + ny * .6, x + nx, y + ny); f.fill();
      f.strokeStyle = 'rgba(40,55,45,.5)'; f.lineWidth = .8 * sc; f.beginPath(); f.moveTo(x, y); f.quadraticCurveTo((x + ex) / 2, (y + ey) / 2 - 2 * sc, ex, ey); f.stroke(); }
  }
  agave(this.palms[1].x + 52 * s, this.palms[1].y + 46 * s, s * .95, 5);
  agave(W - 40 * s, H - 70 * s, s * 1.25, 9);
  agave(this.palms[2].x + 70 * s, this.palms[2].y + 64 * s, s * .7, 13);
  /* wildflowers: poppies, daisies, yellow chrysanthemums */
  var fp = [['#d83a2c', '#2a1410'], ['#f4f1e6', '#e2b331'], ['#f0c63a', '#b77a12']];
  for (var fl = 0; fl < 70; fl++) { var fx = W - r() * 520 * s, fy0 = shoreY(fx) + 14 * s; if (fy0 > H - 6) continue; var fy = fy0 + r() * (H - fy0), sz = (1.8 + r() * 2.2) * s * (.6 + (fy - yh) / (H - yh)), pc = fp[Math.floor(r() * 3)];
    f.strokeStyle = '#3f6224'; f.lineWidth = .8 * s; f.beginPath(); f.moveTo(fx, fy + sz * 4); f.lineTo(fx, fy); f.stroke();
    f.fillStyle = pc[0]; for (var pt = 0; pt < 5; pt++) { var pa = pt / 5 * 6.283; f.beginPath(); f.ellipse(fx + Math.cos(pa) * sz * .7, fy + Math.sin(pa) * sz * .45, sz * .6, sz * .38, pa, 0, 7); f.fill(); }
    f.fillStyle = pc[1]; f.beginPath(); f.arc(fx, fy, sz * .35, 0, 7); f.fill(); }
  var fc2 = ['#6b913d', '#4f7530', '#86ad53', '#3b5a22'];
  for (var c3 = 0; c3 < 4; c3++) { f.strokeStyle = fc2[c3]; f.lineWidth = 1.3 * s; f.beginPath();
    for (var t2 = 0; t2 < 120; t2++) { var tx = W + 10 - r() * 560 * s, ty0 = shoreY(tx) + 30 * s; if (ty0 > H) continue; var ty = ty0 + r() * (H - ty0) + 10 * s, th = (14 + r() * 26) * s, tl = (r() - .45) * 12 * s;
      f.moveTo(tx, ty); f.quadraticCurveTo(tx + tl * .3, ty - th * .6, tx + tl, ty - th); }
    f.stroke(); }
  /* reed positions (animated each frame) */
  this.reeds = [];
  for (var rd = 0; rd < 130; rd++) { var rx2 = W - (20 + Math.pow(r(), .8) * 540) * s, ry2 = shoreY(rx2) + (r() * 10 - 1) * s; if (ry2 > H) continue;
    this.reeds.push({ x: rx2, y: ry2, h: (26 + r() * 50) * s, lean: (r() - .5) * 12 * s, w: (.7 + r() * .6) * s, c: Math.floor(r() * 4), ph: r() * 6.28, cat: r() > .93 }); }
};

BKSky.prototype.relightCaches = function (Lt) {
  var key = [Lt.amb, Lt.sunc, Lt.sunI, Lt.gold].map(function (v) { return Array.isArray(v) ? v.map(function (x) { return x.toFixed(2); }).join(',') : v.toFixed(2); }).join('|');
  if (key === this.lastLightKey) return; this.lastLightKey = key;
  var cw = this.fc.width, ch = this.fc.height, sunRight = this.sunX > 0.5 ? 1 : 0;
  var self = this;
  [[this.bankC, this.bankL], [this.frontC, this.frontL]].forEach(function (pair) {
    var src = pair[0], dst = pair[1], c = dst.getContext('2d');
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, cw, ch); c.drawImage(src, 0, 0);
    c.globalCompositeOperation = 'multiply';
    var g = c.createLinearGradient(sunRight ? 0 : cw, 0, sunRight ? cw : 0, 0);
    var lo = self.lc(Lt, 0.55), hi = self.lc(Lt, 1.0);
    g.addColorStop(0, lo); g.addColorStop(1, hi); c.fillStyle = g; c.fillRect(0, 0, cw, ch);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(src, 0, 0);
    c.globalCompositeOperation = 'source-over';
  });
};
BKSky.prototype.lc = function (Lt, lam, extra) { /* light colour as css, clamped */
  var r = Lt.amb[0] + Lt.sunc[0] * Lt.sunI * .85 * lam, g = Lt.amb[1] + Lt.sunc[1] * Lt.sunI * .85 * lam, b = Lt.amb[2] + Lt.sunc[2] * Lt.sunI * .85 * lam;
  return 'rgb(' + Math.round(clamp(r, 0, 1) * 255) + ',' + Math.round(clamp(g, 0, 1) * 255) + ',' + Math.round(clamp(b, 0, 1) * 255) + ')';
};
function shade(rgb, Lt, lam) {
  var r = rgb[0] * (Lt.amb[0] + Lt.sunc[0] * Lt.sunI * .9 * lam), g = rgb[1] * (Lt.amb[1] + Lt.sunc[1] * Lt.sunI * .9 * lam), b = rgb[2] * (Lt.amb[2] + Lt.sunc[2] * Lt.sunI * .9 * lam);
  return 'rgb(' + Math.round(clamp(r, 0, 1) * 255) + ',' + Math.round(clamp(g, 0, 1) * 255) + ',' + Math.round(clamp(b, 0, 1) * 255) + ')';
}

/* --------------------------------------------------------------- palms (per frame) */
BKSky.prototype.drawPalms = function (c, t, Lt, wind) {
  var s = this.s, sunSide = this.sunX > 0.5 ? 1 : -1;
  var gust = .6 + .4 * Math.sin(t * .55) * Math.sin(t * .23 + 1);
  var bend = (.012 + wind * wind * .14) * gust;
  var TRUNK = [.45, .36, .27], TRUNK_D = [.25, .19, .14], DEAD = [.50, .38, .22];
  for (var pi = 0; pi < this.palms.length; pi++) {
    var P = this.palms[pi];
    var sway = Math.sin(t * (.8 + wind * 1.2) + P.ph) * (1.5 + wind * 14) * s * gust + wind * 10 * s * gust;
    var tx = P.x + P.lean + sway, ty = P.y - P.h, cx = P.x + P.lean * .25 + sway * .3, cy = P.y - P.h * .5;
    /* back fronds */
    this.fronds(c, P, tx, ty, t, Lt, bend, wind, -1, sunSide);
    /* trunk */
    var segs = 34, wb = 10.5 * P.sc, wt = 7 * P.sc;
    var left = [], right = [];
    for (var i = 0; i <= segs; i++) { var u = i / segs, x = (1 - u) * (1 - u) * P.x + 2 * (1 - u) * u * cx + u * u * tx, y = (1 - u) * (1 - u) * P.y + 2 * (1 - u) * u * cy + u * u * ty;
      var dx = 2 * (1 - u) * (cx - P.x) + 2 * u * (tx - cx), dy = 2 * (1 - u) * (cy - P.y) + 2 * u * (ty - cy), ln = Math.hypot(dx, dy) || 1, nx = -dy / ln, ny = dx / ln;
      var w = lerp(wb, wt, Math.pow(u, .6)) * (1 + .25 * Math.exp(-u * 18)) * (u > .86 ? 1 + (u - .86) * 2.2 : 1);
      left.push([x + nx * w, y + ny * w, x, y, nx, ny, w]); right.push([x - nx * w, y - ny * w]); }
    var gx0 = left[10][2] - left[10][6] * sunSide, gx1 = left[10][2] + left[10][6] * sunSide;
    var tg = c.createLinearGradient(gx0, 0, gx1, 0);
    tg.addColorStop(0, shade(TRUNK_D, Lt, .1)); tg.addColorStop(.55, shade(TRUNK, Lt, .55)); tg.addColorStop(1, shade([.62, .50, .38], Lt, 1.1));
    c.fillStyle = tg; c.beginPath(); c.moveTo(left[0][0], left[0][1]); for (i = 1; i <= segs; i++) c.lineTo(left[i][0], left[i][1]); for (i = segs; i >= 0; i--) c.lineTo(right[i][0], right[i][1]); c.closePath(); c.fill();
    /* leaf-base scars: diamond chevrons */
    c.strokeStyle = shade([.16, .12, .08], Lt, .3); c.lineWidth = .9 * P.sc; c.globalAlpha = .75; c.beginPath();
    for (i = 1; i < segs - 1; i++) { var L0 = left[i], R0 = right[i];
      for (var hq = 0; hq < 4; hq++) { var f0 = (hq + (i % 2) * .5) / 4, f1 = f0 + .22, dyq = 3.2 * P.sc;
        c.moveTo(lerp(L0[0], R0[0], f0), lerp(L0[1], R0[1], f0)); c.lineTo(lerp(L0[0], R0[0], Math.min(1, f1)), lerp(L0[1], R0[1], Math.min(1, f1)) + dyq); } }
    c.stroke(); c.globalAlpha = 1;
    c.strokeStyle = shade([.66, .54, .40], Lt, 1.0); c.lineWidth = .9 * P.sc; c.globalAlpha = .55; c.beginPath();
    for (i = 1; i < segs - 2; i += 1) { var A = left[i]; c.moveTo(A[2] + A[4] * A[6] * .35 * sunSide, A[3] + 1.5 * P.sc); c.lineTo(A[2] + A[4] * A[6] * .85 * sunSide, A[3] - 1.5 * P.sc); }
    c.stroke(); c.globalAlpha = 1;
    /* dead hanging skirt */
    for (var d = 0; d < P.dead.length; d++) { var dd = P.dead[d], dxs = Math.cos(dd.az) * 14 * P.sc;
      var ex = tx + dxs * 1.6 + Math.sin(t * .7 + dd.ph) * wind * 4 * s, ey = ty + dd.len;
      c.strokeStyle = shade(DEAD, Lt, Math.cos(dd.az) * sunSide > 0 ? .9 : .35); c.lineWidth = 2.2 * P.sc; c.beginPath(); c.moveTo(tx + dxs * .3, ty + 4 * P.sc); c.quadraticCurveTo(tx + dxs * 1.3, ty + dd.len * .3, ex, ey); c.stroke();
      c.lineWidth = .9 * P.sc; c.beginPath(); for (var q = 0; q < 10; q++) { var uu = q / 10, px = lerp(tx + dxs * .3, ex, uu), py = lerp(ty + 4 * P.sc, ey, uu); c.moveTo(px, py); c.lineTo(px - 6 * P.sc, py + 7 * P.sc); c.moveTo(px, py); c.lineTo(px + 6 * P.sc, py + 7 * P.sc); } c.stroke(); }
    /* date clusters (golden) */
    c.fillStyle = shade([.55, .32, .12], Lt, .6);
    for (var dc = -1; dc <= 1; dc += 2) { var bx = tx + dc * 7 * P.sc, by = ty + 9 * P.sc; for (var bb = 0; bb < 7; bb++) { c.beginPath(); c.ellipse(bx + ((bb % 3) - 1) * 2.2 * P.sc + dc * bb * .5 * P.sc, by + bb * 1.7 * P.sc, 1.5 * P.sc, 2 * P.sc, 0, 0, 7); c.fill(); } }
    /* front fronds */
    this.fronds(c, P, tx, ty, t, Lt, bend, wind, 1, sunSide);
  }
};
BKSky.prototype.fronds = function (c, P, tx, ty, t, Lt, bend, wind, side, sunSide) {
  var LEAF = [.30, .42, .27], LEAF_L = [.46, .58, .36], LEAF_D = [.16, .25, .15];
  var windDir = 1;
  for (var i = 0; i < P.fronds.length; i++) {
    var F = P.fronds[i], depth = Math.sin(F.az);
    if ((side < 0 && depth >= 0) || (side > 0 && depth < 0)) continue;
    var wave = Math.sin(t * (1.6 + wind * 3) + F.ph + P.ph) * bend * F.stiff;
    var hx = Math.cos(F.az), ce = Math.cos(F.elev), se = Math.sin(F.elev);
    var push = wind * .35 * (.7 + .3 * Math.sin(t * .9 + F.ph));
    var dirx = hx * ce + windDir * push * .25, diry = -se + wave * 3;
    var L = F.len * (.55 + .45 * Math.abs(hx) * .5 + .45 * .5 + .45 * ce * .5);
    var droop = F.len * (.42 + .25 * (1 - F.stiff) - se * .2 + wind * .08) * (1 + wave * 2);
    var x0 = tx, y0 = ty, x2 = tx + dirx * L, y2 = ty + diry * L + droop, x1 = tx + dirx * L * .55, y1 = ty + diry * L * .55 - F.len * .05;
    var facing = (dirx * sunSide > 0 ? .6 : .2) + (depth > 0 ? .4 : 0) + (F.elev > .4 ? .25 : 0);
    var lam = clamp(facing, .1, 1.2);
    var base = F.tone > .5 ? LEAF : LEAF_L, dark = depth < 0 ? LEAF_D : LEAF;
    /* rachis */
    c.strokeStyle = shade([.42, .45, .25], Lt, lam); c.lineWidth = 2.4 * P.sc; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke();
    /* leaflets: two sides, three width bands */
    for (var sd = -1; sd <= 1; sd += 2) {
      var colr = shade(sd > 0 ? base : dark, Lt, sd > 0 ? lam : lam * .55);
      for (var band = 0; band < 3; band++) {
        c.strokeStyle = colr; c.lineWidth = (1.9 - band * .55) * P.sc; c.beginPath();
        for (var j = 0; j < F.lf.length; j++) {
          var lf = F.lf[j]; if (Math.floor(lf.t * 3) !== band) continue;
          var u = lf.t, x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * x1 + u * u * x2, y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * y1 + u * u * y2;
          var dx = 2 * (1 - u) * (x1 - x0) + 2 * u * (x2 - x1), dy = 2 * (1 - u) * (y1 - y0) + 2 * u * (y2 - y1), ln = Math.hypot(dx, dy) || 1; dx /= ln; dy /= ln;
          var fl = Math.sin(t * (4 + wind * 7) + lf.fl + u * 5) * (.04 + wind * .14);
          var a = (lf.ang + fl) * sd * (.55 + .45 * Math.abs(Math.cos(F.az)));
          var ca = Math.cos(a), sa = Math.sin(a);
          var lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
          var len = lf.len * 56 * P.sc;
          var ex = x + lx * len, ey = y + ly * len + len * (.30 + wind * .1);
          c.moveTo(x, y); c.quadraticCurveTo(x + lx * len * .55, y + ly * len * .55 - len * .05, ex, ey);
        }
        c.stroke();
      }
    }
  }
};

/* --------------------------------------------------------------- reeds */
BKSky.prototype.drawReeds = function (c, t, Lt, wind) {
  var cols = [[.42, .50, .25], [.33, .42, .20], [.55, .58, .32], [.26, .34, .16]], s = this.s;
  for (var k = 0; k < 4; k++) {
    c.strokeStyle = shade(cols[k], Lt, k === 2 ? 1 : .6); c.beginPath();
    for (var i = 0; i < this.reeds.length; i++) { var R = this.reeds[i]; if (R.c !== k) continue;
      var sw = Math.sin(t * (1.1 + wind * 2) + R.ph + R.x * .01) * (1 + wind * 7) * s + wind * 6 * s;
      c.lineWidth = R.w; c.moveTo(R.x, R.y); c.quadraticCurveTo(R.x + R.lean * .3, R.y - R.h * .6, R.x + R.lean + sw, R.y - R.h); }
    c.stroke();
  }
  c.fillStyle = shade([.36, .22, .12], Lt, .7);
  for (var j = 0; j < this.reeds.length; j++) { var Q = this.reeds[j]; if (!Q.cat) continue;
    var sw2 = Math.sin(t * (1.1 + wind * 2) + Q.ph + Q.x * .01) * (1 + wind * 7) * s + wind * 6 * s;
    var hx = Q.x + Q.lean * .92 + sw2 * .9, hy = Q.y - Q.h * .9; c.beginPath(); c.ellipse(hx, hy, 1.6 * s, 5 * s, (Q.lean + sw2) * .02, 0, 7); c.fill(); }
};

/* --------------------------------------------------------------- precipitation + lightning */
BKSky.prototype.drawWeather = function (c, dt, cur) {
  var W = this.W, H = this.H, s = this.s;
  if (!this.drops) { var r = rng(99); this.drops = []; for (var i = 0; i < 260; i++) this.drops.push({ x: r(), y: r(), z: r() }); this.flakes = []; for (var f = 0; f < 160; f++) this.flakes.push({ x: r(), y: r(), z: r(), p: r() * 6 }); }
  var slant = .15 + cur.wind * .55;
  if (cur.rain > .02) {
    var n = Math.floor(this.drops.length * cur.rain);
    c.lineCap = 'round';
    for (var L = 0; L < 3; L++) {
      c.strokeStyle = 'rgba(205,220,240,' + (.10 + L * .07) * Math.min(1, cur.rain * 1.3) + ')'; c.lineWidth = (.6 + L * .35) * Math.max(.8, s); c.beginPath();
      for (var i2 = 0; i2 < n; i2++) { var d = this.drops[i2]; if (Math.floor(d.z * 3) !== L) continue;
        var sp = (1.1 + d.z * 1.4) * (this.reduce ? 0 : 1);
        d.y += sp * dt; d.x += sp * slant * dt * H / W; if (d.y > 1.05) { d.y = -.05; d.x = Math.random() * 1.2 - .1; } if (d.x > 1.05) d.x -= 1.1;
        var x = d.x * W, y = d.y * H, len = (10 + d.z * 22) * s;
        c.moveTo(x, y); c.lineTo(x - slant * len, y - len); }
      c.stroke();
    }
    c.lineCap = 'butt';
  }
  if (cur.snow > .02) {
    var m = Math.floor(this.flakes.length * cur.snow); c.fillStyle = 'rgba(245,248,255,.85)';
    for (var k = 0; k < m; k++) { var fl = this.flakes[k], v = (.05 + fl.z * .10) * (this.reduce ? 0 : 1);
      fl.y += v * dt; fl.x += (Math.sin(this.t * .8 + fl.p) * .02 + cur.wind * .05) * dt; if (fl.y > 1.03) { fl.y = -.03; fl.x = Math.random(); } if (fl.x > 1.02) fl.x -= 1.04;
      c.globalAlpha = .45 + fl.z * .5; c.beginPath(); c.arc(fl.x * W, fl.y * H, (.8 + fl.z * 2.2) * Math.max(.8, s), 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  if (this.bolt) {
    var B = this.bolt; B.a -= dt * 3.2; if (B.a <= 0) this.bolt = null; else {
      c.save(); c.strokeStyle = 'rgba(235,242,255,' + B.a + ')'; c.shadowColor = 'rgba(160,190,255,.9)'; c.shadowBlur = 16; c.lineWidth = 2 * s; c.beginPath();
      c.moveTo(B.p[0][0], B.p[0][1]); for (var b = 1; b < B.p.length; b++) c.lineTo(B.p[b][0], B.p[b][1]);
      c.lineWidth = 1.2 * s; for (var br = 0; br < B.br.length; br++) { var q = B.br[br]; c.moveTo(q[0][0], q[0][1]); for (var bq = 1; bq < q.length; bq++) c.lineTo(q[bq][0], q[bq][1]); }
      c.stroke(); c.restore(); }
  }
};
BKSky.prototype.spawnBolt = function () {
  var W = this.W, yh = this.yh, s = this.s, x = W * (.55 + Math.random() * .35), y = yh * .12, p = [[x, y]], br = [];
  while (y < yh - 6 * s) { x += (Math.random() - .5) * 26 * s; y += (10 + Math.random() * 16) * s; p.push([x, Math.min(y, yh - 4 * s)]);
    if (Math.random() < .2) { var bx = x, by = y, q = [[bx, by]]; for (var k = 0; k < 4; k++) { bx += (Math.random() - .3) * 22 * s; by += 12 * s; q.push([bx, by]); } br.push(q); } }
  this.bolt = { p: p, br: br, a: 1 }; this.flash = 1;
};

/* --------------------------------------------------------------- frame */
BKSky.prototype.kick = function () {
  var self = this;
  var want = this.visible && !document.hidden;
  if (want && !this.running) { this.running = true; this.last = 0; requestAnimationFrame(function f(ts) { if (!self.visible || document.hidden) { self.running = false; return; } self.frame(ts); if (self.reduce && !self.renderOnce) { self.running = false; return; } requestAnimationFrame(f); }); }
};
BKSky.prototype.frame = function (ts) {
  if (this.last && ts - this.last < 30) return;
  var real = this.last ? (ts - this.last) / 1000 : .033;
  var dt = Math.min(.05, real); this.last = ts;
  var t = this.reduce ? 20 : (ts - this.t0) / 1000; this.t = t;
  this.renderOnce = false;
  /* ease towards target */
  var k = this.reduce ? 1 : 1 - Math.exp(-dt * 2.2), cur = this.cur, tgt = this.tgt;
  for (var i = 0; i < KEYS.length; i++) { var key = KEYS[i];
    if (key === 'sunAz' || key === 'moonAz') { var dA = ((tgt[key] - cur[key]) + 540) % 360 - 180; cur[key] = (cur[key] + dA * k + 360) % 360; }
    else cur[key] = lerp(cur[key], tgt[key], k); }
  /* lightning */
  if (cur.storm > .4 && !this.reduce) { this.flashT -= dt; if (this.flashT <= 0) { this.spawnBolt(); this.flashT = 3 + Math.random() * 6; } }
  this.flash = Math.max(0, this.flash - dt * 2.6);
  var flash = this.flash * (this.flash > .5 ? 1 : (Math.sin(t * 60) > 0 ? .6 : .2));
  var sp = this.screenPos(cur.sunAlt, cur.sunAz), mp = this.screenPos(cur.moonAlt, cur.moonAz);
  this.sunX = sp[0];
  var Lt = this.light(cur);
  var lights = sstep(3, -5, cur.sunAlt);
  var snowcap = (function () { var mo = new Date().getMonth(); return (mo >= 10 || mo <= 3) ? 1 : .35; })();
  /* GL pass */
  var gl = this.gl, U = this.U;
  if (this.lost) return;
  gl.viewport(0, 0, this.gc.width, this.gc.height);
  gl.uniform2f(U.R, this.gc.width, this.gc.height); gl.uniform1f(U.T, t); gl.uniform1f(U.HZ, HY); gl.uniform1f(U.ASP, this.W / this.H); gl.uniform1f(U.MS, this.ms);
  gl.uniform4f(U.SUN, sp[0], sp[1], cur.sunAlt, Lt.sunVis);
  gl.uniform4f(U.MOON, mp[0], mp[1], cur.phase, cur.moonAlt > -1 ? 1 : 0);
  gl.uniform4f(U.WX, cur.cloud, cur.rain, cur.fog, cur.wind);
  gl.uniform4f(U.FX, flash, snowcap, this.cityX, lights);
  gl.uniform3f(U.SUNC, Lt.sunc[0] * 1.0, Lt.sunc[1], Lt.sunc[2]);
  gl.uniform3f(U.AMB, Lt.amb[0], Lt.amb[1], Lt.amb[2]);
  gl.uniform3f(U.HOR, 0, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  /* 2D pass */
  var c = this.ctx, k2 = this.dpr2, W = this.W, H = this.H;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.fc.width, this.fc.height);
  if (flash > 0) { /* flash brightens foreground */ Lt = copy(Lt); Lt.amb = [Lt.amb[0] + flash * .35, Lt.amb[1] + flash * .38, Lt.amb[2] + flash * .45]; }
  this.relightCaches(Lt);
  var p = this.pctx; p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, this.palmC.width, this.palmC.height); p.setTransform(k2, 0, 0, k2, 0, 0);
  this.drawPalms(p, t, Lt, cur.wind);
  c.drawImage(this.bankL, 0, 0);
  c.drawImage(this.palmC, 0, 0);
  c.setTransform(k2, 0, 0, k2, 0, 0);
  this.drawReeds(c, t, Lt, cur.wind);
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.frontL, 0, 0);
  c.setTransform(k2, 0, 0, k2, 0, 0);
  /* moonlit / city rim on foreground at night */
  this.drawWeather(c, dt, cur);
  this.plants(t, Lt, cur.wind);
  if (W <= 640 && ++this.chk % 25 === 0) { var bq = this.hero.querySelector('.ac-primary'), bb = bq && bq.getBoundingClientRect(); if (bb && bb.height && Math.abs(bb.bottom - this.scene.getBoundingClientRect().top - this.low) > 4) this.resize(); }
  /* adaptive quality */
  this.frameAcc += Math.min(real, 1); this.frameN++;
  if (this.frameAcc > 3) { var avg = this.frameAcc / this.frameN; this.frameAcc = 0; this.frameN = 0;
    if (avg > (window.__bkskyWeak ? .12 : .085) && this.quality > .55) { this.quality = Math.max(.55, this.quality - .15); this.resize(); } }
};

/* --------------------------------------------------------------- a few plants grow behind the bottom edge, bend over it and hang in front (the edge is a wall: roots never show) */
BKSky.prototype.plants = function (t, Lt, wind) {
  var L = this.lip, k = this.dpr2, UP = 84, DN = 56, self = this;
  if (!L) { L = this.lip = { box: document.createElement('div'), cv: document.createElement('canvas'), key: '' };
    L.box.id = 'q-lip'; L.box.setAttribute('aria-hidden', 'true'); L.box.appendChild(L.cv); this.hero.insertAdjacentElement('afterend', L.box); L.c = L.cv.getContext('2d'); }
  var W = this.W, c = L.c, s = this.s, key = W + '|' + this.H + '|' + k;
  if (key !== L.key) { L.key = key;
    var Ey = this.hero.getBoundingClientRect().bottom - this.scene.getBoundingClientRect().top;
    L.cv.width = Math.round(W * k); L.cv.height = Math.round((UP + DN) * k); L.cv.style.width = W + 'px'; L.cv.style.height = (UP + DN) + 'px'; L.cv.style.top = -UP + 'px';
    L.cv.style.left = (this.scene.getBoundingClientRect().left - L.box.getBoundingClientRect().left) + 'px';
    var x0 = W; for (var xx = W; xx > 0; xx -= 4) if (this.shoreY(xx) < Ey - 10 * s) x0 = xx;
    var r = rng(61), z = W <= 640 ? .8 : Math.min(1.15, Math.max(.95, s)), step = W <= 640 ? 62 : 84, A = L.a = [], nf = 0, lastF = -999;
    for (var x = x0 + 20 * z; x < W - 4; x += step * (.55 + r() * .95)) {
      var d = r() > .46 ? 1 : -1, big = r() > .42, n = big ? 5 : 3, i, e;
      /* short blades standing behind the edge */
      for (i = 0; i < (big ? 6 : 3); i++) A.push({ x: x + (r() - .5) * 30 * z, h: (18 + r() * (big ? 34 : 18)) * z, r: (r() - .5) * 22 * z, o: 0, w: (2 + r() * 1.6) * z, c: Math.floor(r() * 4), p: r() * 6.28 });
      /* blades that bend over it: mostly the same way, never the same length */
      for (i = 0; i < n; i++) { e = r(); var dd = r() > .2 ? d : -d;
        A.push({ x: x + (r() - .5) * 24 * z, h: (9 + e * 20 + r() * 8) * z, r: dd * (11 + e * 24 + r() * 8) * z, o: (5 + r() * 13 + (i === 0 && big ? 11 : 0)) * z, w: (i < 2 ? 4.6 + r() * 1.8 : 2.8 + r() * 1.4) * z, c: Math.floor(r() * 4), p: r() * 6.28 }); }
      /* a flower here and there */
      var fx = x + (r() - .5) * 16 * z + d * 20 * z; if (Math.abs(fx - lastF) > 78 * z) { nf++; lastF = fx; var hang = nf % 4 !== 2; A.push({ x: x + (r() - .5) * 16 * z, h: (hang ? 15 + r() * 12 : 30 + r() * 12) * z, r: (hang ? d : -d) * (12 + r() * 13) * z, o: (hang ? 2 + r() * 10 : -24 - r() * 8) * z, w: 1.7 * z, c: 1, p: r() * 6.28, f: 1 + (nf * 2 + 1) % 3, sz: (4.9 + r() * 1.5) * z }); }
    }
    A.sort(function (a, b) { return (a.o !== 0) - (b.o !== 0) || (a.f ? 1 : 0) - (b.f ? 1 : 0); });
  }
  var GR = [[.42, .57, .24], [.31, .46, .19], [.53, .68, .33], [.25, .38, .15]], FL = [[.90, .25, .19], [.98, .96, .91], [.93, .74, .20]], FC = [[.18, .09, .07], [.90, .71, .20], [.73, .49, .09]];
  function col(a, m) { var o = []; for (var i = 0; i < 3; i++) o.push(Math.round(255 * clamp(a[i] * (Lt.amb[i] + Lt.sunc[i] * Lt.sunI * .85 * m), 0, 1))); return 'rgb(' + o.join() + ')'; }
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, UP + DN);
  for (var q = 0; q < L.a.length; q++) { var P = L.a[q], g = .6 + .4 * Math.sin(t * .5 + P.x * .01), sw = Math.sin(t * (1.1 + wind * 2) + P.p) * (1.1 + wind * 7) * g + wind * 4, back = P.o === 0;
    var X0 = P.x, Y0 = UP + 7, X1 = P.x + P.r * .08, Y1 = UP - P.h * (back ? .6 : 1.2), X2 = P.x + P.r * (back ? .4 : .62) + sw * .6, Y2 = UP - P.h * (back ? .95 : 1.42), X3 = P.x + P.r + sw, Y3 = back ? UP - P.h : UP + P.o + Math.abs(sw) * .25;
    var l = [], h = [], m = [], top = 0, N = 16;
    for (var i2 = 0; i2 <= N; i2++) { var u = i2 / N, v = 1 - u, X = v * v * v * X0 + 3 * v * v * u * X1 + 3 * v * u * u * X2 + u * u * u * X3, Y = v * v * v * Y0 + 3 * v * v * u * Y1 + 3 * v * u * u * Y2 + u * u * u * Y3;
      var dx = 3 * v * v * (X1 - X0) + 6 * v * u * (X2 - X1) + 3 * u * u * (X3 - X2), dy = 3 * v * v * (Y1 - Y0) + 6 * v * u * (Y2 - Y1) + 3 * u * u * (Y3 - Y2), ln = Math.hypot(dx, dy) || 1, w = P.f ? P.w * .5 : P.w * .5 * (.55 + .45 * sstep(0, .4, u)) * (1 - Math.pow(u, 2.4) * .97);
      l.push([X - dy / ln * w, Y + dx / ln * w]); h.push([X + dy / ln * w, Y - dx / ln * w]); m.push([X, Y]); if (Y < m[top][1]) top = i2; }
    var part = function (a, b) { c.beginPath(); c.moveTo(l[a][0], l[a][1]); for (var i = a + 1; i <= b; i++) c.lineTo(l[i][0], l[i][1]); for (i = b; i >= a; i--) c.lineTo(h[i][0], h[i][1]); c.closePath(); c.fill(); };
    var G = c.createLinearGradient(0, UP, 0, UP - P.h); G.addColorStop(0, col(GR[P.c], .36)); G.addColorStop(1, col(GR[P.c], .84));
    /* rising half: hidden under the edge */
    c.save(); c.beginPath(); c.rect(0, 0, W, UP); c.clip(); c.fillStyle = G; part(0, back ? N : Math.min(N, top + 1)); c.restore();
    /* falling half: in front of the edge, with a soft shadow on the page */
    if (!back) { G = c.createLinearGradient(0, UP - P.h, 0, UP + Math.max(8, P.o)); G.addColorStop(0, col(GR[P.c], .84)); G.addColorStop(1, col(GR[P.c], .62));
      c.save(); c.shadowColor = 'rgba(8,20,32,.28)'; c.shadowBlur = 4 * k; c.shadowOffsetX = 1.5 * k; c.shadowOffsetY = 3 * k; c.fillStyle = G; part(top, N); c.restore();
    }
    /* the far half of every blade is darker: a folded leaf, not a flat ribbon */
    if (!P.f) { c.save(); if (back) { c.beginPath(); c.rect(0, 0, W, UP); c.clip(); } c.fillStyle = 'rgba(10,24,8,.26)'; var a0 = back ? 0 : top, sd = P.r > 0 ? l : h; c.beginPath(); c.moveTo(m[a0][0], m[a0][1]); for (i2 = a0 + 1; i2 <= N; i2++) c.lineTo(m[i2][0], m[i2][1]); for (i2 = N; i2 >= a0; i2--) c.lineTo(sd[i2][0], sd[i2][1]); c.closePath(); c.fill(); c.restore(); }
    if (P.f) { c.save(); c.translate(X3, Y3); c.rotate((P.r > 0 ? .35 : -.35) + sw * .03); c.fillStyle = col(FL[P.f - 1], .66);
      for (var pt = 0; pt < 5; pt++) { var pa = pt / 5 * 6.283 - 1.57; c.beginPath(); c.ellipse(Math.cos(pa) * P.sz * .7, Math.sin(pa) * P.sz * .55, P.sz * .6, P.sz * .42, pa, 0, 7); c.fill(); }
      c.fillStyle = col(FC[P.f - 1], .66); c.beginPath(); c.arc(0, 0, P.sz * .33, 0, 7); c.fill(); c.restore(); }
  }
};

/* ------------------------------------------------------------------ mount */
function mount() {
  var hero = document.querySelector('.bk-home-hero.bk-morocco-hero'), scene = hero && hero.querySelector('.bk-scene');
  if (!scene || scene.classList.contains('bksky-on')) return !!scene;
  /* retire the previous v6 sky if it already mounted */
  if (scene.classList.contains('bkp-live-sky')) { scene.classList.remove('bkp-live-sky'); [].slice.call(scene.children).forEach(function (n) { if (/bkp-sky/.test(n.className)) n.parentNode.removeChild(n); }); }
  var op = hero.querySelector('.bkp-sky-pill'); if (op) op.parentNode.removeChild(op);
  try { var sky = new BKSky(hero, scene); if (!sky.failed) { window.BKSky7 = sky;
    if (window.MutationObserver) new MutationObserver(function () {
      if (scene.classList.contains('bkp-live-sky')) scene.classList.remove('bkp-live-sky');
      [].slice.call(scene.children).forEach(function (n) { if (/bkp-sky/.test(n.className)) n.parentNode.removeChild(n); });
      var p2 = hero.querySelector('.bkp-sky-pill'); if (p2) p2.parentNode.removeChild(p2);
    }).observe(hero, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); } } catch (e) { window.__bkskyErr = String(e && e.stack || e); }
  return true;
}
window.BKSky7 = 'loading';
window.__bkpSky60 = 1;
var tries = 0;
function place() { return document.querySelector('.bk-home-hero.bk-morocco-hero .bk-scene'); }
(function wait() { if (!place() && tries++ < 60) return setTimeout(wait, 250); if (!place()) { window.BKSky7 = null; return; } warm(function () { mount(); if (window.BKSky7 === 'loading') window.BKSky7 = null; }); })();
window.BKSky7Version = VERSION;
})();
