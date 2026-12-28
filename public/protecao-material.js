/* PROTECAO-MATERIAL: marca d'água e bloqueios anti-cópia nas aulas PREMIUM
   (PDF, lei e vídeo do plano Pro). Arquivo autocontido: não altera
   app.js/api.js/estilo.css/material-fix.js; usa só o estado que o app já
   expõe (S.eu, S.aulas, #leitor, .player) e classes próprias com estilo
   inline. Aula GRÁTIS não ganha marca nem bloqueio nenhum.

   INTEGRAÇÃO (1 linha no public/index.html, DEPOIS do material-fix.js):
     <script src="material-fix.js"></script>
     <script src="protecao-material.js"></script>

   O que faz, só enquanto a tela de uma aula premium liberada está aberta:
   - marca d'água diagonal repetida sobre o leitor/player com nome + e-mail
     do aluno (S.eu) e a data, sem bloquear o toque (pointer-events: none);
     se removerem/esconderem a marca no DOM, ela volta (MutationObserver);
   - aviso "Uso pessoal e intransferível" logo abaixo do material;
   - clique direito, arrastar, selecionar e copiar bloqueados no material;
   - Ctrl/Cmd+P e Ctrl/Cmd+S bloqueados nessa tela, e a impressão pelo menu
     do navegador sai sem o material (@media print esconde leitor/player);
   - botões/links de baixar/imprimir e o link "abrir na fonte" escondidos
     dentro do leitor premium (a fonte direta não vaza para quem pagou);
   - vídeo YouTube: parâmetros que reduzem compartilhamento (rel=0,
     iv_load_policy=3) e SEM tela cheia, para a marca não sumir no
     fullscreen do iframe. Vídeo nativo (<video>): controlsList=nodownload.

   Limites honestos: nenhum site impede print, gravação de tela ou câmera
   apontada para o monitor. Isto é dissuasão + rastreabilidade: quem vazar
   um print entrega junto o próprio nome/e-mail. A trava de verdade é o
   servidor (Edge Function material), que não entrega o arquivo a quem não
   tem plano Pro/admin. */
