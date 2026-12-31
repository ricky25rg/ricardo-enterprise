{
const C = window.CONFIG || {}, $ = id => document.getElementById(id);
const money = n => '$' + n.toLocaleString('en-US');
const store = { get(){ try { return localStorage.getItem('re-vsl') } catch { return null } }, set(){ try { localStorage.setItem('re-vsl', '1') } catch {} } };

/* Pasos: video, formulario, agenda */
const order = ['video', 'form', 'agenda'];
function show(step, move = true) {
  document.querySelectorAll('[data-step]').forEach(e => e.hidden = e.dataset.step !== step);
  const at = step === 'no' ? 1 : step === 'fin' ? 2 : order.indexOf(step);
  [...$('steps').children].forEach((li, i) => i === at ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current'));
  if (move) { $('stage').focus({ preventScroll: true }); $('stage').scrollIntoView({ block: 'start' }); }
}

/* Video */
let watched = 0, playing = false, duration = 0, open = false;
function unlock(text) {
  if (open) return;
  open = true; $('open').disabled = false; $('gate').textContent = text;
}
function done() { unlock('Listo. Ya puedes llenar el formulario.'); store.set(); }
let last = Date.now();
setInterval(() => {
  const now = Date.now(), dt = (now - last) / 1000; last = now;
  if (!playing) return;
  watched += dt;
  if (duration && watched >= duration * (C.porcentajeParaAbrir ?? .9)) done();
}, 500);

$('play').onclick = () => {
  const box = $('player');
  if (C.videoArchivo) {
    const v = document.createElement('video');
    Object.assign(v, { src: C.videoArchivo, controls: true, playsInline: true });
    v.ondurationchange = () => duration = v.duration;
    v.onplaying = () => playing = true;
    v.onpause = v.onwaiting = () => playing = false;
    v.onended = () => { playing = false; done(); };
    v.onerror = () => { playing = false; unlock('El video no cargó. Puedes llenar el formulario directamente.'); };
    box.replaceChildren(v); v.play().catch(() => {});
  } else if (C.videoYouTube) {
    const d = document.createElement('div'); box.replaceChildren(d);
    window.onYouTubeIframeAPIReady = () => new YT.Player(d, {
      width: '100%', height: '100%', videoId: C.videoYouTube, host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, rel: 0, playsinline: 1 },
      events: {
        onStateChange: e => { duration = e.target.getDuration(); playing = e.data === 1; if (e.data === 0) done(); },
        onError: () => unlock('El video no cargó. Puedes llenar el formulario directamente.')
      }
    });
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => unlock('El video no cargó. Puedes llenar el formulario directamente.');
    document.head.append(s);
  } else unlock('Vista previa: falta agregar el video. El formulario ya está abierto.');
};
if (store.get()) unlock('Ya viste el video. Puedes llenar el formulario.');
$('open').onclick = () => show('form');

/* Formulario */
$('back').onclick = () => show('form');
$('form').onsubmit = async e => {
  e.preventDefault();
  const f = $('form'), data = Object.fromEntries(new FormData(f)), err = $('err');
  err.hidden = true;
  const why = data.ingresos === '0' ? 'Trabajamos con negocios que ya tienen ventas. Cuando tu infoproducto consiga sus primeros clientes, vuelve a escribirnos.'
    : data.vende === 'fisico' || data.vende === 'otro' ? 'Trabajamos solo con infoproductos: cursos, mentorías, membresías y otros productos digitales.' : '';
  if (why) { $('why').textContent = why; return show('no'); }
  if (C.formulario) {
    const b = $('send'); b.disabled = true; b.textContent = 'Enviando';
    try {
      const r = await fetch(C.formulario, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
      if (!r.ok) throw r.status;
    } catch {
      err.textContent = 'No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.'; err.hidden = false; return;
    } finally { b.disabled = false; b.textContent = 'Continuar al calendario'; }
  }
  f.reset(); agenda(); show('agenda');
};

/* Calendario */
function finish(t, p) { $('finT').textContent = t; $('finP').textContent = p; show('fin'); }
function agenda() {
  const cal = $('cal');
  if (C.calendario) {
    const i = document.createElement('iframe'); i.src = C.calendario; i.title = 'Calendario para agendar tu llamada';
    return cal.replaceChildren(i);
  }
  const days = [], d = new Date();
  while (days.length < 5) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) days.push(new Date(d)); }
  const short = x => x.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric' });
  const long = x => x.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  cal.innerHTML = `<p class="note">Vista previa con horarios de ejemplo. Falta conectar el calendario.</p>
    <div class="days">${days.map((x, i) => `<button type="button" data-d="${i}" aria-label="${long(x)}" aria-pressed="${!i}">${short(x)}</button>`).join('')}</div>
    <div class="hours">${['10:00', '11:00', '12:00', '16:00', '17:00', '18:00'].map(h => `<button type="button" data-h="${h}" aria-pressed="false">${h}</button>`).join('')}</div>
    <button class="btn" type="button" id="book" disabled>Confirmar horario</button>`;
  let day = 0, hour = '';
  cal.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'book') return finish('Así se verá la confirmación', `Elegiste el ${long(days[day])} a las ${hour}. Es una vista previa: no se envió ningún dato ni se agendó una llamada.`);
    if (b.dataset.d) day = +b.dataset.d; else hour = b.dataset.h;
    b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('book').disabled = !hour;
  };
}
addEventListener('message', e => {
  if (e.origin === 'https://calendly.com' && e.data?.event === 'calendly.event_scheduled')
    finish('Tu llamada quedó agendada', 'Revisa tu correo: ahí tienes los detalles. Nos vemos pronto.');
});

/* Calculadora */
function calc() {
  const p = +$('precio').value, h = +$('hoy').value, total = Math.ceil(10000 / p), now = Math.min(total, Math.floor(h / p)), more = total - now;
  $('precioO').textContent = money(p); $('hoyO').textContent = money(h);
  $('faltan').textContent = more; $('faltanT').textContent = `venta${more === 1 ? '' : 's'} más al mes para llegar a $10,000`;
  $('ya').textContent = `${now} que ya haces`; $('mas').textContent = `${more} por conseguir`;
  const s = total > 250 ? 9 : total > 110 ? 14 : total > 40 ? 22 : 34;
  $('dots').style.cssText = `--d:${s}px;--g:${Math.max(4, s / 4)}px`;
  $('dots').innerHTML = '<i class="on"></i>'.repeat(now) + '<i></i>'.repeat(more);
}
$('precio').oninput = $('hoy').oninput = calc; calc();

/* Textos legales y navegación */
const label = { correo: 'correo de contacto', responsable: 'nombre legal', pais: 'país' };
document.querySelectorAll('[data-c]').forEach(e => {
  const v = C[e.dataset.c]; e.textContent = v || 'por completar: ' + label[e.dataset.c]; if (!v) e.className = 'falta';
});
function route() {
  const h = location.hash.slice(1), legal = h === 'privacidad' || h === 'terminos';
  $('main').hidden = legal;
  for (const id of ['privacidad', 'terminos']) $(id).hidden = id !== h;
  if (legal) scrollTo(0, 0);
}
addEventListener('hashchange', route); route();
document.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  if (!$('main').hidden) return $('stage').scrollIntoView({ block: 'center' });
  location.hash = 'inicio';
}));
}
