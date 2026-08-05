/* ======================================================
   LLENA MI CORAZÓN — lógica principal
   ====================================================== */

(function(){

  /* ---------- utilidades generales ---------- */
  const $ = (sel, ctx=document) => ctx.querySelector(sel);
  const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

  function goToScreen(id){
    $$('.screen').forEach(s => s.classList.remove('active'));
    $('#' + id).classList.add('active');
  }

  /* ---------- audio: latido + acordes (Web Audio, sin archivos) ---------- */
  let actx = null;
  function ctx(){
    if(!actx){
      try{ actx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch(e){ actx = null; }
    }
    /* en varios navegadores móviles (Chrome/Android, Motorola incluido) el
       AudioContext se crea "suspendido" aunque venga de un toque real del
       usuario; hay que reanudarlo explícitamente o nunca suena nada. */
    if(actx && actx.state === 'suspended'){
      actx.resume().catch(() => {});
    }
    return actx;
  }

  function playThump(strength = 1){
    const ac = ctx(); if(!ac) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t0);
    osc.frequency.exponentialRampToValueAtTime(55, t0 + 0.14);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.22 * strength, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + 0.2);
  }

  function playSparkleChime(){
    const ac = ctx(); if(!ac) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const t0 = ac.currentTime + i * 0.11;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.16, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      osc.connect(gain).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + 0.55);
    });
  }

  /* intenta reproducir música de fondo si el archivo song.mp3 existe.
     Si no existe o el navegador bloquea el autoplay, falla en silencio. */
  const bgMusic = new Audio('song.mp3');
  bgMusic.loop = true;
  bgMusic.volume = 0.55;
  bgMusic.preload = 'auto';
  bgMusic.setAttribute('playsinline', ''); /* evita pantalla de reproductor a pantalla completa en algunos Android */

  function startBgMusic(){
    const p = bgMusic.play();
    if(p && p.catch){
      p.catch(() => {
        /* algunos navegadores móviles bloquean este primer intento aunque
           venga de un toque real; reintentamos en el siguiente toque/click
           como red de seguridad, sin reiniciar la canción desde 0 */
        const retry = () => { bgMusic.play().catch(() => {}); };
        document.addEventListener('touchend', retry, {once:true, passive:true});
        document.addEventListener('pointerup', retry, {once:true});
        document.addEventListener('click', retry, {once:true});
      });
    }
  }

  /* ======================================================
     PANTALLA 1 — CORAZÓN
     ====================================================== */
  const heartWrap   = $('#heart-wrap');
  const fillRect     = $('#fillRect');
  const fillCrest    = $('#fillCrest');
  const pctLabel     = $('#pctLabel');

  let percent = 0;
  let power = 1;
  let lastClickTime = 0;
  let finished = false;

  function updateHeartVisual(){
    const h = 200 * (percent/100);
    const y = 200 - h;
    if(window.gsap){
      gsap.to(fillRect, {attr:{y:y, height:h}, duration:.35, ease:'power2.out'});
      gsap.to(fillCrest, {attr:{cy:y}, duration:.35, ease:'power2.out'});
    } else {
      fillRect.setAttribute('y', y);
      fillRect.setAttribute('height', h);
      fillCrest.setAttribute('cy', y);
    }
    pctLabel.textContent = Math.floor(percent) + '%';
  }

  function spawnHeartParticles(x, y, count){
    for(let i=0; i<count; i++){
      const p = document.createElement('span');
      p.className = 'heart-particle';
      p.textContent = Math.random() > .5 ? '❤️' : '💗';
      p.style.left = x + 'px';
      p.style.top = y + 'px';
      document.body.appendChild(p);
      const dx = (Math.random()-0.5) * 120;
      const dy = -(80 + Math.random()*140);
      const rot = (Math.random()-0.5) * 60;
      if(window.gsap){
        gsap.to(p, {
          x: dx, y: dy, rotate: rot, opacity: 0, scale: 0.4 + Math.random()*.6,
          duration: .9 + Math.random()*.5, ease:'power1.out',
          onComplete: () => p.remove()
        });
      } else {
        p.remove();
      }
    }
  }

  function spawnSparks(){
    const rect = heartWrap.getBoundingClientRect();
    for(let i=0;i<24;i++){
      const s = document.createElement('span');
      s.className = 'spark';
      const cx = rect.left + rect.width/2;
      const cy = rect.top + rect.height/2;
      s.style.left = cx + 'px';
      s.style.top = cy + 'px';
      document.body.appendChild(s);
      const angle = (Math.PI*2) * (i/24);
      const dist = 90 + Math.random()*120;
      if(window.gsap){
        gsap.to(s, {
          x: Math.cos(angle)*dist, y: Math.sin(angle)*dist, opacity:0, scale:0,
          duration: .8 + Math.random()*.4, ease:'power2.out',
          onComplete: () => s.remove()
        });
      } else { s.remove(); }
    }
  }

  let musicStarted = false;

  function handleHeartClick(e){
    if(finished) return;

    if(!musicStarted){
      musicStarted = true;
      startBgMusic();
    }

    const now = performance.now();
    const dt = now - lastClickTime;
    lastClickTime = now;

    if(dt < 550){ power = Math.min(power + 1, 12); }
    else { power = Math.max(power - 2, 1); }

    const increment = 2.2 + power * 0.9;
    percent = Math.min(100, percent + increment);
    updateHeartVisual();
    playThump(0.6 + power/12);

    const touch = e.touches ? e.touches[0] : e;
    spawnHeartParticles(touch.clientX, touch.clientY, 2 + Math.floor(power/3));

    if(window.gsap){
      gsap.fromTo(heartWrap, {scale:1}, {scale:1.06, duration:.12, yoyo:true, repeat:1, ease:'power1.inOut'});
    }

    if(percent >= 100 && !finished){
      finished = true;
      onHeartComplete();
    }
  }

  function onHeartComplete(){
    spawnSparks();
    playSparkleChime();
    if(window.gsap){
      gsap.to('#screen-heart', {
        delay: .9, filter: 'blur(14px)', opacity: 0, duration: .9, ease:'power2.inOut',
        onComplete: () => {
          goToScreen('screen-hug');
          gsap.set('#screen-heart', {filter:'none'});
        }
      });
    } else {
      setTimeout(() => goToScreen('screen-hug'), 1200);
    }
  }

  heartWrap.addEventListener('click', handleHeartClick);
  heartWrap.addEventListener('touchstart', (e) => { e.preventDefault(); handleHeartClick(e); }, {passive:false});

  /* leve decaimiento continuo del "power" para que haga falta ritmo sostenido */
  setInterval(() => {
    if(!finished && performance.now() - lastClickTime > 700){
      power = Math.max(1, power - 1);
    }
  }, 400);

  /* ======================================================
     PANTALLA 2 — ABRAZO
     ====================================================== */
  const hugBtn = $('#hugBtn');
  const hugIconWrap = $('#hugIconWrap');
  const floatHeart = $('#floatHeart');
  let hugDone = false;

  hugBtn.addEventListener('click', () => {
    if(hugDone) return;
    hugDone = true;

    hugIconWrap.classList.add('squeezed');
    hugBtn.classList.add('shake');
    playThump(0.5);

    if(window.gsap){
      gsap.fromTo(floatHeart, {opacity:0, y:0, scale:.6}, {opacity:1, y:-90, scale:1.1, duration:1.1, ease:'power1.out'});
      gsap.to(floatHeart, {opacity:0, delay:.9, duration:.6});
    }

    setTimeout(() => {
      goToScreen('screen-gallery');
      initGallery();
    }, 1700);
  });

  /* ======================================================
     PANTALLA 3 — GALERÍA
     ====================================================== */
  let swiperInstance = null;
  let typeTimer = null;
  let galleryInited = false;

  function typeText(el, text, onDone){
    const txtSpan = el.querySelector('.txt');
    txtSpan.textContent = '';
    let i = 0;
    clearInterval(typeTimer);
    typeTimer = setInterval(() => {
      txtSpan.textContent += text[i];
      i++;
      if(i >= text.length){
        clearInterval(typeTimer);
        if(onDone) onDone();
      }
    }, 38);
  }

  function eraseText(el, onDone){
    const txtSpan = el.querySelector('.txt');
    clearInterval(typeTimer);
    typeTimer = setInterval(() => {
      const t = txtSpan.textContent;
      txtSpan.textContent = t.slice(0, -1);
      if(txtSpan.textContent.length === 0){
        clearInterval(typeTimer);
        if(onDone) onDone();
      }
    }, 18);
  }

  let captionCycleTimeout = null;

  function playSlideCaption(slideEl){
    const captionEl = $('#galleryCaption');
    clearTimeout(captionCycleTimeout);
    const c1 = slideEl.dataset.caption;
    const c2 = slideEl.dataset.caption2;

    typeText(captionEl, c1, () => {
      if(c2){
        captionCycleTimeout = setTimeout(() => {
          eraseText(captionEl, () => {
            typeText(captionEl, c2);
          });
        }, 2600);
      }
    });
  }

  function buildDots(count){
    const dotsWrap = $('#pulseDots');
    dotsWrap.innerHTML = '';
    for(let i=0;i<count;i++){
      const d = document.createElement('span');
      d.className = 'pulse-dot';
      dotsWrap.appendChild(d);
    }
  }

  function setActiveDot(idx){
    $$('.pulse-dot').forEach((d, i) => d.classList.toggle('is-active', i === idx));
  }

  function initGallery(){
    if(galleryInited) return;
    galleryInited = true;

    const slides = $$('#gallerySwiper .swiper-slide');
    buildDots(slides.length);

    swiperInstance = new Swiper('#gallerySwiper', {
      loop: false,
      speed: 500,
      grabCursor: true,
      effect: 'slide',
      on: {
        init(sw){
          setActiveDot(0);
          playSlideCaption(slides[0]);
          updateArrows(sw);
        },
        slideChange(sw){
          setActiveDot(sw.activeIndex);
          playSlideCaption(slides[sw.activeIndex]);
          updateArrows(sw);
          if(sw.activeIndex === slides.length - 1){
            scheduleFinalPrompt();
          }
        }
      }
    });

    $('#navPrev').addEventListener('click', () => swiperInstance.slidePrev());
    $('#navNext').addEventListener('click', () => {
      if(swiperInstance.isEnd){
        if(!finalPromptShown){
          finalPromptShown = true;
          goToScreen('screen-final');
          initFinalScreen();
        }
      } else {
        swiperInstance.slideNext();
      }
    });
  }

  function updateArrows(sw){
    $('#navPrev').disabled = sw.isBeginning;
    $('#navNext').textContent = sw.isEnd ? '❤️' : '\u203A';
  }

  /* tras ver la última foto unos segundos, invita a pasar a la carta final */
  let finalPromptShown = false;
  function scheduleFinalPrompt(){
    if(finalPromptShown) return;
    setTimeout(() => {
      if(!finalPromptShown){
        finalPromptShown = true;
        goToScreen('screen-final');
        initFinalScreen();
      }
    }, 5200);
  }

  /* también permite avanzar deslizando/clicando más allá de la última foto */
  $('#gallerySwiper').addEventListener('click', () => {
    if(swiperInstance && swiperInstance.isEnd && !finalPromptShown){
      finalPromptShown = true;
      goToScreen('screen-final');
      initFinalScreen();
    }
  });

  /* ======================================================
     PANTALLA 4 — FINAL
     ====================================================== */
   const MESSAGES = [
    'Cada clic, cada foto, cada abrazo de esta página... todo esto somos nosotros.',
    'No existe una versión de mí que no te elija a ti.',
    'Y esta página va a estar aquí siempre que la necesites.'
  ];
  const FINAL_TEXT = 'Si alguna vez vuelves a pensar que eres una mala novia, vuelve a esta página y recuerda que, para mí, eres el amor de mi vida. ❤️';
  const MESSAGE_SEQUENCE = [...MESSAGES, FINAL_TEXT];


  let finalInited = false;
  let heartsInterval = null;
  const RING_CIRCUMFERENCE = 578;

  function updateRing(pct){
    const ring = $('#ringFill');
    const offset = RING_CIRCUMFERENCE * (1 - pct/100);
    if(window.gsap){
      gsap.to(ring, {strokeDashoffset: offset, duration: .9, ease:'power2.out'});
    } else {
      ring.style.strokeDashoffset = offset;
    }
  }

  function spawnDriftHeart(){
    const wrap = $('#finalHearts');
    const h = document.createElement('span');
    h.className = 'drift-heart';
    h.textContent = Math.random() > .5 ? '❤️' : '💗';
    h.style.left = Math.random()*100 + '%';
    h.style.fontSize = (12 + Math.random()*14) + 'px';
    const dur = 7 + Math.random()*6;
    h.style.animationDuration = dur + 's';
    wrap.appendChild(h);
    setTimeout(() => h.remove(), dur*1000 + 200);
  }

  function spawnSparksAt(el, count){
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width/2;
    const cy = rect.top + rect.height/2;
    for(let i=0;i<count;i++){
      const s = document.createElement('span');
      s.className = 'spark';
      s.style.left = cx + 'px';
      s.style.top = cy + 'px';
      s.style.background = Math.random() > .5 ? 'var(--gold)' : 'var(--rose)';
      document.body.appendChild(s);
      const angle = (Math.PI*2) * (i/count) + Math.random()*.3;
      const dist = 60 + Math.random()*160;
      if(window.gsap){
        gsap.to(s, {
          x: Math.cos(angle)*dist, y: Math.sin(angle)*dist, opacity:0, scale:0,
          duration: 1 + Math.random()*.6, ease:'power2.out',
          onComplete: () => s.remove()
        });
      } else { s.remove(); }
    }
  }

  function playMessageSequence(idx){
    const letterEl = $('#letterText');
    const total = MESSAGE_SEQUENCE.length;
    const isLast = idx === total - 1;

    typeText(letterEl, MESSAGE_SEQUENCE[idx], () => {
      updateRing(((idx+1)/total) * 100);

      if(!isLast){
        setTimeout(() => {
          eraseText(letterEl, () => {
            setTimeout(() => playMessageSequence(idx+1), 300);
          });
        }, 2500);
      } else {
        setTimeout(() => {
          $('#finalSign').classList.add('show');
          setTimeout(() => triggerGrandFinale(), 700);
        }, 350);
      }
    });
  }

  const COLLAGE_LAYOUT = [
    {src:'collage-cafe.jpg',      top:'4%',  left:'4%',  rot:-8,
      msg:'Ese día en la cafetería, dibujando tan concentrada que se te olvidó comer. Me quedé viéndote más tiempo del que debía, pensando en lo afortunado que soy de ver esa mirada tan tuya cuando haces algo que amas.'},
    
      {src:'collage-galeria.jpg',   top:'5%',  left:'75%', rot:7,
      msg:'Parada frente al arte en esa galería, en silencio, viendo cada detalle. Ese fue uno de esos momentos en los que no cabía en mí de orgullo, no solo por tu talento, sino por la persona increíble que eres.'},
    
      {src:'collage-dino.jpg',      top:'30%', left:'84%', rot:-6,
      msg:'Con pijama de dinosaurio, haciendo esa cara chistosa ... y aun así me pareciste hermosa. Contigo hasta lo más tonto se convierte en uno de mis momentos favoritos del día. 🦖'},
    
      {src:'foto-ramo.jpg',         top:'60%', left:'5%',  rot:9,
      msg:'Ese ramo de flores no era ni la mitad de bonito que tu sonrisa al recibirlo. Quería que lo supieras, aunque fuera con algo tan sencillo: cuánto significas para mí y cuánto me gusta verte feliz.'},
    
      {src:'collage-rosa.jpg',      top:'68%', left:'78%', rot:8,
      msg:'Una rosa roja, como esta, nunca podrá compararse contigo, nadie es tan importate como tu, si pudiera dártela mil veces, lo haría. 🌹'},
    
      {src:'collage-nina-moño.jpg', top:'38%', left:'-3%', rot:6,
      msg:'Mírate, tan pequeña y ya con esa sonrisa que, años después, sigue siendo mi lugar favorito. Me encanta imaginar a la niña que fuiste y compararla con la mujer increíble en la que te convertiste.'},
    
      {src:'collage-cerca.jpg',     top:'2%',  left:'40%', rot:-5,
      msg:'De cerquita, de lejos, como sea... siempre vas a ser mi persona favorita para mirar. Esta foto tan simple me recuerda lo mucho que disfruto cada segundo que paso a tu lado.'},
    
      {src:'collage-historia.jpg',  top:'74%', left:'42%', rot:5,
      msg:'Cada historia que subes, cada selfie, cada detalle tuyo... yo los guardo todos como si fueran un tesoro. Eres, sin duda, la persona que más me gusta ver, tanto en fotos como en la vida real.'}
  ];


  function runCollageSequence(){
    const wrap = $('#finalCollage');
    wrap.innerHTML = '';
    $('#collageHint').classList.remove('show');
    closeLightbox(true);

    COLLAGE_LAYOUT.forEach((item, i) => {
      const div = document.createElement('div');
      div.className = 'collage-photo';
      div.style.top = item.top;
      div.style.left = item.left;

      const img = document.createElement('img');
      img.src = item.src;
      img.alt = 'Recuerdo';
      div.appendChild(img);
      wrap.appendChild(div);

      div.addEventListener('click', () => openLightbox(item));

      if(!window.gsap) { div.style.opacity = 1; return; }

      /* posición final ya está fijada por top/left; calculamos cuánto
         hay que desplazarla para que "nazca" en el centro de la pantalla,
         encima de la foto de las niñas */
      const rect = div.getBoundingClientRect();
      const elCx = rect.left + rect.width/2;
      const elCy = rect.top + rect.height/2;
      const viewCx = window.innerWidth/2;
      const viewCy = window.innerHeight/2;
      const dx = viewCx - elCx;
      const dy = viewCy - elCy;
      const bigScale = Math.min(2.1, (window.innerWidth*0.42) / rect.width);

      gsap.set(div, {x:dx, y:dy, scale:bigScale, rotation:0, opacity:0, zIndex:30});

      const startAt = i * 0.55;
      const tl = gsap.timeline({delay: startAt});
      tl.to(div, {opacity:1, duration:.35, ease:'power1.out'})
        .to(div, {duration:.55}) // sostiene la foto grande al centro
        .to(div, {x:0, y:0, scale:1, rotation:item.rot, zIndex:1, duration:.95, ease:'power3.inOut'});

      if(i === COLLAGE_LAYOUT.length - 1){
        tl.eventCallback('onComplete', showCollageHint);
      }
    });

    if(!window.gsap){
      showCollageHint();
    }
  }

  function showCollageHint(){
    if(!$('#collageLightbox').classList.contains('active')){
      $('#collageHint').classList.add('show');
    }
  }

  /* ventana emergente centrada: se abre mostrando la foto y, tras un
     momento, se voltea sola para revelar el mensaje */
  let lbFlipTimer = null;

  function openLightbox(item){
    $('#collageHint').classList.remove('show');
    $('#collageLbImg').src = item.src;
    $('#collageLbMsg').textContent = item.msg;

    const lb = $('#collageLightbox');
    lb.classList.remove('flipped');
    lb.classList.add('active');

    clearTimeout(lbFlipTimer);
    lbFlipTimer = setTimeout(() => lb.classList.add('flipped'), 600);
  }

  function closeLightbox(silent){
    const lb = $('#collageLightbox');
    clearTimeout(lbFlipTimer);
    const wasActive = lb.classList.contains('active');
    lb.classList.remove('active');
    lb.classList.remove('flipped');
    if(!silent && wasActive){
      setTimeout(showCollageHint, 350);
    }
  }

  $('#collageLbClose').addEventListener('click', closeLightbox);
  $('#collageLightbox').addEventListener('click', (e) => {
    if(e.target.id === 'collageLightbox') closeLightbox();
  });

  function triggerGrandFinale(){
    const photoWrap = $('#finalPhotoWrap');
    const flash = $('#finalFlash');

    if(window.gsap){
      gsap.timeline()
        .to(flash, {opacity: .8, duration: .5, ease:'power2.out'})
        .to(flash, {opacity: 0, duration: 1.1, ease:'power2.in'});
    }

    spawnSparksAt(photoWrap, 26);
    playSparkleChime();
    photoWrap.classList.add('glowing');
    runCollageSequence();

    for(let i=0;i<10;i++) setTimeout(spawnDriftHeart, i*90);

    setTimeout(() => $('#restartBtn').classList.add('show'), 1300);
  }

  function initFinalScreen(){
    if(finalInited) return;
    finalInited = true;

    heartsInterval = setInterval(spawnDriftHeart, 650);
    for(let i=0;i<5;i++) setTimeout(spawnDriftHeart, i*150);

    updateRing(0);
    playMessageSequence(0);
  }

  $('#restartBtn').addEventListener('click', () => {
    /* reset pantalla 1 */
    percent = 0; power = 1; finished = false; lastClickTime = 0; musicStarted = true;
    updateHeartVisual();

    /* reset pantalla 2 */
    hugDone = false;
    hugIconWrap.classList.remove('squeezed');
    hugBtn.classList.remove('shake');

    /* reset pantalla 3 */
    finalPromptShown = false;
    if(swiperInstance){ swiperInstance.slideTo(0, 0); }
    $('#navNext').textContent = '\u203A';

    /* reset pantalla 4 */
    finalInited = false;
    clearInterval(heartsInterval);
    $('#finalHearts').innerHTML = '';
    $('#finalSign').classList.remove('show');
    $('#restartBtn').classList.remove('show');
    $('#letterText .txt').textContent = '';
    $('#finalPhotoWrap').classList.remove('glowing');
    $('#finalFlash').style.opacity = 0;
    updateRing(0);
    if(window.gsap){ gsap.set('#ringFill', {strokeDashoffset: RING_CIRCUMFERENCE}); }
    $('#finalCollage').innerHTML = '';
    $('#collageHint').classList.remove('show');
    closeLightbox(true);
    clearInterval(typeTimer); clearTimeout(captionCycleTimeout);

    goToScreen('screen-heart');
  });

})();