(function () {
  'use strict';

  /* Premium sem tela cheia no YouTube: em fullscreen o iframe cobre a
     página e a marca d'água some. Troque para true se preferir o conforto
     à marca (o vídeo continua sem download pelo player). */
  var TELA_CHEIA_VIDEO = false;

  var TEXTO_AVISO = 'Uso pessoal e intransferível — material protegido, cópia identificável.';
  var TEXTO_BLOQUEIO = 'Material protegido: uso pessoal e intransferível, cópia identificável.';

  var estado = { ativo: false, aulaId: null, container: null, ultimoAviso: 0 };

  /* ---------- partes puras (testáveis fora do navegador) ---------- */

  function ehPremium(aula) {
    return !!(aula && aula.premium && !aula.bloqueada);
  }

  function identidadeDe(eu) {
    var nome = eu && typeof eu.nome === 'string' ? eu.nome.trim() : '';
    var email = eu && typeof eu.email === 'string' ? eu.email.trim() : '';
    // CPF so mascarado na tela; o inteiro vai no PDF baixado (servidor)
    var cpf = eu && typeof eu.cpfMascarado === 'string' ? eu.cpfMascarado : '';
    var partes = [nome, cpf ? 'CPF ' + cpf : '', email].filter(Boolean);
    return partes.length ? partes.join(' · ') : 'Aluno Bizu Militar';
  }

  function escaparXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Marca repetida como fundo SVG: uma peça diagonal com nome/e-mail e
     data, repetida pela tela toda. Cinza médio semitransparente lê tanto
     sobre a página branca do PDF quanto sobre o vídeo. */
  function fundoMarca(identidade, data) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220">' +
      '<g transform="rotate(-24 180 110)" font-family="Arial, sans-serif" ' +
      'fill="#6b7280" fill-opacity="0.38" text-anchor="middle">' +
      '<text x="180" y="104" font-size="15" font-weight="700">' +
      escaparXml(identidade) + '</text>' +
      '<text x="180" y="126" font-size="12">Bizu Militar · uso pessoal · ' +
      escaparXml(data) + '</text></g></svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  }

  /* Parâmetros do embed do YouTube que reduzem compartilhamento/download.
     Não existe parâmetro que impeça baixar um vídeo público por fora do
     player (o endereço do vídeo vai no payload da aula): proteção real de
     vídeo exige hospedar o arquivo próprio com URL assinada curta. */
  function urlVideoProtegida(src) {
    try {
      var u = new URL(src);
      if (!/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) return src;
      if (!/^\/embed\//.test(u.pathname)) return src;
      u.searchParams.set('rel', '0');
      u.searchParams.set('iv_load_policy', '3'); // sem anotações/cards
      u.searchParams.set('playsinline', '1');
      u.searchParams.set('modestbranding', '1');
      u.searchParams.set('fs', TELA_CHEIA_VIDEO ? '1' : '0');
      return u.toString();
    } catch (e) {
      return src;
    }
  }

  function teclaBloqueada(e) {
    if (!e || !(e.ctrlKey || e.metaKey)) return false;
    var k = String(e.key || '').toLowerCase();
    return k === 'p' || k === 's'; // imprimir / salvar a página
  }

  /* Link/botão que entrega o arquivo ou a fonte direta dentro do leitor:
     baixar, imprimir, "abrir na fonte oficial", "conferir na fonte"... */
  function controleDeCopia(el) {
    if (!el) return false;
    if (el.getAttribute && el.getAttribute('download') !== null) return true;
    var rotulo = ((el.textContent || '') + ' ' +
      (el.getAttribute ? (el.getAttribute('aria-label') || '') : '') + ' ' +
      (el.getAttribute ? (el.getAttribute('data-c') || '') : '')).toLowerCase();
    return /baixar|download|imprimir|print|fonte oficial|conferir na fonte|abrir.*nova aba/.test(rotulo);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      ehPremium: ehPremium,
      identidadeDe: identidadeDe,
      fundoMarca: fundoMarca,
      urlVideoProtegida: urlVideoProtegida,
      teclaBloqueada: teclaBloqueada,
      controleDeCopia: controleDeCopia,
    };
  }
  if (typeof document === 'undefined') return;

  /* ---------- estado do app (globais lexicais do app.js) ---------- */

  function estadoApp() {
    try {
      if (typeof S !== 'undefined' && S) return S;
    } catch (e) { /* app.js ainda não carregou */ }
    return null;
  }

  function aulaAtual() {
    var s = estadoApp();
    var m = /^#aula-(.+)$/.exec(location.hash || '');
    if (m) {
      if (!s || !Array.isArray(s.aulas)) return null;
      var id = decodeURIComponent(m[1]);
      for (var i = 0; i < s.aulas.length; i++) {
        if (s.aulas[i].id === id) return s.aulas[i];
      }
      return null;
    }
    try {
      if (typeof leitor !== 'undefined' && leitor && leitor.aula) return leitor.aula;
    } catch (e) { /* sem leitor */ }
    return null;
  }

  function containerMaterial() {
    return document.getElementById('leitor') ||
      document.querySelector('.player');
  }

  function hoje() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  function avisar() {
    var agora = Date.now();
    if (agora - estado.ultimoAviso < 1500) return;
    estado.ultimoAviso = agora;
    var caixa = document.getElementById('aviso');
    if (!caixa) return;
    caixa.textContent = TEXTO_BLOQUEIO;
    clearTimeout(avisar.t);
    avisar.t = setTimeout(function () {
      if (caixa.textContent === TEXTO_BLOQUEIO) caixa.textContent = '';
    }, 3800);
  }

  /* ---------- marca, aviso e impressão ---------- */

  function garantirEstiloImpressao() {
    if (document.getElementById('protecao-material-estilo')) return;
    var estilo = document.createElement('style');
    estilo.id = 'protecao-material-estilo';
    estilo.textContent =
      '@media print{body.bizu-material-protegido #leitor,' +
      'body.bizu-material-protegido .player{visibility:hidden!important}}';
    (document.head || document.body).appendChild(estilo);
  }

  function aplicarMarca(marca, identidade) {
    var fundo = fundoMarca(identidade, hoje());
    /* Sem comparar o backgroundImage inteiro: o navegador normaliza a
       serialização da URL e a comparação falharia sempre, reaplicando o
       estilo sem parar. Basta a identidade bater e ninguém ter escondido
       ou apagado a marca. */
    if (marca.dataset.identidade === identidade &&
        marca.style.pointerEvents === 'none' &&
        marca.style.display !== 'none' &&
        marca.style.visibility !== 'hidden' &&
        marca.style.opacity !== '0' &&
        marca.style.backgroundImage &&
        marca.style.backgroundImage !== 'none') return;
    marca.dataset.identidade = identidade;
    marca.style.cssText =
      'position:absolute;inset:0;z-index:30;pointer-events:none;' +
      'background-repeat:repeat;background-size:360px 220px;' +
      'background-image:' + fundo;
  }

  function garantirMarca(container, identidade) {
    var marca = null;
    var existentes = document.querySelectorAll('.protecao-marca');
    for (var i = 0; i < existentes.length; i++) {
      if (existentes[i].parentNode === container && !marca) marca = existentes[i];
      else existentes[i].remove();
    }
    if (!marca) {
      marca = document.createElement('div');
      marca.className = 'protecao-marca';
      marca.setAttribute('aria-hidden', 'true');
      container.appendChild(marca);
    }
    if (container.id === 'leitor' && container.style.position !== 'relative') {
      container.style.position = 'relative';
    }
    aplicarMarca(marca, identidade);
  }

  function garantirAviso(container, aulaId) {
    var aviso = null;
    var existentes = document.querySelectorAll('.protecao-aviso');
    for (var i = 0; i < existentes.length; i++) {
      if (existentes[i].dataset.aulaId === String(aulaId) &&
          existentes[i].parentNode === container.parentNode && !aviso) {
        aviso = existentes[i];
      } else {
        existentes[i].remove();
      }
    }
    if (!aviso && container.parentNode) {
      aviso = document.createElement('p');
      aviso.className = 'protecao-aviso';
      aviso.dataset.aulaId = String(aulaId);
      aviso.textContent = TEXTO_AVISO;
      aviso.style.cssText =
        'margin:10px 0 0;padding:9px 12px;font-size:13px;font-weight:600;' +
        'border:1px solid rgba(127,127,127,.45);border-radius:10px;' +
        'background:rgba(127,127,127,.12)';
      container.parentNode.insertBefore(aviso, container.nextSibling);
    }
  }

  function esconderControlesDeCopia(container) {
    var els = container.querySelectorAll('a, button');
    for (var i = 0; i < els.length; i++) {
      if (controleDeCopia(els[i]) && els[i].style.display !== 'none') {
        els[i].style.display = 'none';
        els[i].setAttribute('aria-hidden', 'true');
        els[i].setAttribute('tabindex', '-1');
        els[i].dataset.protecaoOculto = '1';
      }
    }
  }

  function protegerVideo(container) {
    var frames = container.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) {
      var src = frames[i].getAttribute('src') || '';
      var protegida = urlVideoProtegida(src);
      if (protegida !== src) frames[i].setAttribute('src', protegida);
      if (!TELA_CHEIA_VIDEO) {
        if (frames[i].hasAttribute('allowfullscreen')) {
          frames[i].removeAttribute('allowfullscreen');
        }
        var allow = frames[i].getAttribute('allow') || '';
        if (/fullscreen/.test(allow)) {
          frames[i].setAttribute('allow',
            allow.split(';').map(function (x) { return x.trim(); })
              .filter(function (x) { return x && x !== 'fullscreen'; }).join('; '));
        }
      }
    }
    var videos = container.querySelectorAll('video');
    for (var j = 0; j < videos.length; j++) {
      videos[j].setAttribute('controlsList', 'nodownload noremoteplayback');
      videos[j].disablePictureInPicture = true;
      videos[j].disableRemotePlayback = true;
    }
  }

  /* ---------- liga/desliga conforme a aula aberta ---------- */

  function desativar() {
    if (!estado.ativo && !document.querySelector('.protecao-marca')) return;
    estado.ativo = false;
    estado.aulaId = null;
    if (document.body) document.body.classList.remove('bizu-material-protegido');
    var restos = document.querySelectorAll('.protecao-marca, .protecao-aviso');
    for (var i = 0; i < restos.length; i++) restos[i].remove();
    if (estado.container) {
      estado.container.style.userSelect = '';
      estado.container.style.webkitUserSelect = '';
      estado.container.style.webkitTouchCallout = '';
      estado.container = null;
    }
  }

  function verificar() {
    var aula = aulaAtual();
    var container = ehPremium(aula) ? containerMaterial() : null;
    if (!container) { desativar(); return; }

    var s = estadoApp();
    var identidade = identidadeDe(s && s.eu);
    estado.ativo = true;
    estado.aulaId = aula.id;
    estado.container = container;
    garantirEstiloImpressao();
    if (document.body) document.body.classList.add('bizu-material-protegido');
    if (container.style.userSelect !== 'none') {
      container.style.userSelect = 'none';
      container.style.webkitUserSelect = 'none';
      container.style.webkitTouchCallout = 'none';
    }
    garantirMarca(container, identidade);
    garantirAviso(container, aula.id);
    esconderControlesDeCopia(container);
    protegerVideo(container);
  }

  /* ---------- bloqueios (só com a aula premium aberta) ---------- */

  function dentroDoMaterial(alvo) {
    var el = alvo;
    while (el && el !== document.body) {
      if (el.id === 'leitor') return true;
      if (el.classList && el.classList.contains('player')) return true;
      el = el.parentNode;
    }
    return false;
  }

  function bloquearNoMaterial(e) {
    if (!estado.ativo || !dentroDoMaterial(e.target)) return;
    e.preventDefault();
    avisar();
  }

  document.addEventListener('contextmenu', bloquearNoMaterial, true);
  document.addEventListener('dragstart', bloquearNoMaterial, true);
  document.addEventListener('selectstart', bloquearNoMaterial, true);
  document.addEventListener('copy', bloquearNoMaterial, true);
  document.addEventListener('cut', bloquearNoMaterial, true);
  document.addEventListener('keydown', function (e) {
    if (!estado.ativo || !teclaBloqueada(e)) return;
    e.preventDefault();
    avisar();
  }, true);

  /* O app troca o HTML da tela e do leitor (montarPaginas/pintarLei/erro)
     a cada navegação e abertura: observar e reaplicar. As nossas próprias
     mexidas também disparam o observador, mas verificar() é idempotente —
     sem mudança real, ele não mexe em nada e o ciclo para. */
  var agendado = false;
  function agendar() {
    if (agendado) return;
    agendado = true;
    setTimeout(function () { agendado = false; verificar(); }, 80);
  }

  function iniciar() {
    verificar();
    if (typeof MutationObserver !== 'undefined' && document.body) {
      new MutationObserver(agendar).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'src'],
      });
    }
    window.addEventListener('hashchange', agendar);
  }

  window.BizuProtecaoMaterial = { verificar: verificar, estado: estado };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
