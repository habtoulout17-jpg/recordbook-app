/* BKTeach Living Sky v7 - fully code-drawn hero scene (sky, Atlas mountains, Casablanca-inspired skyline,
   lake, date palms, reeds, plants) with real sun/moon position + live weather for the visitor. */
(function () {
'use strict';
if (window.BKSky7) return;
var VERSION = '8.0';
var D2R = Math.PI / 180;
var HY = 0.47;               /* horizon height (from bottom, fraction of scene height) */
var VIEW_AZ = 218;           /* the lake looks towards SSW */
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

var VS='attribute vec2 p;varying vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
var FS="precision highp float;uniform vec2 R; uniform vec4 V; uniform float T;uniform vec3 SD,SC,MD,MC,AMB,NGT; uniform vec4 WX,FX,EX; uniform vec4 WT;uniform sampler2D SKY,NZ,FM,FC,FN,GM,GC,PM,PC,IM,IC,RM,RC;uniform vec3 KF,KG,KP,KI,KR;uniform vec2 XE; uniform vec4 ON; uniform vec4 LD;varying vec2 q;\n#define HOR .46\n#define F 1.54\n#define PP 1.17\nfloat sat(float x){return clamp(x,0.,1.);}float ss(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3.-2.*t);}vec4 nz(vec2 p){return texture2D(NZ,p);}float fb(vec2 p){float s=0.,a=.44;for(int i=0;i<7;i++){s+=a*texture2D(NZ,p,-.6).b;p=mat2(.85,.53,-.53,.85)*p*2.07+vec2(.37,.11);a*=.56;}return s/.9827;}float fb3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*nz(p).b;p=p*2.03+vec2(.37,.11);a*=.5;}return s/.875;}vec3 dec(vec3 c){c=c*c;return c*c*4.;}vec3 skyT(vec3 d,vec3 s){float az=abs(atan(d.x,d.y)-atan(s.x,s.y));az=min(az,6.2832-az);return dec(texture2D(SKY,vec2(.5/64.+az/3.14159*63./64.,.5/32.+sqrt(max(d.z,0.))*31./32.)).rgb);}vec3 sky(vec2 d,float hq){float e=max(d.y,0.);vec3 dr=normalize(vec3(d.x,1.,e));vec3 c=skyT(dr,SD)+NGT*(.55+1.1*exp(-e*3.5))*vec3(1.);float cg=max(dot(dr,SD),0.),cov=WX.x,vis=EX.y;float mg=max(dot(dr,MD),0.);c+=MC*(.02*pow(mg,24.)+.10*pow(mg,260.));float h=(e<.28?e:.28+(e-.28)*.38)+.085;vec2 p=vec2(d.x,1.)/h*.085*vec2(1.15,1.6)+vec2(T*.00050*(1.+2.*WX.w),T*.00018);vec2 w=vec2(fb3(p*1.7+3.1),fb3(p*1.7+vec2(.61,.23)))-.5;vec2 p2=p*1.55+w*.040;float n=hq>.5?fb(p2):fb3(p2);float big=nz(p*.42+.4).b;float th=mix(.70,.10,pow(cov,1.1))+(.5-big)*.34*(1.-cov);float dn=ss(th,th+mix(.31,.42,cov),n);vec2 sl=normalize(SD.xy*vec2(1.,-.25)+.001)*.022;float n2=fb3(p2-sl*1.3+vec2(0.,.016));float lit=sat(.55+(n-n2)*mix(3.4,1.5,cov*cov));vec3 amb=AMB*(1.05-.42*cov);vec3 sun=SC*LD.x*(.30*ss(-.02,.35,SD.z)+.10+.95*pow(cg,5.)*(1.-dn*.55));vec3 cl=amb*mix(.62,1.22,lit)+sun*mix(.35,1.,lit)*(1.-.9*FX.w)+MC*.05*(.4+lit);cl=mix(cl,cl*(.62+.40*n+.36*fb3(p*vec2(.7,.55)+5.2)),cov);cl*=1.-.55*WX.y*.6-.28*FX.w*(1.-lit);float fadeH=ss(.0,.10,e);c=mix(c,cl,dn*mix(.72,.97,cov)*mix(.62,1.,fadeH));float ci=ss(.46,.86,fb3(p*vec2(.5,1.9)+7.7))*.30*(1.-cov);c=mix(c,(AMB*1.3+SC*LD.x*(.20+.8*pow(cg,6.))),ci*fadeH);if(EX.z>.01&&hq>.5){vec2 g=mat2(.91,.41,-.41,.91)*vec2(atan(d.x),e)*62.;vec2 id=floor(g);vec4 r=nz((id+.5)/256.);vec4 rr=nz((id+.5)/256.+vec2(.5,.27));vec2 f=fract(g)-.5-(vec2(rr.a,nz((id+.5)/256.+vec2(.13,.71)).a)-.5)*.86;float m=pow(r.a,16.)*5.;float st=exp(-dot(f,f)*R.y*1.2)*m*(.75+.25*sin(T*(1.5+3.*r.x)+r.y*40.));vec2 g2=mat2(.8,-.6,.6,.8)*g*1.9;id=floor(g2);r=nz((id+.5)/256.+.31);rr=nz((id+.5)/256.+vec2(.77,.09));f=fract(g2)-.5-(vec2(rr.a,nz((id+.5)/256.+vec2(.43,.57)).a)-.5)*.86;st+=exp(-dot(f,f)*R.y*.42)*pow(r.a,11.)*.42;c+=vec3(.85,.92,1.)*st*EX.z*(1.-dn)*(1.-.8*ci)*(1.-cov*cov)*ss(.0,.14,e)*.115;}if(hq>.5){float sd=acos(min(cg,1.));c+=SC*LD.x*vis*(ss(.0165,.0140,sd)*22.*LD.x*LD.x+.55*exp(-sd*34.)+.10*exp(-sd*7.))*(1.-dn*.82);float md=acos(min(mg,1.));vec2 mp=(vec2(d.x-MD.x/MD.y,d.y-MD.z/MD.y))/.0125;float mr=dot(mp,mp);if(mr<1.2&&MC.g>.0){float z=sqrt(max(0.,1.-mr));float ph=EX.w*6.2832;float l=ss(-.05,.25,dot(vec3(mp.x,mp.y,z),normalize(vec3(sin(ph),.12,-cos(ph)))));float ma=.72+.35*nz(mp*.10+.3).b;c=mix(c,c+vec3(1.,.97,.9)*l*ma*1.15*LD.y,ss(1.06,.90,mr)*(1.-dn*.8));}c+=MC*1.2*exp(-md*24.)*(1.-dn*.5);}c+=vec3(.8,.88,1.)*FX.x*(.25+.9*dn);float fg=WX.z;c=mix(c,AMB*1.0,fg*(.55+.4*exp(-e*5.)));return c;}vec3 hazeC(float a){vec3 d=normalize(vec3(a,1.,.035));vec3 c=skyT(d,SD)+NGT*1.3;c=mix(c,AMB*(1.02-.25*WX.x),max(ss(.3,.95,WX.x),WX.z));return c;}float ridge(float a,float s,float o){return nz(vec2(a*s+o,.137+o)).b*.55+nz(vec2(a*s*2.7+o,.41)).b*.27+nz(vec2(a*s*7.1,.73+o)).b*.12+nz(vec2(a*s*19.,.21+o)).b*.055+nz(vec2(a*s*47.,.33+o)).b*.03;}vec4 mount(vec2 d,vec3 hz){vec4 o=vec4(0.);float env=.62+.38*ss(-1.6,-.2,d.x);for(int i=0;i<3;i++){float k=float(i);float hgt=(.026+.030*(2.-k)*.75)*(ridge(d.x,.17+.07*k,k*.31+.07)*1.9-.38)*env;float al=ss(-.0012,.0012,hgt-d.y);if(al<=0.)continue;float r1=nz(vec2(d.x*(1.3+k),d.y*2.6+k*.3)).b-nz(vec2(d.x*(1.3+k)+.012*sign(SD.x-d.x),d.y*2.6+k*.3)).b;vec3 lc=mix(vec3(.050,.062,.050),vec3(.115,.105,.085),nz(vec2(d.x*2.,d.y*5.+k)).b);lc=mix(lc,vec3(.75),FX.z*ss(.02,.07,d.y));vec3 L=lc*(AMB*1.5+SC*WT.y*(.55+3.2*r1)+SC*WT.z*.12);float hf=mix(.80,.50,k*.5)+.16*WX.x*(1.-k*.3)+.3*WX.z;hf+= .25*exp(-d.y*38.);L=mix(L,hz,sat(hf));o.rgb=o.rgb*(1.-al)+L*al;o.a=o.a+al*(1.-o.a);}if(o.a>0.)o.rgb/=o.a;return o;}float UPV;vec4 lay(sampler2D A,sampler2D B,vec2 t,vec3 k){vec4 m=texture2D(A,t);if(m.a<.004)return vec4(0.);vec3 c=pow(m.rgb,vec3(2.2))*k.x;float ty=clamp(t.y,.003,.997)*.5;float d=texture2D(B,vec2(t.x,ty+.5)).r,e=texture2D(B,vec2(t.x,ty)).r;d*=d*k.y;e*=e*k.z;UPV=max(m.r,max(m.g,m.b));return vec4(c*(AMB*WT.x+SC*(WT.y*d+WT.z*e)+MC*WT.w*d),m.a);}vec4 farL(vec2 p,float bl){vec2 t=vec2(1.-p.x/2.9,1.-(p.y-.08)/.41);if(t.x<0.||t.y<0.||t.y>1.||t.x>1.||ON.x<.01)return vec4(0.);vec4 m=lay(FM,FC,t,KF);if(m.a<.02)return vec4(0.);vec3 L=m.rgb;L=mix(L,vec3(.8)*(AMB+SC*WT.y),FX.z*.55*ss(.55,.85,UPV));vec3 hz=hazeC((PP-p.x)/F);float hf=.07+.34*ss(1.0,2.3,p.x)+.10*WX.x+.42*WX.z+.12*WX.y;L=mix(L,hz,sat(hf));float n=texture2D(FN,t).r;n=n*n*1.2;vec3 warm=mix(vec3(1.,.60,.26),vec3(1.,.78,.50),sat(n*.8));L+=warm*n*FX.y*1.15*(1.-.5*WX.z);return vec4(L,m.a*ON.x*(1.-ss(2.02,2.52,p.x)));}vec3 back(vec2 p,float hq){vec2 d=vec2((PP-p.x)/F,(HOR-p.y)/F);vec3 c=sky(d,hq);vec3 hz=hazeC(d.x);if(d.y<.12){vec4 m=mount(d,hz);c=mix(c,m.rgb,m.a);}float fz=exp(-max(d.y,0.)*26.)*(.35+.4*WX.z+.18*ss(-.1,-.7,d.x));c=mix(c,hz,sat(fz));vec4 f=farL(p,0.);c=mix(c,f.rgb,f.a);vec2 g=(p-vec2(.8375,.27))*vec2(1.,.55);c+=vec3(1.,.66,.34)*FX.y*ON.x*(.040*exp(-dot(g,g)*95.)+.035*exp(-abs(p.y-.455)*24.)*ss(2.2,1.2,p.x));return c;}uniform vec4 BE;float shD(vec2 W){float al=dot(W-BE.xy,vec2(-BE.w,BE.z));return dot(W-BE.xy,BE.zw)+.55*sin(al*.21+.4)+.22*sin(al*.57+2.1);}const float KS=.68,GS=.83,GB=.36;float vid(float al,float id){float a=nz(vec2(id*.1371+.2,.11)).a,b=nz(vec2(al*.0085+id*.271,.31+id*.093)).b-.5,c=nz(vec2(al*.034+id*.617,.77)).b-.5;return (1.20+.30*a+.34*b+.07*c)*(1.+.28*WX.w);}float del(float al,float id){return .030*(al+34.)+1.5*nz(vec2(id*.2173+.4,.53)).a+1.1*nz(vec2(al*.0036+id*.389,.67)).b;}vec4 wave(float al,float s,float t,float v){float b=v*v/(KS*KS),S0=sqrt(b+20.),t0=2.*(S0-v/KS)/KS,up=v/GS,hi=v*up*.5,x;if(t<t0){float q0=S0-KS*t*.5;x=b-q0*q0;}else if(t<t0+up){float e=t-t0;x=v*e-.5*GS*e*e;}else{float e=t-t0-up;x=hi-.5*GB*e*e;}float pa=s<0.?2.*(S0-sqrt(b-max(s,-20.)))/KS:t0+(v-sqrt(max(0.,v*v-2.*GS*s)))/GS;float dn=t0+up+sqrt(max(0.,2.*(hi-s)/GB));return vec4(x,s>hi?-1.:t-pa,s>hi?-1.:t-dn,hi);}vec2 seaS(vec2 W,float foot,float w,float cal){vec2 s=vec2(0.),p=W;float fr=.62,a=1.,an=2.28;for(int i=0;i<12;i++){vec2 d=vec2(cos(an),sin(an));float x=dot(d,p)*fr+T*sqrt(fr*9.8)*.62+float(i)*3.7,e=exp(sin(x)-1.),g=e*cos(x);p-=d*g*a*.22;float l=fr*foot*.42;s+=d*g*fr*a/(1.+l*l);fr*=1.33;a*=.765;an=2.28+(.35+.10*float(i))*sin(float(i+1)*2.39996);}return s*w*cal;}vec2 cell(vec2 p){vec2 g=floor(p),f=p-g;float a=9.,b=9.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 o=vec2(float(i),float(j));vec4 r=nz((g+o+.5)/256.);vec2 h=vec2(r.a,nz((g+o+.5)/256.+vec2(.37,.59)).a);vec2 d=o+h-f;float l=dot(d,d);if(l<a){b=a;a=l;}else if(l<b)b=l;}return vec2(sqrt(a),sqrt(b));}float lace(vec2 W,float dens){vec2 q0=W+(nz(W*.035).rg-.5)*.9;vec2 c=cell(q0*2.3),e=cell(q0*5.9+3.);float n=nz(W*.021+T*.003).b;float w1=mix(.02,.62,dens),w2=mix(.0,.75,dens);float a=ss(w1+.05,w1*.35,c.y-c.x),b=ss(w2+.05,w2*.35,e.y-e.x);return sat(max(a*(.55+.45*b),b*ss(.35,.9,dens)))*ss(.95-dens,1.25-dens,n+.45);}vec3 beach(vec2 p){float d=max(p.y-HOR,.0045),a=(PP-p.x)/F,Y=4.*F/d,X=a*Y;vec2 W=vec2(X,Y);float al=dot(W-BE.xy,vec2(-BE.w,BE.z)),s=shD(W);float w=.42+1.25*WX.w,foot=Y*Y/(4.*F*R.y*V.w);float P=7.4,i0=floor(T/P),L=-.55+.10*sin(T*.21+al*.05),dw=99.,ag=99.,vm=1.70*(1.+.28*WX.w),hw=vm*vm*.5/GS-.12+(nz(vec2(al*.012,.21)).b-.5)*.5,gx=0.,fs=0.;vec4 q1=vec4(-20.,-1.,-1.,0.),q2=q1,q3=q1;vec3 tt=vec3(-1.);bool cl=s>-24.;if(cl){{float id=i0;float t=T-id*P-del(al,id);tt.x=t;q1=t>0.?wave(al,s,t,vid(al,id)):vec4(-20.,-1.,-1.,0.);}{float id=i0-1.;float t=T-id*P-del(al,id);tt.y=t;q2=wave(al,s,max(t,0.),vid(al,id));}{float id=i0-2.;float t=T-id*P-del(al,id);tt.z=t;q3=wave(al,s,max(t,0.),vid(al,id));}for(int i=0;i<3;i++){vec4 z=i==0?q3:(i==1?q2:q1);L=max(L,z.x);if(z.z>0.)dw=min(dw,z.z);if(z.y>0.){ag=z.y;gx=max(z.x,0.);}}}float near=ss(60.,24.,Y);vec3 lt=AMB*1.25+SC*(WT.y+WT.z*.3)*.35+MC*.2;vec3 v=normalize(vec3(a,1.,-d/F));vec3 sand=vec3(0.);vec2 gs=vec2(0.);float wet=0.;if(s>L){gs=(nz(W*.022).rg-.5)*.60+(nz(W*vec2(.06,.085)+.3).rg-.5)*.42+(nz(W*.33).rg-.5)*.34/(1.+foot*14.)+(nz(W*1.3).rg-.5)*.34/(1.+foot*40.);float gr=nz(W*2.9).a*.6+nz(W*6.1+.4).a*.4,gm=nz(W*.09).b*.6+nz(W*.31).b*.4;gr=mix(gr,.5,sat(foot*30.));wet=ss(hw+.55+.5*(gm-.5),hw-.15+.5*(gm-.5),s);wet=max(wet,WX.y*.75);vec3 alb=mix(vec3(.42,.285,.175),vec3(.50,.350,.225),gm)*(.80+.40*gr);vec2 pc=W*3.1,pi=floor(pc);vec4 pr=nz((pi+.5)/256.);float pd=length((pc-pi-.5-(vec2(pr.a,nz((pi+.5)/256.+vec2(.37,.59)).a)-.5)*.6)*vec2(1.,.8))/(.05+.09*fract(pr.a*37.));alb=mix(alb,mix(vec3(.62,.56,.47),vec3(.17,.14,.11),fract(pr.a*91.)),ss(1.,.75,pd)*step(.955,fract(pr.a*17.3)));alb=mix(alb,alb*vec3(.50,.45,.40),wet);gs*=1.-.86*wet;vec2 sh=normalize(SD.xy+.0001);float rel=dot(gs,-sh);sand=alb*(AMB*WT.x*(.95-.25*length(gs)*.5)+SC*(WT.y*.92*sat(.80+.75*rel)+WT.z*.30*sat(.70+1.1*rel)*vec3(.74,1.04,1.45))+MC*WT.w*(.7+.5*rel))*1.12;sand=mix(sand,vec3(.78,.82,.88)*(AMB*1.15+SC*WT.y*.75)*(1.+.3*rel),FX.z*.88*(1.-wet));}if(s>hw+1.3&&WX.y<.02){return mix(sand,hazeC(a),(.03+.45*WX.z*exp(-d*3.)));}float dep=max(0.,L-s)*.085;float film=ss(.0,.10,L-s);bool isw=s<L;vec2 sl=vec2(0.);float crest=0.,cf=0.;if(isw){float gust=ss(.3,.75,fb3(W*vec2(.0035,.011)+T*.0022));sl=seaS(W,foot,w,.052)*mix(.55,1.3,gust);sl+=((nz(W*vec2(.105,.19)*mat2(.9,-.43,.43,.9)+vec2(-.02,.03)*T).rg-.5)*.10+(nz(W*vec2(.36,.52)+vec2(.017,-.06)*T).rg-.5)*.11/(1.+foot*8.)+(nz(W*vec2(.9,1.2)-vec2(.05,.08)*T).rg-.5)*.08/(1.+foot*20.))*w;sl*=mix(.30,1.,sat(dep*3.));if(cl)for(int i=0;i<3;i++){vec4 z=i==0?q1:(i==1?q2:q3);float t=i==0?tt.x:(i==1?tt.y:tt.z),v=sqrt(2.*GS*max(z.w,.01)),up=ss(-19.,-10.,z.x)*step(.001,z.w);float t0=2.*(sqrt(v*v/(KS*KS)+20.)-v/KS)/KS,run=t-t0;if(run>v/GS||t<=0.)continue;float x=s-z.x,xb=-3.6+3.2*(nz(vec2(al*.019+v*3.7,.43)).b-.5)-1.6*WX.w,bk=ss(xb-.9,xb+.7,z.x),fad=run>0.?1.-.75*run*GS/v:1.;float k=x>0.?mix(5.,14.,bk):mix(.75,2.4,bk),h=exp(-x*x*k)*up*(v-.55)*mix(1.,.55,bk)*fad;sl+=BE.zw*(-2.*x*k*h)*.075*near;crest+=h*(1.-bk);float wd=(.16+.42*bk)*(.7+.6*nz(vec2(al*.06,T*.05+v)).b);cf=max(cf,bk*fad*ss(-wd*1.7,-wd*.25,x)*ss(.05,-.02,x));}}if(WX.y>.02&&isw){for(int i=0;i<2;i++){float k=float(i);vec2 c=W*(1.1+k*.7)+k*7.3,id=floor(c);vec4 r=nz((id+.5)/256.+k*.13);float tm=fract(T*(.8+.5*r.a)+r.b*7.);vec2 e=fract(c)-.5-(r.xy-.5)*.5;float l=length(e);sl+=normalize(e+.0001)*sin(28.*(l-tm*.45))*exp(-abs(l-tm*.45)*22.)*(1.-tm)*.30*WX.y/(1.+foot*2.2);}}if(!isw)sl=gs*.10;float rough=isw?(.012+.045*w)*(1.-.5/(1.+foot*.5))+.008:.03;vec3 n=normalize(vec3(-sl.x,-sl.y,1.)),r=reflect(v,n);r.z=abs(r.z)+.002;r.y=max(r.y,.08);float ct=max(dot(-v,n),0.),fr=.02+.98*pow(1.-ct,5.);fr=mix(fr,.02+.60*pow(1.-ct,3.2),.40*ss(14.,60.,Y));vec2 rd=vec2(r.x/r.y,r.z/r.y);vec3 rf=sky(rd,0.),hz=hazeC(rd.x);vec4 m=mount(rd*vec2(1.,.92),hz);rf=mix(rf,m.rgb,m.a*.9);vec3 fa=vec3(0.);float fw=0.;for(int i=0;i<5;i++){float k=(float(i)+.35+.5*nz(q*R/256.).a)/5.,ye=rd.y*(1.-.75*k)+rough*(k*2.2-.35)*1.4;vec4 f=farL(vec2(PP-(rd.x+(k-.5)*rough*.30)*F,HOR-ye*F),0.);fa+=f.rgb*f.a;fw+=f.a;}fa/=5.;fw/=5.;rf=rf*(1.-fw)+fa;vec3 c;if(isw){vec2 Wb=W-sl*dep*1.6;float bm=nz(Wb*.09).b*.6+nz(Wb*.31).b*.4,bg=mix(nz(Wb*2.9).a,.5,sat(foot*30.));vec3 bed=mix(vec3(.30,.225,.145),vec3(.40,.31,.205),bm)*(.86+.28*bg)*(1.-.22*ss(.35,.65,nz(Wb*.052+.7).b)*ss(.1,.5,dep));vec2 cq=Wb*.42+(nz(Wb*.05+T*.006).rg-.5)*1.2;float ca=0.;if(near>.01&&dep<2.2&&SC.g>.01){vec2 c1=cell(cq+vec2(T*.10,T*.06)),c2=cell(cq*1.27-vec2(T*.08,-T*.09)+4.);ca=pow(1.-sat(c1.y-c1.x),5.)*pow(1.-sat(c2.y-c2.x),3.);}vec3 bl=bed*(AMB*WT.x*.85+SC*(WT.y*(.60+2.6*ca*ss(.02,.25,dep)*ss(2.2,.5,dep)*near)+WT.z*.18)+MC*WT.w*.6);vec3 ex=exp(-vec3(1.55,.50,.42)*dep*2.4);vec3 body=mix(vec3(.030,.150,.150),vec3(.010,.052,.070),ss(.3,2.6,dep))*lt*(1.-.3*WX.x);vec3 th=bl*ex+body*(1.-ex);th+=vec3(.05,.21,.18)*lt*crest*.55*near*(1.-WX.x*.5);c=mix(th,rf,fr*mix(.55,1.,film));vec2 s2=sl+((nz(W*vec2(.9,1.25)+T*vec2(.03,-.11)).rg-.5)*.30/(1.+foot*8.)+(nz(W*vec2(.21,.33)-T*vec2(.02,.05)).rg-.5)*.14/(1.+foot*2.2))*w;vec3 n2=normalize(vec3(-s2,1.));float rp=mix(900.,260.,sat(foot*.6));float g=pow(max(dot(n2,normalize(SD-v)),0.),rp)*rp*.035;c+=SC*LD.x*EX.y*g*mix(.35,1.,fr)*.9*(1.-.92*WX.x);rp*=2.2;g=pow(max(dot(n2,normalize(MD-v)),0.),rp)*rp*.035;c+=MC*g*.55;if(near>.01&&s>-7.5){float edge=L-s,md=ss(-2.6,.1,s);vec2 dr=BE.zw*gx*.75*md;float xz=ss(-4.6,-2.4,s+2.4*(nz(W*.03).b-.5)),old=exp(-ag/2.1),dens=sat(xz*(.03+.76*old));float fo=dens>.03?lace(W-dr,dens):0.;float rim=ss(.0,.03,edge)*ss(.05+.16*old,.015,edge)*(.25+.75*old)*ss(.10,.40,nz(vec2(al*.30,.4)).b+.35*old);float cr=cf>.02?ss(.26,.60,cf*.66+(nz(W*.21-BE.zw*T*.05).b-.5)*.6+(nz(W*.83-T*.03).b-.5)*.5):0.;fo=sat(max(max(fo*.92,rim),cr))*near;vec3 fc=vec3(.88,.91,.92)*(AMB*WT.x*.86+SC*(WT.y*.85+WT.z*.45)+MC*WT.w)*(.86+.22*nz(W*.6).b);c=mix(c,fc,fo);}}else{float sheen=.12+.88*exp(-dw*.42);c=mix(sand,rf,sat(fr*1.05+.03*sheen)*wet*mix(.22,.90,sheen)*(1.-.6*FX.z));c*=1.-.30*ss(.10,.0,s-L)*near;}c=mix(c,hazeC(a),(.55*exp(-d*70.)+.03+.45*WX.z*exp(-d*3.))*(.6+.4*WX.x));return c;}vec3 aces(vec3 x){vec3 a=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);vec3 b=1.-exp(-x*1.75);return mix(a,b,.55);}void main(){vec2 p=vec2(V.x+(1.-q.x)*V.y,V.z+(1.-q.y)*V.w);vec3 c;if(p.y>XE.y){gl_FragColor=vec4(0.);return;}if(p.y<.4662)c=back(p,1.);else c=beach(p);c+=vec3(.55,.62,.75)*FX.x*.10;c*=EX.x;c=aces(c);c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.10);c=pow(max(c,0.),vec3(1./2.2));c+=(nz(gl_FragCoord.xy/256.).a-.5)/255.*1.4;gl_FragColor=vec4(c,1.);}";
var TEXK={"L":{"far":[0.4761,1.985,0.692],"grd":[0.2991,1.538,2.996],"palm":[0.1448,2.254,2.97],"mir":[0.1772,0.324,0.05],"fri":[0.5181,0.731,1.019]},"S":{"far":[0.4677,1.966,0.609],"grd":[0.2884,1.436,2.672],"palm":[0.134,2.103,2.612],"mir":[0.1717,0.375,0.05],"fri":[0.5181,0.731,1.019]}};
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
var WARM = null, GLO = { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'low-power' };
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
  this.quality = 1; this.frameAcc = 0; this.frameN = 0;
  this.lastLightKey = '';

  var st = document.createElement('style'); st.id = 'bksky-style'; st.textContent = CSS; document.head.appendChild(st);
  this.gc = WARM ? WARM.gc : document.createElement('canvas'); this.gc.className = 'bksky-gl';
  this.fc = document.createElement('canvas'); this.fc.className = 'bksky-fx';
  this.fade = document.createElement('div'); this.fade.className = 'bksky-fade';
  var gl = null;
  try { gl = this.gc.getContext('webgl', GLO) || this.gc.getContext('experimental-webgl'); } catch (e) {}
  if (gl) { this.gc.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.lost = true; }, false);
    this.gc.addEventListener('webglcontextrestored', function () { self.lost = false; if (self.initGL(self.gl)) self.kick(); }, false); }
  if (!gl || !this.initGL(gl)) { this.failed = true; st.parentNode.removeChild(st); return; }
  scene.classList.add('bksky-on');
  scene.appendChild(this.gc); scene.appendChild(this.fc); scene.appendChild(this.fade);
  this.ctx = this.fc.getContext('2d');
  this.pill = document.createElement('button'); this.pill.type = 'button'; this.pill.className = 'bksky-pill';
  this.pill.title = 'Live weather for your area - click to preview other skies';
  this.pill.onclick = function () { self.setMode(MODES[(MODES.indexOf(self.mode) + 1) % MODES.length]); };
  hero.appendChild(this.pill);

  this.reduce = false; try { this.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  this.resize(); this.loadLayers();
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
  var pr = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); if (!pr || pr.precision < 20 || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 13) return false;
  var p = WARM && WARM.gl === gl ? WARM.p : null; WARM = null;
  if (!p) { var v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS); if (!v || !f) return false;
  p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); }
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { window.__bkskyErr = gl.getProgramInfoLog(p); return false; }
  gl.useProgram(p);
  var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  var U = {}, T = {}, self = this; ['R', 'V', 'T', 'SD', 'SC', 'MD', 'MC', 'AMB', 'NGT', 'WX', 'FX', 'EX', 'WT', 'KF', 'KG', 'KP', 'KI', 'KR', 'XE', 'ON', 'LD', 'BE'].forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
  this.gl = gl; this.U = U; this.tex = T; this.on = this.imgs ? [1, 1, 1, 1] : [0, 0, 0, 0];
  ['SKY', 'NZ', 'FM', 'FC', 'FN', 'GM', 'GC', 'PM', 'PC', 'IM', 'IC', 'RM', 'RC'].forEach(function (n, i) {
    var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (z) { gl.texParameteri(gl.TEXTURE_2D, z[0], z[1]); });
    gl.uniform1i(gl.getUniformLocation(p, n), i); T[n] = { t: t, u: i }; });
  this.makeNoise(); this.skyKey = null;
  if (this.imgs) this.putTex();
  return true;
};
BKSky.prototype.makeNoise = function () {
  var N = 256, r = rng(4711), gl = this.gl, L = {}, px = new Uint8Array(N * N * 4), h = new Float32Array(N * N), v = new Float32Array(N * N), i, x, y;
  function lat(c) { if (L[c]) return L[c]; var a = new Float32Array(c * c); for (var i = 0; i < a.length; i++) a[i] = r(); return L[c] = a; }
  function val(x, y, c) { var a = lat(c), X = x / N * c, Y = y / N * c, x0 = Math.floor(X), y0 = Math.floor(Y), u = X - x0, w = Y - y0; u = u * u * u * (u * (u * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10); var x1 = (x0 + 1) % c, y1 = (y0 + 1) % c; x0 %= c; y0 %= c; return lerp(lerp(a[y0 * c + x0], a[y0 * c + x1], u), lerp(a[y1 * c + x0], a[y1 * c + x1], u), w); }
  for (y = 0; y < N; y++) for (x = 0; x < N; x++) { i = y * N + x; v[i] = val(x, y, 16); h[i] = val(x, y, 16) * .5 + val(x, y, 32) * .3 + val(x, y, 64) * .14; }
  for (y = 0; y < N; y++) for (x = 0; x < N; x++) { i = y * N + x; var gx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], gy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    px[i * 4] = clamp(127.5 + gx * 1500, 0, 255); px[i * 4 + 1] = clamp(127.5 + gy * 1500, 0, 255); px[i * 4 + 2] = clamp((v[i] - .5) * 1.12 + .5, 0, 1) * 255; px[i * 4 + 3] = r() * 256; }
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.NZ.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
};
/* ---------------------------------------------------------------- pictures of the 3D layers (built with code in Blender) */
var LAYERS = [['FM', 'far_m'], ['FC', 'far_c'], ['FN', 'far_n']];
BKSky.prototype.loadLayers = function () {
  var self = this, small = this.W < 700 || window.__bkskyWeak, set = small ? 'S' : 'L';
  getLayers(set).then(function (o) {
    return Promise.all(LAYERS.map(function (l) { return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(function () { ok(im); }, function () { ok(im); }); }; im.onerror = no; im.src = 'data:image/webp;base64,' + o[l[1]]; }); }));
  }).then(function (a) { self.imgs = a; var i = 0; (function next() { if (!self.lost) self.putTex(i); if (++i < a.length) return setTimeout(next, 20); self.fadeT = 0; self.renderOnce = true; self.kick(); })(); })['catch'](function (e) { window.__bkskyErr = 'layers ' + e; });
};
BKSky.prototype.putTex = function (only) {
  var gl = this.gl, self = this;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  this.imgs.forEach(function (im, i) { if (only != null && only !== i) return; var t = self.tex[LAYERS[i][0]]; gl.activeTexture(gl.TEXTURE0 + t.u); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); });
};
function unz(b64) { var b = atob(b64.replace(/\s/g, '')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
var PAGES = { L: ["169214016531466827"], S: ["4089483180250203446"] };
function keep(u) {                                  /* download once, then read from this device; change v= after new pictures */
  function net() { return fetch(u); }
  try { if (!window.caches) return net(); return caches.open('bk-scene8').then(function (c) { return c.match(u).then(function (m) { return m || net().then(function (r) { if (r.ok) c.put(u, r.clone())['catch'](function () {}); return r; }); }); })['catch'](net); } catch (e) { return net(); }
}
function getLayers(set) {
  if (window.__bksky8tex) return Promise.resolve(window.__bksky8tex[set]);
  return Promise.all(PAGES[set].map(function (id) { return keep('/feeds/pages/default/' + id + '?alt=json&v=2').then(function (r) { return r.json(); }).then(function (d) { return d.entry.content.$t; }); })).then(function (a) {
    var o = {}; a.join('\n').replace(/BK8\[(\w+):([A-Za-z0-9+\/=\s]+)\]/g, function (_, k, v) { o[k] = (o[k] || '') + v.replace(/\s/g, ''); }); if (!o.far_m) throw 'empty'; return o; });
}

/* --------------------------------------------------------------- layout */
BKSky.prototype.resize = function () {
  var r = this.scene.getBoundingClientRect();
  var W = Math.max(300, Math.round(r.width)), H = Math.max(260, Math.round(r.height));
  this.W = W; this.H = H;
  var dpr = window.devicePixelRatio || 1;
  this.dpr2 = Math.min(dpr, 2);
  var gs = Math.min(dpr, W < 700 ? 1.8 : 1.6) * this.quality;
  this.gs = gs; this.gc.width = Math.round(W * gs);
  this.fc.width = Math.round(W * this.dpr2); this.fc.height = Math.round(H * this.dpr2);
  var vw = Math.min(W, window.innerWidth || W); this.vw = vw;
  /* Hs = height of the picture in css px; on narrow screens the sky is taller */
  var hb = this.hero.getBoundingClientRect(), bt = this.hero.querySelector('.ac-primary,.bk-home-intro a'), low = (bt ? bt.getBoundingClientRect().bottom : hb.top + hb.height * .48) - r.top; this.low = low;
  /* phones: the whole picture (mosque + palm) stands under the button */
  var Hs = vw < 700 ? clamp((clamp(hb.bottom - r.top, H * .5, H) - low - 12) / .845, vw * .84, Math.min(H, vw)) : Math.max(H, W / 2.86); this.Hs = Hs;
  var asp = vw / Hs, u0 = vw < 700 ? clamp(1.235 - asp, 0, .66) : asp < 1.5 ? .66 * clamp((1.5 - asp) / .83, 0, 1) : 0;
  var left = r.left < 0 && W > vw ? -r.left : 0;               /* the scene can be wider than a phone */
  this.V = [u0 - (W - left - vw) / Hs, W / Hs, 1 - H / Hs, H / Hs];
  if (Hs > H) this.V[2] = (1 - H / Hs) * .55;
  var hr = this.hero.getBoundingClientRect(); this.Ey = clamp(hr.bottom - r.top, H * .5, H); this.XT = Math.round(.092 * Hs);
  this.gc.height = Math.round((H + this.XT) * gs); this.gc.style.cssText = 'height:' + (H + this.XT) + 'px!important;bottom:auto!important';
  var yb0 = this.V[2] + H / Hs; this.XE = [this.V[2] + this.Ey / Hs, yb0]; this.V[3] = (H + this.XT) / Hs;
 this.yh = (.466 - this.V[2]) * Hs; this.s = Math.min(H / 700, vw / 520);
  var self = this, X = function (u) { return W - (u - self.V[0]) * Hs; };
  var yb = (1 - this.V[2]) * Hs;
  this.shore = [[W + 40, this.yh], [X(.62), this.yh + .10 * Hs], [X(1.10), this.yh + .42 * Hs], [X(1.20), Math.max(yb, H) + 40]];
  var self2 = this, wd = function (u, y) { var d = Math.max(y - .46, .02), Y = 4 * 1.54 / d; return [(1.17 - u) / 1.54 * Y, Y]; }, ph = vw < 700, uw = vw / Hs, yv = this.XE[0], ub = u0 + uw * (ph ? .52 : .33), A = wd(ub, yv), B = wd(u0, .46 + (yv - .46) * (ph ? .60 : .47)), bx = B[0] - A[0], by = B[1] - A[1], bl = Math.sqrt(bx * bx + by * by);
  this.BE = [A[0], A[1], by / bl, -bx / bl];
  this.waterX = X(ub) - 40; this.lastLightKey = '';
  this.renderOnce = true; this.kick();
};

/* ---------------------------------------------------------------- light: the real atmosphere (Rayleigh + Mie + ozone) */
var BR = [5.8e-6, 13.5e-6, 33.1e-6], BO = [.65e-6, 1.881e-6, .085e-6], RE = 6371e3, RA = 6451e3;
function shell(oy, dy, R) { var b = oy * dy, c = oy * oy - R * R, d = b * b - c; return d < 0 ? -1 : -b + Math.sqrt(d); }
function optical(oy, dy, n) { var L = shell(oy, dy, RA), ds = L / n, r = 0, m = 0, o = 0; if (oy * dy < 0 && oy * oy * (1 - dy * dy) < RE * RE * .99985) return null; for (var i = 0; i < n; i++) { var t = (i + .5) * ds, h = Math.sqrt(oy * oy + t * t + 2 * oy * t * dy) - RE; if (h < 0) h = 0; r += Math.exp(-h / 8000) * ds; m += Math.exp(-h / 1200) * ds; o += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * ds; } return [r, m, o]; }
function trans(q, bm) { return q ? [0, 1, 2].map(function (i) { return Math.exp(-(BR[i] * q[0] + bm * 1.1 * q[1] + BO[i] * q[2])); }) : [0, 0, 0]; }
function atmosphere(alt, bm) {                     /* 64 x 32 table: angle from the sun, height above the horizon */
  var W = 64, H = 32, px = new Uint8Array(W * H * 4), sy = Math.sin(alt), cy = Math.cos(alt), avg = [0, 0, 0], ws = 0, zen = null, N = 14;
  var O = RE + 60, dg = alt / D2R, dayS = sstep(-7, 30, dg), gd = Math.exp(-Math.pow((dg - 1) / 5, 2)), s0 = trans(optical(O, Math.max(.0, sy) + .02, 24), bm), ms = .012 * sstep(-9, 0, dg) + .105 * Math.pow(Math.max(0, sy), .75), MS = [ms * (.86 * s0[0] + .20), ms * (.88 * s0[1] + .27), ms * (1.02 * s0[2] + .52)];
  for (var y = 0; y < H; y++) { var el = Math.pow(y / (H - 1), 2), e = Math.asin(Math.min(1, el)), se = Math.sin(e) + .002, ce = Math.cos(e);
    var L = shell(O, se, RA), samp = [], ds = L / N, pr = 0, pm = 0, po = 0, t = 0;
    for (var i = 0; i < N; i++) { var a0 = Math.pow(i / N, 2) * L, a1 = Math.pow((i + 1) / N, 2) * L, st = a1 - a0; t = (a0 + a1) / 2; var X = t * ce, Yy = O + t * se, R = Math.sqrt(X * X + Yy * Yy), h = Math.max(0, R - RE); var hr = Math.exp(-h / 8000) * st, hm = Math.exp(-h / 1200) * st; pr += hr; pm += hm; po += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * st; samp.push([X, Yy, R, hr, hm, pr, pm, po]); }
    for (var x = 0; x < W; x++) { var az = x / (W - 1) * Math.PI, sx = cy * Math.cos(az), mu = ce * sx + se * sy, c = [0, 0, 0], phr = .0596831 * (1 + mu * mu), g = .76, phm = .1193662 * ((1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
      for (i = 0; i < N; i++) { var s = samp[i], dy = (s[0] * sx + s[1] * sy) / s[2], q = optical(s[2], dy, 6); if (!q) continue; for (var k = 0; k < 3; k++) { var tr = Math.exp(-(BR[k] * (q[0] + s[5]) + bm * 1.1 * (q[1] + s[6]) + BO[k] * (q[2] + s[7]))); c[k] += tr * (BR[k] * s[3] * (phr + .035) + bm * s[4] * (phm + .03)); } }
      for (k = 0; k < 3; k++) { var tv = 1 - Math.exp(-(BR[k] * pr * 1.25 + bm * pm + BO[k] * po * .5)); c[k] = c[k] * (k === 1 ? 1 - .10 * gd : k === 2 ? 1 + .25 * gd : 1) + tv * MS[k]; } var j = (y * W + x) * 4, w = se * (x === 0 || x === W - 1 ? .5 : 1) * (y + 1); ws += w; for (k = 0; k < 3; k++) { c[k] *= 3.14159; avg[k] += c[k] * w; px[j + k] = Math.min(255, Math.pow(c[k] / 4, .25) * 255 + .5); } px[j + 3] = 255; } }
  return { px: px, avg: avg.map(function (v) { return v / ws; }), sun: trans(optical(O, Math.sin(Math.max(alt, -.012)) + .004, 40), bm) };
}
function lum(c) { return c[0] * .2126 + c[1] * .7152 + c[2] * .0722; }
BKSky.prototype.dirOf = function (alt, az, moon) {       /* where the sun or the moon stands in the picture */
  var x = (((az - VIEW_AZ) + 540) % 360 - 180) * D2R * AZK / 1.54, a = alt * D2R, e = a * .72 * (1 + Math.max(0, alt - 6) / 22) / 1.54 * 1.25; if (Math.abs((((az - VIEW_AZ) + 540) % 360) - 180) > 100) x = (x < 0 ? -1 : 1) * 3;
  if (moon) e = a * .60; var l = Math.sqrt(x * x + 1 + e * e); return [x / l, 1 / l, e / l];
};
BKSky.prototype.light = function (c) { return this.L8 || this.compute(c); };
BKSky.prototype.compute = function (c) {
  var alt = c.sunAlt, bm = (3.2 + 9 * c.fog) * 1e-6 + 1.2e-6 * c.cloud, key = Math.round(alt * (Math.abs(alt) < 12 ? 8 : 2)) + '|' + Math.round(bm * 1e6);
  if (key !== this.skyKey && (!this.sky8 || !this.skyAt || performance.now() - this.skyAt > 90)) { this.skyKey = key; this.skyAt = performance.now(); this.sky8 = atmosphere(clamp(alt, -16, 90) * D2R, bm); var gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.SKY.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.sky8.px); }
  var A = this.sky8, cov = clamp(c.cloud, 0, 1), up = sstep(-.9, .7, alt), thr = 1 - .97 * sstep(.50, .92, cov) - .22 * cov * (1 - sstep(.5, .92, cov));
  var sun = A.sun.map(function (v) { return v * up * 1.15; }), ngt = [.0030, .0046, .0092], night = 1 - sstep(-13, -3, alt);
  var mph = .5 - .5 * Math.cos(c.phase * 6.2832), mI = c.moonAlt > -1 ? mph * sstep(-1, 10, c.moonAlt) * night * (1 - .93 * sstep(.4, .95, cov)) : 0, mc = [.020 * mI, .024 * mI, .033 * mI];
  var amb = A.avg.map(function (v, i) { return v * 1.25 + ngt[i] * .75 + mc[i] * .16; }), g = lum(amb) + lum(sun) * .30 * Math.sin(Math.max(0, alt) * D2R), oc = sstep(.35, 1, cov), gray = [.93, .985, 1.08];
  amb = amb.map(function (v, i) { return lerp(v, g * gray[i], oc * .86) * (1 - .30 * oc - .30 * c.rain - .28 * c.storm); });
  if (alt < 0) amb = amb.map(function (v, i) { return v + [.0062, .0066, .0078][i] * night * oc; });
  var ev = 1 - sstep(8, 24, alt), wt = [1.1, (1 - ev) * thr, ev * thr * 1.0, 1], mor = c.sunAz < 150 ? 1 : 0; if (mor) { wt[1] = thr * (.55 + .45 * (1 - ev)); wt[2] = 0; }
  var Lr = lum(amb) * 1.0 + lum(sun) * (wt[1] * .42 + wt[2] * .30), ex = (1.36 + .20 * sstep(5, 25, alt) * (1 - oc)) * Math.pow(.42 / (Lr + .0105), .74);
  this.L8raw = { sun: sun, amb: amb, ngt: ngt.map(function (v) { return v * night; }), mc: mc, wt: wt, thr: thr, ex: ex, up: up, night: night };
  var tone = function (v) { v = Math.max(0, v); return Math.pow(clamp(v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14), 0, 1), 1 / 2.2); };
  return this.L8 = { day: 1 - night, night: night, gold: ev * up, civ: 0, sunVis: up * thr, sunI: 1, moonI: mI, amb: amb.map(function (v) { return tone(v * ex * .55) * 1.05; }), sunc: sun.map(function (v, i) { return tone((v * (wt[1] + wt[2] * .8) + mc[i]) * ex * .5) * .75; }) };
};
/* a few far gulls, only in calm daylight */
BKSky.prototype.birds = function (c, dt, t, cur) {
  var ok = cur.sunAlt > 1 && cur.rain < .1 && cur.snow < .1 && cur.storm < .1 && !this.reduce; this.bT = (this.bT == null ? 5 : this.bT) - dt;
  if (!this.flock) { if (!ok || this.bT > 0) return; var n = 3 + Math.floor(Math.random() * 4), d = Math.random() > .5 ? 1 : -1, f = []; for (var i = 0; i < n; i++) f.push([-i * (15 + Math.random() * 13), (Math.random() - .5) * 26 + (i % 2 ? i * 5 : -i * 4), Math.random() * 6, .8 + Math.random() * .35]); this.flock = { x: d > 0 ? this.W * .30 : this.W + 40, y: this.yh * (.42 + Math.random() * .3), d: d, f: f, a: 0, s: (3.1 + Math.random() * 1.2) * Math.max(.8, this.s) }; }
  var F = this.flock; F.x += F.d * dt * 15; F.y -= dt * 1.1; F.a = ok ? Math.min(1, F.a + dt * .5) : F.a - dt; if (F.a <= 0 || F.x > this.W + 160 || F.x < this.W * .22) { if (F.x < this.W * .22 && F.a > 0) { F.a -= dt * 1.1; } if (F.a <= 0 || F.x > this.W + 160) { this.flock = null; this.bT = 16 + Math.random() * 26; return; } }
  c.strokeStyle = 'rgba(38,46,58,' + (.62 * clamp(F.a, 0, 1)).toFixed(3) + ')'; c.lineCap = 'round'; c.lineJoin = 'round';
  F.f.forEach(function (b) { var x = F.x + b[0] * F.d, y = F.y + b[1] + Math.sin(t * .5 + b[2]) * 3, s = F.s * b[3], gl = Math.sin(t * .35 + b[2] * 2) > .1, w = gl ? .28 : Math.sin(t * 7.5 + b[2]) * .75; c.lineWidth = .30 * s; c.beginPath(); c.moveTo(x - s * 1.55, y - w * s * .9 + .1 * s); c.quadraticCurveTo(x - s * .75, y - s * (.42 + w * .55), x, y); c.quadraticCurveTo(x + s * .75, y - s * (.42 + w * .55), x + s * 1.55, y - w * s * .9 + .1 * s); c.stroke(); });
  c.lineCap = 'butt';
};
/* ---------------------------------------------------------------- over the edge: grass (from the 3D picture) and small waves */
BKSky.prototype.lip = (function () {
var S, UP = 104, DOWN = 64, box, cv, c, W = 0, Ey = 0, k = 1, sx = 0, vL = 0, vW = 0, spill = null, next = 4;
function lit(Lt, a, m) { var r = []; for (var i = 0; i < 3; i++) r.push(Math.round(255 * Math.min(1, a[i] * (Lt.amb[i] + Lt.sunc[i] * Lt.sunI * .85 * m)))); return r; }
function rgb(a, o) { return 'rgba(' + a[0] + ',' + a[1] + ',' + a[2] + ',' + (o == null ? 1 : o) + ')'; }
function newSpill(at){var m=Math.random,w=Math.min((sx-vL)*.8,230+m()*260),x=at||vL+w*.5+m()*Math.max(1,sx-vL-w),D=26+m()*20,b=[],i;
 if(x-vL-w*.5<300)D=Math.min(D,vW<760?18:27);
 var q={t:0,x:x,w:w,D:D,p:[m()*6,m()*6,m()*6],b:b};for(i=0;i<9;i++)b.push({x:x+(m()-.5)*w*.8,g:3+m()*9,r:.9+m()*1.9});return q}
function es(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
function reach(q,x){var u=(x-q.x)/(q.w*.5);u=Math.max(0,1-u*u);return q.D*Math.pow(u,.8)*(.66+.2*Math.sin(x/33+q.p[0])+.1*Math.sin(x/15+q.p[1])+.04*Math.sin(x/6+q.p[2]))}
function water(q,t,Lt){
 var T=q.t,x0=q.x-q.w*.5,x1=q.x+q.w*.5,pts=[],mx=[],x,i,j;if(T>7)return false;
 for(x=x0;x<=x1;x+=2.5){var d=T-Math.abs(x-q.x)/q.w*.7,R=reach(q,x),s=es(0,1.25,d)*(1-es(1.7,3.9,d));pts.push([x,R*s+(s>.02?Math.sin(x*.09-t*4)*.7*s:0)]);mx.push([x,R*es(0,1.25,d)])}
 function path(P,o){o=o||0;c.beginPath();c.moveTo(x0,UP-o);c.lineTo(x0,UP);for(var j=0;j<P.length;j++)c.lineTo(P[j][0],UP+P[j][1]);c.lineTo(x1,UP);c.lineTo(x1,UP-o);c.closePath()}
 var hl=Math.min(1,.1+Lt.amb[1]*1.4),dry=1-es(3.4,6.6,T),wet=lit(Lt,[.30,.46,.58],.5),bg=getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g)||[246,247,250];
 path(mx);c.fillStyle=rgb(wet,(.14*dry).toFixed(3));c.fill();
 if(T<4.7){
  c.save();c.beginPath();c.rect(0,UP,W,DOWN);c.clip();c.shadowColor='rgba(8,28,48,.26)';c.shadowBlur=5*k;c.shadowOffsetY=2*k;c.fillStyle=rgb(wet);path(pts);c.fill();c.restore();
  c.save();path(pts,1.5);c.clip();var r=S.gc.width/W,sy=S.gc.height/(S.H+S.XT),hid=S.H-Ey;
  c.drawImage(S.gc,x0*r,(Ey-1.5)*sy,(x1-x0)*r,(hid+1.5)*sy,x0,UP-1.5,x1-x0,hid+1.5);
  c.save();c.translate(0,2*(UP+hid));c.scale(1,-1);c.drawImage(S.gc,x0*r,(S.H-DOWN+hid)*sy,(x1-x0)*r,(DOWN-hid)*sy,x0,UP+hid-(DOWN-hid),x1-x0,DOWN-hid);c.restore();
  var cs=getComputedStyle(S.hero),A=cs.getPropertyValue('--q-s1')||'rgba(0,0,0,0)',B=cs.getPropertyValue('--q-s2')||'rgba(0,0,0,0)',g=c.createLinearGradient(0,0,W,0);
  g.addColorStop(0,A);g.addColorStop(.34,B);g.addColorStop(.62,B.replace(/[\d.]+\)\s*$/,'0)'));c.fillStyle=g;if(vW>759)c.fillRect(x0,UP-1.5,x1-x0,DOWN+1.5);
  g=c.createLinearGradient(0,UP,0,UP+q.D);g.addColorStop(0,'rgba('+bg[0]+','+bg[1]+','+bg[2]+',0)');g.addColorStop(1,'rgba('+bg[0]+','+bg[1]+','+bg[2]+',.2)');c.fillStyle=g;c.fillRect(x0,UP,x1-x0,DOWN);c.restore();
  var fo=1-es(2.2,4.2,T),n,y,al=.86*hl*(.3+.7*fo);c.fillStyle='rgba(255,255,255,'+al.toFixed(2)+')';c.beginPath();
  for(j=0;j<pts.length;j++){y=pts[j][1];c[j?'lineTo':'moveTo'](pts[j][0],UP+y-3.2*Math.min(1,y/8))}
  for(j=pts.length-1;j>=0;j--){y=pts[j][1];n=.5+.28*Math.sin(j*.47+q.p[0]*9+t*.6)+.22*Math.sin(j*.21+q.p[1]*5-t*.4);c.lineTo(pts[j][0],UP+y-(3.7+n*n*2.8*(.4+.6*fo))*Math.min(1,y/8))}
  c.closePath();c.fill();c.strokeStyle=rgb(lit(Lt,[.10,.26,.42],.6),.5);c.lineWidth=1.1;c.lineJoin='round';c.beginPath();for(j=0;j<pts.length;j++)if(pts[j][1]>1)c.lineTo(pts[j][0],UP+pts[j][1]-.5);c.stroke();c.fillStyle='rgba(255,255,255,'+(al*.7).toFixed(2)+')';c.beginPath();
  for(j=0;j<64;j++){var h=Math.sin(j*127.1+q.p[2]*311)*43758.5;h-=Math.floor(h);var h2=Math.sin(j*269.5+q.p[0]*183)*24634.6;h2-=Math.floor(h2);var P0=pts[Math.floor(h*(pts.length-1))];y=P0[1]-5.5-h2*h2*13;if(y<2)continue;n=.35+h2*.55;c.moveTo(P0[0]+n,UP+y);c.arc(P0[0],UP+y,n,0,7)}
  c.fill()}
 for(i=0;i<q.b.length;i++){var b=q.b[i],by=UP+reach(q,b.x)+b.g,o=es(1,1.3,T)*(1-es(4.4+i*.2,5.4+i*.2,T));if(o<=0||reach(q,b.x)<6)continue;c.save();c.globalAlpha=o;c.shadowColor='rgba(8,28,48,.28)';c.shadowBlur=2*k;c.shadowOffsetY=k;var dg=c.createLinearGradient(0,by-b.r,0,by+b.r);dg.addColorStop(0,rgb(wet,.6));dg.addColorStop(1,rgb(wet,.16));c.fillStyle=dg;c.beginPath();c.ellipse(b.x,by,b.r*(1.1+(i%3)*.22),b.r,0,0,7);c.fill();c.shadowColor='transparent';c.fillStyle='rgba(255,255,255,'+(.85*hl).toFixed(2)+')';c.beginPath();c.arc(b.x-b.r*.35,by-b.r*.35,b.r*.32,0,7);c.fill();c.restore()}
 return true}

return function (dt, t, cur) {
  S = this; var kd = Math.min(Math.max(window.devicePixelRatio || 1, 1.25), 2);
  if (!box) { box = document.createElement('div'); cv = document.createElement('canvas'); c = cv.getContext('2d'); box.id = 'q-lip'; box.setAttribute('aria-hidden', 'true'); box.appendChild(cv); S.hero.insertAdjacentElement('afterend', box); }
  if (W !== S.W || Ey !== S.Ey || k !== kd || S.lipN !== S.gc.height) { W = S.W; Ey = S.Ey; k = kd; S.lipN = S.gc.height; vW = S.vw; vL = 0; sx = S.waterX; DOWN = Math.max(64, S.XT); cv.width = Math.round(W * k); cv.height = Math.round((UP + DOWN) * k); cv.style.width = W + 'px'; cv.style.height = (UP + DOWN) + 'px'; cv.style.top = -UP + 'px'; }
  var Lt = S.light(cur); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, UP + DOWN);
  if (S.edgeWaves) { if (spill) { spill.t += dt; if (!water(spill, t, Lt)) { spill = null; next = 7 + Math.random() * 7 - cur.wind * 3 - cur.storm * 3; } } else if ((next -= dt) <= 0) spill = newSpill(); }
  S.spill = function (x) { spill = newSpill(x); };
};
})();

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
  var k = this.reduce ? 1 : 1 - Math.exp(-dt * 2.2), cur = this.cur, tgt = this.tgt;
  for (var i = 0; i < KEYS.length; i++) { var key = KEYS[i];
    if (key === 'sunAz' || key === 'moonAz') { var dA = ((tgt[key] - cur[key]) + 540) % 360 - 180; cur[key] = (cur[key] + dA * k + 360) % 360; }
    else { cur[key] = lerp(cur[key], tgt[key], k); if (Math.abs(cur[key] - tgt[key]) < .001) cur[key] = tgt[key]; } }
  if (cur.storm > .4 && !this.reduce) { this.flashT -= dt; if (this.flashT <= 0) { this.spawnBolt(); this.flashT = 3 + Math.random() * 6; } }
  this.flash = Math.max(0, this.flash - dt * 2.6);
  var flash = this.flash * (this.flash > .5 ? 1 : (Math.sin(t * 60) > 0 ? .6 : .2));
  if (this.lost) return;
  if (this.fadeT != null) { this.fadeT += this.reduce ? 9 : real; var self = this; this.on = [.0, .15, .3, .15].map(function (d) { return sstep(d, d + .9, self.fadeT); }); if (this.fadeT > 1.3) this.fadeT = null; }
  this.compute(cur); var L = this.L8raw, gl = this.gl, U = this.U, K = TEXK, sd = this.dirOf(cur.sunAlt, cur.sunAz), md = this.dirOf(cur.moonAlt, cur.moonAz, 1), set = this.W < 700 || window.__bkskyWeak ? 'S' : 'L';
  this.sunX = 1 - ((1.17 - sd[0] / sd[1] * 1.54) - this.V[0]) / this.V[1];
  gl.viewport(0, 0, this.gc.width, this.gc.height);
  gl.uniform2f(U.R, this.gc.width, this.gc.height); gl.uniform4fv(U.V, this.V); gl.uniform1f(U.T, t % 7200);
  gl.uniform3fv(U.SD, sd); gl.uniform3fv(U.MD, md); gl.uniform3fv(U.SC, L.sun); gl.uniform3fv(U.MC, L.mc); gl.uniform3fv(U.AMB, L.amb); gl.uniform3fv(U.NGT, L.ngt);
  gl.uniform4f(U.WX, cur.cloud, cur.rain, cur.fog, cur.wind); gl.uniform4f(U.FX, flash, sstep(2.5, -4, cur.sunAlt) * .62 / L.ex, cur.snow, cur.storm);
  gl.uniform4f(U.EX, L.ex, L.up, sstep(-5, -13, cur.sunAlt) * (1 - .6 * L.mc[1] / .024), cur.phase); gl.uniform4fv(U.WT, L.wt); gl.uniform4f(U.LD, L.thr, L.night, 0, 0);
  gl.uniform3fv(U.KF, K[set].far); gl.uniform3fv(U.KG, K[set].grd); gl.uniform3fv(U.KP, K[set].palm); gl.uniform3fv(U.KI, K[set].mir); gl.uniform3fv(U.KR, K[set].fri); gl.uniform2fv(U.XE, this.XE); gl.uniform4fv(U.ON, this.on);
  gl.uniform4fv(U.BE, this.BE);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  var c = this.ctx, k2 = this.dpr2;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.fc.width, this.fc.height); c.setTransform(k2, 0, 0, k2, 0, 0);
  if ((this.chk = (this.chk || 0) + 1) % 25 === 0) { var sr = this.scene.getBoundingClientRect(), bq = this.W < 700 && this.hero.querySelector('.ac-primary,.bk-home-intro a'); if (sr.height > 0 && (Math.abs(Math.max(260, sr.height) - this.H) > 2 || Math.abs(Math.max(300, sr.width) - this.W) > 2 || (bq && Math.abs(bq.getBoundingClientRect().bottom - sr.top - this.low) > 4))) this.resize(); }
  this.birds(c, dt, t, cur); this.drawWeather(c, dt, cur);
  try { this.lip(dt, t, cur); } catch (e) { window.__bkskyErr = 'lip ' + e; this.lip = function () {}; }
  this.frameAcc += Math.min(real, 1);
  if (this.frameAcc > 3 && this.fadeT == null) { this.frameAcc = 0; if (this.q0 == null) this.q0 = this.quality; if ((this.probes = (this.probes || 0) + 1) < 14) {
    var a = performance.now(), one = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); a = performance.now(); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); var ms = performance.now() - a, lim = this.W < 700 ? 18 : 22;
    if (ms > lim && this.quality > .5) { this.quality = Math.max(.5, this.quality * (ms > lim * 1.8 ? .72 : .86)); this.noUp = 1; this.resize(); }
    else if (ms < 7 && !this.noUp && this.quality < this.q0) { this.quality = Math.min(this.q0, this.quality + .15); this.resize(); } } }
};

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
