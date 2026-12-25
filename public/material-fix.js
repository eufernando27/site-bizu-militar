/* MATERIAL-FIX: quando o leitor de PDF/lei falha dentro do site, oferece
   abrir direto na fonte oficial (nova aba), além do "Tentar de novo" que o
   app.js já mostra. Arquivo autocontido: não altera app.js/api.js/estilo.css
   e usa só classes que já existem (.vazio, .bt, .forte, .cinza).

   INTEGRAÇÃO (1 linha no public/index.html, DEPOIS do app.js):
     <script src="app.js"></script>
     <script src="material-fix.js"></script>

   Como funciona: observa o DOM; quando #leitor mostra a caixa de erro do
   carregarMaterial (botão data-c="tentarMaterial"), descobre a aula atual
   (leitor.aula do app.js, ou #aula-<id> + S.aulas) e injeta o botão da
   fonte. Premium bloqueada não ganha botão: aula.bloqueada não tem url no
   payload (o servidor manda url:''), e aqui ainda conferimos isso de novo.
   storage:... também não vira link (arquivo privado, só pela função). */
(function () {
  'use strict';

  function aulaAtual() {
    try {
      // `leitor` e `S` são const do app.js: acessíveis daqui por serem
      // globais lexicais de scripts clássicos carregados antes deste.
      if (typeof leitor !== 'undefined' && leitor && leitor.aula) return leitor.aula;
    } catch (e) { /* app.js ainda não carregou */ }
    try {
      var m = /^#aula-(.+)$/.exec(location.hash || '');
      if (m && typeof S !== 'undefined' && S && Array.isArray(S.aulas)) {
        var id = decodeURIComponent(m[1]);
        for (var i = 0; i < S.aulas.length; i++) {
          if (S.aulas[i].id === id) return S.aulas[i];
        }
      }
    } catch (e) { /* sem aula identificável: não injeta nada */ }
    return null;
  }

  // Só link público e seguro: https externo (TJSP, Enagro, Planalto...) ou
  // PDF local do próprio site (/pdf/...). Nada de storage:, javascript: etc.
  function linkDaFonte(aula) {
    if (!aula || aula.bloqueada) return null;
    var url = typeof aula.url === 'string' ? aula.url.trim() : '';
    if (/^https:\/\//i.test(url)) return { href: url, rotulo: 'Abrir na fonte oficial' };
    if (/^\/pdf\/[\w-]+\.pdf$/i.test(url)) return { href: url, rotulo: 'Abrir o PDF em nova aba' };
    return null;
  }

  function reforcarCaixaDeErro(caixa) {
    if (!caixa || caixa.dataset.materialFix) return;
    var tentar = caixa.querySelector('button[data-c="tentarMaterial"]');
    if (!tentar) return; // não é a caixa de erro do leitor
    var link = linkDaFonte(aulaAtual());
    caixa.dataset.materialFix = '1'; // marca mesmo sem link, para não repetir
    if (!link) return;

    var aviso = document.createElement('p');
    aviso.className = 'cinza';
    aviso.textContent = 'Enquanto isso, você pode abrir direto na fonte:';

    var botao = document.createElement('a');
    botao.className = 'bt forte';
    botao.href = link.href;
    botao.target = '_blank';
    botao.rel = 'noopener noreferrer';
    botao.textContent = link.rotulo;

    // ordem final: título, erro, aviso, [Abrir na fonte oficial] [Tentar de novo]
    caixa.insertBefore(aviso, tentar);
    caixa.insertBefore(botao, tentar);
    if (!tentar.textContent.trim()) tentar.textContent = 'Tentar de novo';
  }

  function varrer() {
    var leitorEl = document.getElementById('leitor');
    if (!leitorEl) return;
    var caixas = leitorEl.querySelectorAll('.vazio');
    for (var i = 0; i < caixas.length; i++) reforcarCaixaDeErro(caixas[i]);
  }

  var agendado = false;
  function agendar() {
    if (agendado) return;
    agendado = true;
    // setTimeout em vez de rAF: funciona também com a aba em segundo plano
    setTimeout(function () { agendado = false; varrer(); }, 0);
  }

  function iniciar() {
    varrer();
    if (typeof MutationObserver !== 'undefined' && document.body) {
      new MutationObserver(agendar).observe(document.body, {
        childList: true,
        subtree: true,
      });
    }
    window.addEventListener('hashchange', agendar);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
