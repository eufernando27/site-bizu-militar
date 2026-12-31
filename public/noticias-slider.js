/* Slider de notícias do início — o "canto reservado" estilo webrádio antiga:
   destaque visual logo que a pessoa entra, sem re-aglomerar a home limpa.
   Visitante: seção logo após o hero. Logado: no painel, no lugar do card
   "Notícia do dia". Sem lib externa; CSS próprio injetado uma vez.
   Uso: BizuNoticias.html(noticias, { esc, quando, limite }) devolve o HTML;
   a montagem (auto-avanço, setas, bolinhas, swipe, pausa) é automática via
   MutationObserver, porque o app troca o innerHTML da tela a cada rota. */
(function () {
  'use strict';

  var INTERVALO = 5000, LIMITE_PADRAO = 5;

  var escPadrao = function (v) {
    return String(v == null ? '' : v).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var quandoPadrao = function (t) {
    var d = new Date(t);
    return isNaN(d) ? '' : d.toLocaleDateString('pt-BR');
  };

  /* ---------- lógica pura (testável) ---------- */
  function proximo(i, total, dir) {
    if (total < 1) return 0;
    return ((i + dir) % total + total) % total;
  }
  // imagem do slide: foto enviada pelo admin > foto de carreira > logo no fundo escuro
  function imagensDe(n) {
    var r = [];
    for (var k of ['capa','mini','imagem']) if (n && typeof n[k] === 'string' && /^(data:image\/|https:\/\/)/.test(n[k])) r.push(n[k]);
    if (!r.length && n && /^[a-z0-9-]+$/.test(n.foto || '')) r.push('img/' + n.foto + '.jpg');
    return r;
  }
  function imagemDe(n) { return imagensDe(n)[0] || ''; }

  function html(noticias, opts) {
    opts = opts || {};
    var esc = opts.esc || escPadrao, quando = opts.quando || quandoPadrao;
    var lista = (noticias || []).slice(0, opts.limite || LIMITE_PADRAO);
    if (!lista.length) return '';
    var varios = lista.length > 1;
    var slides = lista.map(function (n, i) {
      var imgs = imagensDe(n), img = imgs[0] || '';
      return '<a class="ns-slide' + (img ? '' : ' ns-sem-foto') + '" href="#noticia-' + esc(n.id) + '"'
        + ' role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' de ' + lista.length + ': ' + esc(n.titulo) + '"'
        + (i ? ' aria-hidden="true" tabindex="-1"' : '') + '>'
        + (img
          ? '<img src="' + esc(img) + '"' + (imgs[1] ? ' data-reserva="' + esc(imgs[1]) + '"' : '') + ' alt="" loading="' + (i ? 'lazy' : 'eager') + '">'
          : '<img class="ns-logo" src="img/logo-128.png" alt="" width="96" height="96">')
        + '<span class="ns-veu" aria-hidden="true"></span>'
        + '<span class="ns-texto">'
        + '<span class="ns-data">' + esc(quando(n.t)) + '</span>'
        + '<b>' + esc(n.titulo) + '</b>'
        + (n.resumo ? '<span class="ns-resumo">' + esc(n.resumo) + '</span>' : '')
        + '</span></a>';
    }).join('');
    return '<div class="ns" data-ns-slider role="region" aria-roledescription="carrossel" aria-label="Notícias em destaque">'
      + '<div class="ns-janela"><div class="ns-trilho">' + slides + '</div>'
      + (varios
        ? '<button type="button" class="ns-seta ns-antes" aria-label="Notícia anterior">‹</button>'
          + '<button type="button" class="ns-seta ns-depois" aria-label="Próxima notícia">›</button>'
        : '')
      + '</div>'
      + (varios
        ? '<div class="ns-bolinhas" role="tablist" aria-label="Escolher notícia">'
          + lista.map(function (n, i) {
            return '<button type="button" role="tab" class="ns-bolinha' + (i ? '' : ' ativa') + '" data-ns-ir="' + i + '"'
              + ' aria-label="Notícia ' + (i + 1) + ': ' + esc(n.titulo) + '" aria-selected="' + (i ? 'false' : 'true') + '"></button>';
          }).join('')
          + '</div>'
        : '')
      + '</div>';
  }

  /* ---------- CSS próprio (injetado uma vez) ---------- */
  var CSS = ''
    + '.ns{position:relative;border-radius:16px}'
    + '.ns-janela{position:relative;overflow:hidden;border-radius:16px;border:1.5px solid var(--tinta,#1c1a14);box-shadow:8px 8px 0 var(--tinta,#1c1a14);background:var(--tinta,#1c1a14)}'
    + '.ns-trilho{display:flex;transition:transform .55s ease}'
    + '.ns-slide{position:relative;flex:0 0 100%;display:block;aspect-ratio:16/7;min-height:230px;text-decoration:none;color:#fff;overflow:hidden}'
    + '.ns-slide>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}'
    + '.ns-sem-foto{background:radial-gradient(120% 140% at 80% 0,#3a372d 0,var(--tinta,#1c1a14) 60%)}'
    + '.ns-sem-foto .ns-logo{inset:auto;right:22px;top:18px;width:96px;height:96px;object-fit:contain;border-radius:50%;opacity:.9}'
    + '.ns-veu{position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,18,12,.08) 30%,rgba(20,18,12,.88) 88%)}'
    + '.ns-texto{position:absolute;left:0;right:0;bottom:0;display:grid;gap:5px;padding:18px 64px 20px 22px}'
    + '.ns-data{justify-self:start;background:var(--amarelo,#ffd60a);color:var(--tinta,#1c1a14);font-size:13px;font-weight:800;border-radius:6px;padding:2px 9px}'
    + '.ns-texto b{font-size:clamp(21px,3.2vw,32px);line-height:1.12;letter-spacing:-.02em;text-wrap:balance;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'
    + '.ns-resumo{color:#e8e3d3;font-size:15px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:72ch}'
    + '.ns-seta{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;min-height:44px;padding:0;border-radius:50%;border:1.5px solid rgba(255,255,255,.65);background:rgba(20,18,12,.55);color:#fff;font-size:28px;line-height:1;display:grid;place-items:center;cursor:pointer;z-index:2}'
    + '.ns-seta:hover{background:var(--amarelo,#ffd60a);color:var(--tinta,#1c1a14)}'
    + '.ns-antes{left:12px}.ns-depois{right:12px}'
    + '.ns-bolinhas{display:flex;gap:8px;justify-content:center;padding:12px 0 2px}'
    + '.ns-bolinha{width:26px;height:26px;min-height:26px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center}'
    + '.ns-bolinha::after{content:"";width:10px;height:10px;border-radius:50%;background:#c9c2ab;transition:all .25s}'
    + '.ns-bolinha.ativa::after{width:26px;border-radius:6px;background:var(--tinta,#1c1a14)}'
    + '.ns-slide:focus-visible,.ns-seta:focus-visible,.ns-bolinha:focus-visible{outline:3px solid var(--amarelo,#ffd60a);outline-offset:-3px}'
    + '@media(max-width:700px){.ns-slide{aspect-ratio:4/3.4;min-height:250px}.ns-texto{padding:16px 18px 18px}.ns-resumo{display:none}.ns-seta{width:40px;height:40px}}'
    + '@media(prefers-reduced-motion:reduce){.ns-trilho{transition:none}.ns-bolinha::after{transition:none}}';

  function injetarCSS(doc) {
    if (doc.getElementById('ns-css')) return;
    var s = doc.createElement('style');
    s.id = 'ns-css';
    s.textContent = CSS;
    doc.head.appendChild(s);
  }

  /* ---------- montagem e comportamento ---------- */
  function montar(raiz, ambiente) {
    ambiente = ambiente || {};
    var doc = ambiente.document || document;
    var win = ambiente.window || window;
    var trilho = raiz.querySelector('.ns-trilho');
    var slides = Array.prototype.slice.call(raiz.querySelectorAll('.ns-slide'));
    var bolinhas = Array.prototype.slice.call(raiz.querySelectorAll('.ns-bolinha'));
    var total = slides.length;
    raiz.dataset.nsMontado = '1';
    if (total < 2) return { ir: function () {}, parar: function () {}, indice: function () { return 0; } };

    var reduzido = !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var i = 0, timer = null, pausado = false, segurou = false;

    function pintar() {
      trilho.style.transform = 'translateX(-' + (i * 100) + '%)';
      slides.forEach(function (s, k) {
        if (k === i) { s.removeAttribute('aria-hidden'); s.removeAttribute('tabindex'); }
        else { s.setAttribute('aria-hidden', 'true'); s.setAttribute('tabindex', '-1'); }
      });
      bolinhas.forEach(function (b, k) {
        b.classList.toggle('ativa', k === i);
        b.setAttribute('aria-selected', k === i ? 'true' : 'false');
      });
    }
    function ir(n) { i = proximo(n, total, 0); pintar(); }
    function passo(dir) { i = proximo(i, total, dir); pintar(); }
    function parar() { if (timer) { clearInterval(timer); timer = null; } }
    function tocar() {
      parar();
      if (reduzido || pausado || segurou) return;
      timer = setInterval(function () {
        if (!raiz.isConnected) { parar(); return; } // tela trocou: morre sozinho
        if (!doc.hidden) passo(1);
      }, ambiente.intervalo || INTERVALO);
    }
    function pausa(v) { pausado = v; tocar(); }

    var antes = raiz.querySelector('.ns-antes'), depois = raiz.querySelector('.ns-depois');
    if (antes) antes.addEventListener('click', function () { passo(-1); tocar(); });
    if (depois) depois.addEventListener('click', function () { passo(1); tocar(); });
    bolinhas.forEach(function (b) {
      b.addEventListener('click', function () { ir(+b.dataset.nsIr); tocar(); });
    });
    raiz.addEventListener('mouseenter', function () { pausa(true); });
    raiz.addEventListener('mouseleave', function () { pausa(false); });
    raiz.addEventListener('focusin', function () { pausa(true); });
    raiz.addEventListener('focusout', function (e) {
      if (!raiz.contains(e.relatedTarget)) pausa(false);
    });
    raiz.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); passo(-1); tocar(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); passo(1); tocar(); }
    });

    // swipe + segurar pra pausar (celular); clique após arrastar não abre a notícia
    var x0 = null, arrastou = false;
    raiz.addEventListener('pointerdown', function (e) {
      x0 = e.clientX; arrastou = false; segurou = true; tocar();
    });
    raiz.addEventListener('pointermove', function (e) {
      if (x0 != null && Math.abs(e.clientX - x0) > 12) arrastou = true;
    });
    function soltar(e) {
      if (x0 != null && e && typeof e.clientX === 'number') {
        var dx = e.clientX - x0;
        if (Math.abs(dx) >= 40) passo(dx < 0 ? 1 : -1);
      }
      x0 = null; segurou = false; tocar();
    }
    raiz.addEventListener('pointerup', soltar);
    raiz.addEventListener('pointercancel', function () { soltar(null); });
    raiz.addEventListener('click', function (e) {
      if (arrastou) { e.preventDefault(); e.stopPropagation(); arrastou = false; }
    }, true);

    pintar();
    tocar();
    return { ir: ir, passo: passo, parar: parar, indice: function () { return i; } };
  }

  function varrer(doc) {
    injetarCSS(doc);
    Array.prototype.forEach.call(doc.querySelectorAll('[data-ns-slider]:not([data-ns-montado])'), function (el) {
      montar(el, { document: doc });
    });
  }

  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
    var observador = new MutationObserver(function () { varrer(document); });
    observador.observe(document.documentElement, { childList: true, subtree: true });
    if (document.readyState !== 'loading') varrer(document);
    else document.addEventListener('DOMContentLoaded', function () { varrer(document); });
  }

  var api = { html: html, montar: montar, proximo: proximo, imagemDe: imagemDe, INTERVALO: INTERVALO };
  if (typeof window !== 'undefined') window.BizuNoticias = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
