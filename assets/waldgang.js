/* ==========================================================================
   Waldgang - die lebendigen Teile der Startseite.
   Die Seite ist ein Gang durch den Wald, vom Tageslicht bis ans Lagerfeuer:
     1. Laub    - Wind und Licht im Laub hinter Michael (Hero)
     2. Weg     - die goldene Linie, die mit dem Scrollen mitgeht
     3. Blaetter- Blattschatten auf der hellen Lichtung (Stimmen)
     4. Tannen  - Blaetterdach am Eingang und Waldrand am Fuss der Lichtung
     5. Tiefe   - leichte Parallaxe der grossen Fotos (nur Desktop)
     6. Naehe   - Kacheln und Weg-Bilder wachsen beim Scrollen
   Grundsatz wie in site.js: alles hier ist Zugabe. Ohne JavaScript, ohne WebGL
   oder bei reduzierter Bewegung steht die Seite vollstaendig da.
   ========================================================================== */
(function () {
  'use strict';

  var ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var breit = matchMedia('(min-width:901px)');

  /* Rechnet nur, solange das Element im Bild und der Tab vorne ist. */
  function solangeSichtbar(el, zeichne, bildProSek) {
    var imBild = false, bild = null, zuletzt = 0, abstand = 1000 / (bildProSek || 60);
    var lauf = function (jetzt) {
      bild = requestAnimationFrame(lauf);
      if (jetzt - zuletzt < abstand - 2) return;
      zuletzt = jetzt;
      zeichne(jetzt / 1000);
    };
    var stellen = function () {
      var an = imBild && !document.hidden;
      if (an && bild === null) bild = requestAnimationFrame(lauf);
      if (!an && bild !== null) { cancelAnimationFrame(bild); bild = null; }
    };
    new IntersectionObserver(function (e) {
      imBild = e[e.length - 1].isIntersecting;
      stellen();
    }, { threshold: 0 }).observe(el);
    document.addEventListener('visibilitychange', stellen);
  }

  /* Ein bildschirmfuellendes Dreieck mit einem Fragment-Shader. */
  function shader(leinwand, quelltext) {
    var gl = leinwand.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return null;
    var bauen = function (art, text) {
      var s = gl.createShader(art);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    var ecke = bauen(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}');
    var flaeche = bauen(gl.FRAGMENT_SHADER,
      '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
      'varying vec2 v;uniform float t;uniform vec2 g;' +
      'float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}' +
      'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);' +
      'return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
      // s(): rundes Rauschen ohne Quadratgitter, -1 bis 1. Die dritte Achse ist
      // die Zeit - die Formen veraendern sich an Ort und Stelle, statt als
      // Muster ueber das Bild zu wandern. (Simplex nach Gustavson/Ashima)
      'vec4 pm(vec4 x){x=(x*34.+1.)*x;return x-floor(x/289.)*289.;}' +
      'float s(vec3 v){vec3 i=floor(v+dot(v,vec3(1./3.))),x0=v-i+dot(i,vec3(1./6.));' +
      'vec3 g=step(x0.yzx,x0.xyz),l=1.-g,i1=min(g.xyz,l.zxy),i2=max(g.xyz,l.zxy);' +
      'vec3 x1=x0-i1+1./6.,x2=x0-i2+1./3.,x3=x0-.5;i=i-floor(i/289.)*289.;' +
      'vec4 p=pm(pm(pm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));' +
      'vec4 j=p-49.*floor(p/49.),x_=floor(j/7.),y_=floor(j-7.*x_),x=(x_*2.+.5)/7.-1.,y=(y_*2.+.5)/7.-1.,k=1.-abs(x)-abs(y);' +
      'vec4 b0=vec4(x.xy,y.xy),b1=vec4(x.zw,y.zw),s0=floor(b0)*2.+1.,s1=floor(b1)*2.+1.,sh=-step(k,vec4(0.));' +
      'vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy,a1=b1.xzyw+s1.xzyw*sh.zzww;' +
      'vec3 g0=vec3(a0.xy,k.x),g1=vec3(a0.zw,k.y),g2=vec3(a1.xy,k.z),g3=vec3(a1.zw,k.w);' +
      'vec4 r=1.79284291-.85373472*vec4(dot(g0,g0),dot(g1,g1),dot(g2,g2),dot(g3,g3));' +
      'vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;' +
      'return 42.*dot(m*m,vec4(dot(g0,x0)*r.x,dot(g1,x1)*r.y,dot(g2,x2)*r.z,dot(g3,x3)*r.w));}' + quelltext);
    if (!ecke || !flaeche) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, ecke);
    gl.attachShader(prog, flaeche);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var ort = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(ort);
    gl.vertexAttribPointer(ort, 2, gl.FLOAT, false, 0, 0);
    var uZeit = gl.getUniformLocation(prog, 't'), uMass = gl.getUniformLocation(prog, 'g');
    return {
      gl: gl,
      messen: function (faktor, hoechstens) {
        var k = leinwand.getBoundingClientRect();
        var f = Math.min(faktor, hoechstens / Math.max(k.width, k.height, 1));
        leinwand.width = Math.max(2, Math.round(k.width * f));
        leinwand.height = Math.max(2, Math.round(k.height * f));
        gl.viewport(0, 0, leinwand.width, leinwand.height);
        gl.uniform2f(uMass, k.width, k.height);
      },
      malen: function (zeit) {
        gl.uniform1f(uZeit, zeit % 3600);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }

  /* --- 1. Laub: Wind und Licht hinter Michael ----------------------------
     Die Leinwand liegt genau ueber dem Foto, ist aber dort durchsichtig, wo
     Michael steht. Er bleibt also das scharfe Originalfoto, nur das ohnehin
     unscharfe Laub bewegt sich. Deshalb reicht auch eine geringe Aufloesung. */
  function laub() {
    var foto = document.getElementById('heroFoto');
    var leinwand = document.getElementById('heroLaub');
    if (!foto || !leinwand) return;
    var s = shader(leinwand,
      'uniform sampler2D f;' +
      'void main(){' +
      // Michaels Umriss, grosszuegig: Kopf mit Haaren, darunter Schultern
      'float kopf=1.-smoothstep(1.,1.28,length((v-vec2(.365,.36))/vec2(.2,.35)));' +
      'float weit=smoothstep(.58,.86,v.y);' +
      'float seite=max(mix(.25,.0,weit)-v.x,v.x-mix(.5,.65,weit));' +
      'float rumpf=(1.-smoothstep(0.,.06,seite))*smoothstep(.48,.6,v.y);' +
      'float w=1.-max(kopf,rumpf);' +
      // q: Bildkoordinaten ohne Verzerrung, damit alle Formen rund bleiben
      'vec2 q=v*vec2(1.5,1.);' +
      // grosse, traege Boe - sie verbiegt alles Kleinere, so entsteht nirgends eine Kante
      'vec2 boe=vec2(s(vec3(q*1.3,t*.1)),s(vec3(q*1.3+vec2(19.2,7.4),t*.1)));' +
      // darin wiegen sich die einzelnen Blattgruppen
      'vec2 r=q*3.6+boe*.55;' +
      'vec2 wiegen=vec2(s(vec3(r,t*.3)),s(vec3(r+vec2(41.3,12.9),t*.3)));' +
      'vec2 zug=boe*.0115+wiegen*.0085;' +
      'vec3 c=texture2D(f,v+zug*vec2(.667,1.)*w).rgb;' +
      // Sonne durchs Laub: weiche Flecken, die aufgehen und vergehen. Im Mittel
      // so hell wie das Foto, damit um Michael herum kein Hof entsteht.
      'float licht=s(vec3(q*1.7+boe*.8,t*.085+20.));' +
      'c*=1.+.17*licht;' +
      'c+=vec3(.15,.12,.04)*smoothstep(.15,.95,licht)*(.25+c.g);' +
      'vec3 staub=vec3(0.);' +
      'for(int i=0;i<11;i++){float k=float(i);' +
      'vec2 o=vec2(fract(h(vec2(k,1.3))+t*.006*(1.+h(vec2(k,4.)))+.02*sin(t*.4+k*2.)),fract(h(vec2(k,2.7))-t*.009*(.6+h(vec2(k,5.)))));' +
      'float g=.0035+.009*h(vec2(k,6.1));' +
      'float d=length((v-o)*vec2(1.5,1.));' +
      'staub+=vec3(1.,.86,.55)*smoothstep(g,g*.2,d)*(.16+.3*h(vec2(k,7.)))*(.55+.45*sin(t*.7+k*3.1));}' +
      'gl_FragColor=vec4((c+max(staub,0.))*w,w);}');
    if (!s) { leinwand.remove(); return; }

    var los = function () {
      var gl = s.gl;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (x) {
        gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]);
      });
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, foto);
      } catch (e) { leinwand.remove(); return; }
      var messen = function () { s.messen(.6, 820); };
      messen();
      addEventListener('resize', messen, { passive: true });
      s.malen(8);
      leinwand.classList.add('da');
      solangeSichtbar(leinwand, function (zeit) { s.malen(zeit + 8); }, 30);
    };
    if (foto.complete && foto.naturalWidth) los();
    else foto.addEventListener('load', los, { once: true });
  }

  /* --- 2. Weg: die goldene Linie -----------------------------------------
     Beginnt streng und rechtwinklig beim Projektmanager, wird nach dem Zitat
     weich und schwingt, und rollt sich bei "angekommen" zur Koru ein. Sie
     wird aus den echten Positionen der Fotos gerechnet und laeuft deshalb nie
     durch den Text. Am Handy fuehrt sie links neben dem Text entlang. */
  function weg() {
    var strecke = document.getElementById('strecke');
    if (!strecke) return;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'pfad');
    svg.setAttribute('aria-hidden', 'true');
    var machen = function (name, klasse) {
      var e = document.createElementNS(NS, name);
      e.setAttribute('class', klasse);
      svg.appendChild(e);
      return e;
    };
    var spur = machen('path', 'spur'), linie = machen('path', 'linie');
    var knospe = machen('circle', 'knospe'), schein = machen('circle', 'schein'), funke = machen('circle', 'funke');
    knospe.setAttribute('r', 6);
    schein.setAttribute('r', 15);
    funke.setAttribute('r', 3.6);
    strecke.insertBefore(svg, strecke.firstChild);

    var kopf = strecke.querySelector('.weg-kopf');
    var kapitel = [].slice.call(strecke.querySelectorAll('.chapter'));
    var band = strecke.querySelector('.weg-quote');
    var fotos = [], tabelle = [], laenge = 0, bisSpirale = 0, yEnde = 0, ist = 0;

    var r = function (x) { return Math.round(x * 10) / 10; };

    var rechnen = function () {
      var o = strecke.getBoundingClientRect();
      var kasten = function (el) {
        var k = el.getBoundingClientRect();
        return { l: k.left - o.left, r: k.right - o.left, t: k.top - o.top, b: k.bottom - o.top, m: (k.left + k.right) / 2 - o.left };
      };
      var K = kapitel.map(kasten), F = kapitel.map(function (c) { return kasten(c.querySelector('.ch-media')); });
      var B = kasten(band), S = kasten(kopf), T = kasten(kapitel[2].querySelector('.ch-text'));
      fotos = F.map(function (f) { return [f.t, f.b]; });
      var mitte = o.width / 2, d, radius, zx, zy, start;

      if (breit.matches) {
        var ecke1 = K[0].t - 46, ecke2 = K[0].b + 54;
        d = 'M' + r(mitte) + ' ' + r(S.b + 4) + 'V' + r(ecke1) + 'H' + r(F[0].m) + 'V' + r(ecke2) + 'H' + r(mitte) + 'V' + r(B.b);
        d += 'C' + r(mitte) + ' ' + r(B.b + 96) + ' ' + r(F[1].m) + ' ' + r(K[1].t - 120) + ' ' + r(F[1].m) + ' ' + r(F[1].t + 30);
        d += 'V' + r(F[1].b - 30);
        d += 'C' + r(F[1].m) + ' ' + r(K[1].b + 150) + ' ' + r(F[2].m) + ' ' + r(K[2].t - 150) + ' ' + r(F[2].m) + ' ' + r(F[2].t + 30);
        d += 'V' + r(F[2].b - 30);
        radius = 62;
        zx = T.l + (T.r - T.l) * .5;
        zy = F[2].b + 62 - radius;
        d += 'C' + r(F[2].m) + ' ' + r(zy + radius + 6) + ' ' + r(zx - 190) + ' ' + r(zy + radius) + ' ' + r(zx) + ' ' + r(zy + radius);
        start = 90;
      } else {
        var x = K[0].l + 7, y = B.b, schwung = 1;
        d = 'M' + r(x) + ' ' + r(F[0].b - 6) + 'V' + r(y);
        radius = 40;
        zy = K[2].b + 54;
        var stueck = (zy - y) / Math.max(2, Math.round((zy - y) / 150));
        while (y < zy - 2) {
          d += 'C' + r(x + 9 * schwung) + ' ' + r(y + stueck * .33) + ' ' + r(x + 9 * schwung) + ' ' + r(y + stueck * .67) + ' ' + r(x) + ' ' + r(y + stueck);
          y += stueck;
          schwung = -schwung;
        }
        zx = x + radius;
        start = 180;
      }
      var gerade = d;
      for (var i = 1; i <= 90; i++) {
        var a = i / 90, w = (start - a * 360 * 2.1) * Math.PI / 180;
        var rad = 7 + (radius - 7) * Math.pow(1 - a, 1.12);
        d += 'L' + r(zx + Math.cos(w) * rad) + ' ' + r(zy + Math.sin(w) * rad);
      }

      svg.setAttribute('viewBox', '0 0 ' + r(o.width) + ' ' + r(o.height));
      svg.setAttribute('width', r(o.width));
      svg.setAttribute('height', r(o.height));
      linie.setAttribute('d', gerade);
      bisSpirale = linie.getTotalLength();
      linie.setAttribute('d', d);
      spur.setAttribute('d', d);
      laenge = linie.getTotalLength();
      var ende = linie.getPointAtLength(laenge);
      knospe.setAttribute('cx', r(ende.x));
      knospe.setAttribute('cy', r(ende.y));
      linie.style.strokeDasharray = laenge + ' ' + laenge;

      tabelle = [];
      for (var l = 0; l <= bisSpirale; l += 8) tabelle.push([linie.getPointAtLength(l).y, l]);
      yEnde = linie.getPointAtLength(bisSpirale).y;
      setzen(ruhig ? laenge : Math.min(ist, laenge));
    };

    var setzen = function (l) {
      ist = l;
      linie.style.strokeDashoffset = laenge - l;
      var p = linie.getPointAtLength(l);
      [schein, funke].forEach(function (k) { k.setAttribute('cx', r(p.x)); k.setAttribute('cy', r(p.y)); });
      svg.classList.toggle('angekommen', l >= laenge - 2);
      // Hinter einem Foto glimmt der Funke nicht, sonst quillt sein Schein am Rand hervor
      var dahinter = fotos.some(function (f) { return p.y > f[0] && p.y < f[1]; }) && l < bisSpirale;
      svg.classList.toggle('unterwegs', l > 4 && l < laenge - 2 && !dahinter);
    };

    var ziel = function () {
      var y = innerHeight * .66 - strecke.getBoundingClientRect().top;
      if (!tabelle.length || y < tabelle[0][0]) return 0;
      if (y >= yEnde) return bisSpirale + (laenge - bisSpirale) * Math.min(1, (y - yEnde) / (innerHeight * .2));
      var a = 0, b = tabelle.length - 1;
      while (a < b) { var m = (a + b + 1) >> 1; if (tabelle[m][0] <= y) a = m; else b = m - 1; }
      return tabelle[a][1];
    };

    rechnen();
    var warten = null;
    var neu = function () { clearTimeout(warten); warten = setTimeout(rechnen, 120); };
    addEventListener('resize', neu, { passive: true });
    addEventListener('load', neu);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(neu);
    if (ruhig) return;
    // Wer den Weg gegangen ist, ist ihn gegangen: die Linie laeuft nicht zurueck.
    solangeSichtbar(strecke, function () {
      var z = ziel();
      if (z > ist + .5) setzen(Math.min(z, ist + Math.max(2, (z - ist) * .075)));
    });
  }

  /* --- 3. Blattschatten auf der Lichtung ---------------------------------
     Zwei Lagen spitzer Blaetter, die im Wind schwanken. Ohnehin weich, also
     sehr klein gerechnet. */
  function blaetter() {
    var leinwand = document.getElementById('blattschatten');
    if (!leinwand) return;
    var s = shader(leinwand,
      'float lage(vec2 p,float zeit,float weich){vec2 z=floor(p);float a=0.;' +
      'for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 i=z+vec2(float(x),float(y));' +
      'float k=h(i+.5);if(k<.24)continue;' +
      'vec2 m=i+.5+(vec2(h(i+3.1),h(i+7.7))-.5)*.8;' +
      'float w=(h(i+1.9)-.5)*2.2+.75+.16*sin(zeit*(.6+k*.7)+k*20.);' +
      'vec2 q=p-m;q=vec2(cos(w)*q.x+sin(w)*q.y,-sin(w)*q.x+cos(w)*q.y);' +
      'float l=.62+.22*k,e=1.-(q.x*q.x)/(l*l);' +
      'a=max(a,smoothstep(-weich,weich,.3*e-abs(q.y))*step(0.,e+.4));}return a;}' +
      'void main(){vec2 p=v*g/150.;' +
      'vec2 wind=vec2(sin(t*.5+v.y*3.)*.09+sin(t*.23)*.12,cos(t*.4+v.x*2.)*.06);' +
      'float nah=lage(p*.62+wind*1.4+3.,t,.17),fern=lage(p*1.12-wind+11.,t*.8,.2);' +
      // dicht oben an den Raendern, zur Mitte und nach unten laeuft es aus
      'float rand=smoothstep(.62,.0,v.y)*mix(1.,.34,smoothstep(.0,.42,v.x)*smoothstep(1.,.58,v.x));' +
      'float zweig=smoothstep(-.4,.35,s(vec3(v*vec2(2.6,1.9)+4.,t*.03)));' +
      'float a=max(nah*.95,fern*.62)*rand*zweig*.34;' +
      'gl_FragColor=vec4(vec3(.25,.27,.13)*a,a);}');
    if (!s) { leinwand.remove(); return; }
    var messen = function () { s.messen(.42, 620); s.malen(4); };
    messen();
    addEventListener('resize', messen, { passive: true });
    if (!ruhig) solangeSichtbar(leinwand, function (zeit) { s.malen(zeit); }, 30);
  }

  /* --- 4. Waldrand: drei Reihen Tannen, vorne dunkel, hinten im Dunst ---- */
  function tannen() {
    var leinwand = document.getElementById('waldrand');
    if (!leinwand || !leinwand.getContext) return;
    var letzte = 0;
    var malen = function () {
      var k = leinwand.getBoundingClientRect(), dichte = Math.min(devicePixelRatio || 1, 2);
      if (Math.round(k.width) === letzte) return;   // Adressleiste am Handy aendert nur die Hoehe
      letzte = Math.round(k.width);
      var B = k.width, H = k.height;
      leinwand.width = B * dichte;
      leinwand.height = H * dichte;
      var st = leinwand.getContext('2d');
      st.setTransform(dichte, 0, 0, dichte, 0, 0);
      var saat = 7;
      var zufall = function () { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };
      var tanne = function (x, fuss, h) {
        var stufen = Math.max(8, Math.round(h / 9)), halb = h * (.17 + zufall() * .09), rechts = [], links = [];
        for (var i = 1; i <= stufen; i++) {
          var a = i / stufen, y = fuss - h + a * h * .98, w = halb * Math.pow(a, .9) + 1, fall = h / stufen * .7;
          [rechts, links].forEach(function (seite, j) {
            var v = j ? -1 : 1, aus = w * (.6 + zufall() * .62);
            seite.push([x + v * aus, y + fall * (.5 + zufall() * .7)], [x + v * aus * .5, y - fall * .05]);
          });
        }
        st.beginPath();
        st.moveTo(x + (zufall() - .5) * 1.5, fuss - h);
        rechts.forEach(function (p) { st.lineTo(p[0], p[1]); });
        links.reverse().forEach(function (p) { st.lineTo(p[0], p[1]); });
        st.closePath();
        st.fill();
      };
      // je Reihe: Farbe, Hoehe des Kamms (Anteil), kleinster und groesster Baum, Dichte.
      // Hinten steht der Wald auf einem Hang und ragt hoeher, vorne faellt er ab.
      [['#cfc8b2', .56, .15, .3, .5], ['#9a9b80', .42, .18, .36, .62], ['#545a45', .3, .2, .4, .72], ['#17120c', .17, .18, .44, .8]].forEach(function (reihe, nr) {
        st.fillStyle = reihe[0];
        var kamm = function (x) {
          var a = x / Math.max(B, 700);
          return H * (reihe[1] + .1 * Math.sin(a * 4.1 + nr * 1.9) + .05 * Math.sin(a * 9.7 + nr * 4.3));
        };
        var x = -30 - zufall() * 20;
        while (x < B + 40) {
          var h = H * (reihe[2] + (reihe[3] - reihe[2]) * Math.pow(zufall(), 1.7));
          tanne(x, H - kamm(x) + 6, h);
          x += h * .16 + zufall() * h * .34 / reihe[4];
        }
        st.beginPath();
        st.moveTo(0, H + 2);
        for (var g = 0; g <= B + 12; g += 12) st.lineTo(g, H - kamm(g));
        st.lineTo(B + 12, H + 2);
        st.closePath();
        st.fill();
      });
    };
    malen();
    var warten = null;
    addEventListener('resize', function () { clearTimeout(warten); warten = setTimeout(malen, 150); }, { passive: true });
  }

  /* Blaetterdach: unter haengenden Zweigen hindurch tritt man auf die Lichtung. */
  function dach() {
    var leinwand = document.getElementById('blaetterdach');
    if (!leinwand || !leinwand.getContext) return;
    var letzte = 0;
    var malen = function () {
      var k = leinwand.getBoundingClientRect(), dichte = Math.min(devicePixelRatio || 1, 2);
      if (Math.round(k.width) === letzte) return;
      letzte = Math.round(k.width);
      var B = k.width, H = k.height, saat = 23;
      leinwand.width = B * dichte;
      leinwand.height = H * dichte;
      var st = leinwand.getContext('2d');
      st.setTransform(dichte, 0, 0, dichte, 0, 0);
      var zufall = function () { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };
      var blatt = function (x, y, l, w) {
        st.save();
        st.translate(x, y);
        st.rotate(w);
        st.beginPath();
        st.moveTo(0, 0);
        st.quadraticCurveTo(l * .56, l * .4, 0, l);
        st.quadraticCurveTo(-l * .56, l * .4, 0, 0);
        st.fill();
        st.restore();
      };
      var grund = Math.max(17, Math.min(31, B / 42)), L = grund;
      // hinten heller und tiefer haengend, vorne in der Farbe des Weges
      [['#8d9075', 1, .5], ['#3c4433', .84, .72], ['#0d130e', .68, 1]].forEach(function (lage, nr) {
        st.fillStyle = st.strokeStyle = lage[0];
        st.lineWidth = 1.4;
        for (var x = -40; x < B + 50; x += grund * (.5 + zufall() * 1.7) / lage[2]) {
          L = grund * (.6 + Math.pow(zufall(), 1.6) * .95);
          // an den Seiten haengen die Zweige tief, in der Mitte oeffnet sich der Blick
          var a = Math.abs(x / B - .5) * 2;
          var tief = H * lage[1] * (.2 + .62 * Math.pow(a, 1.7) + .16 * Math.sin(x / B * 9 + nr * 2)) * (.3 + zufall() * .75);
          var neigung = (x < B / 2 ? 1 : -1) * (zufall() * 1.5 - .35), px = x, py = -4;
          st.beginPath();
          st.moveTo(px, py);
          var stufen = Math.max(2, Math.round(tief / (L * .52)));
          for (var i = 1; i <= stufen; i++) {
            var t = i / stufen;
            px = x + neigung * tief * t * (1 - t * .45);
            py = tief * t - 4;
            st.lineTo(px, py);
          }
          st.stroke();
          for (var j = 0; j <= stufen; j++) {
            var s = j / stufen, bx = x + neigung * tief * s * (1 - s * .45), by = tief * s - 4;
            var gr = L * (1.05 - .35 * s) * (.8 + zufall() * .4);
            // Blaetter stehen wechselstaendig und schauen in Wuchsrichtung
            blatt(bx, by, gr, (j % 2 ? 1 : -1) * (.45 + zufall() * .75) - neigung * .6);
            if (zufall() > .45) blatt(bx, by, gr * .8, (j % 2 ? -1 : 1) * (.7 + zufall() * .7) - neigung * .6);
            if (j === stufen) blatt(bx, by, gr * 1.1, (zufall() - .5) * .5 - neigung * .6);
          }
        }
        if (nr === 2) st.fillRect(0, 0, B, 5);
      });
    };
    malen();
    var warten = null;
    addEventListener('resize', function () { clearTimeout(warten); warten = setTimeout(malen, 150); }, { passive: true });
  }

  /* --- 5. Tiefe: grosse Fotos gehen beim Scrollen minimal mit ------------ */
  function tiefe() {
    var teile = [].slice.call(document.querySelectorAll('[data-tiefe]'));
    if (!teile.length || ruhig) return;
    var wartet = false;
    var setzen = function () {
      wartet = false;
      teile.forEach(function (el) {
        if (!breit.matches) { el.style.transform = ''; return; }
        var k = el.parentNode.getBoundingClientRect();
        if (k.bottom < -200 || k.top > innerHeight + 200) return;
        var lage = (k.top + k.height / 2 - innerHeight / 2) / innerHeight;
        el.style.transform = 'translate3d(0,' + (lage * parseFloat(el.dataset.tiefe)).toFixed(1) + 'px,0)';
      });
    };
    var melden = function () { if (!wartet) { wartet = true; requestAnimationFrame(setzen); } };
    setzen();
    addEventListener('scroll', melden, { passive: true });
    addEventListener('resize', melden, { passive: true });
  }

  /* --- 6. Naehe: Bilder wachsen leicht, wenn sie in die Bildmitte kommen --
     Setzt nur --nah (.93 bis 1). Die Groesse selbst und das Drueberfahren mit
     der Maus stehen im CSS der Seite - so vertragen sich beide. */
  function naehe() {
    var teile = [].slice.call(document.querySelectorAll('.pillar,.rahmen,.ch-media'));
    if (!teile.length || ruhig) return;
    var wartet = false;
    var setzen = function () {
      wartet = false;
      var h = innerHeight;
      // erst alles messen, dann alles setzen
      teile.map(function (el) {
        var k = (el.classList.contains('rahmen') ? el.parentNode : el).getBoundingClientRect();
        return k.bottom < -150 || k.top > h + 150 ? null : Math.abs(k.top + k.height / 2 - h / 2) / h;
      }).forEach(function (weite, i) {
        if (weite === null) return;
        // innerhalb der mittleren Haelfte volle Groesse, nach aussen weich kleiner
        var t = Math.min(1, Math.max(0, (weite - .16) / .5));
        teile[i].style.setProperty('--nah', (1 - .07 * t * t * (3 - 2 * t)).toFixed(4));
      });
    };
    var melden = function () { if (!wartet) { wartet = true; requestAnimationFrame(setzen); } };
    setzen();
    addEventListener('scroll', melden, { passive: true });
    addEventListener('resize', melden, { passive: true });
  }

  /* Trommelringe schlagen nur, solange sie zu sehen sind. */
  function trommel() {
    var bild = document.querySelector('.ringe');
    if (!bild || ruhig) return;
    new IntersectionObserver(function (e) {
      bild.classList.toggle('schlaegt', e[e.length - 1].isIntersecting);
    }, { threshold: .15 }).observe(bild.parentNode);
  }

  tannen();
  dach();
  if (!('IntersectionObserver' in window)) return;
  weg();
  blaetter();
  tiefe();
  naehe();
  trommel();
  if (!ruhig) laub();
})();
