/* EDITAIS-FIX: editais abertos/em andamento só no plano Pro; o gratuito
   estuda pelos editais passados (um gostinho do pago). Pedido do Fernando.

   A trava de verdade é no servidor (supabase/migration-editais-pro.sql):
   visitante/free recebe só o teaser do edital aberto (sem matérias da
   trilha, sem link da fonte) e trilha/seguirCurso respondem erro 'plano'.
   Este módulo é a camada de apresentação, autocontido:
   - clique em card de edital bloqueado vai direto ao paywall (#planos);
   - selo/botão do card deixam claro "🔒 Plano Pro";
   - banner com o texto do gostinho na tela de editais e no edital aberto.
   A classificação aqui espelha bizu_edital_classificacao do SQL e serve
   de reserva se o servidor ainda não mandar c.classificacao/c.bloqueado.

   INTEGRAÇÃO (1 linha no public/index.html, DEPOIS do app.js):
     <script src="app.js"></script>
     <script src="editais-fix.js"></script>
   (o app.js também ganhou a classificação do servidor na função aberto();
   ver relatório da tarefa — sem isso, edital em andamento com inscrição
   encerrada cairia na aba Passados e a tela chamaria a trilha bloqueada.) */
(function () {
  'use strict';

  var TEXTO_GOSTINHO = 'No gratuito você estuda pelos editais passados. ' +
    'Editais abertos e em andamento são do plano Pro.';

  function hoje() {
    try {
      return new Date().toLocaleDateString('sv-SE',
        { timeZone: 'America/Sao_Paulo' });
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function dataValida(v) {
    return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  }

  // Espelho de public.bizu_edital_classificacao (migration-editais-pro.sql).
  function classificacao(c, dia) {
    if (!c || typeof c !== 'object') return 'aberto';
    var h = dia || hoje();
    var explicita = String(c.classificacao || '').toLowerCase();
    if (['aberto', 'em andamento', 'andamento', 'ativo'].indexOf(explicita) >= 0) {
      return 'aberto';
    }
    if (['passado', 'encerrado', 'finalizado'].indexOf(explicita) >= 0) {
      return 'passado';
    }
    var status = String(c.status || '').toLowerCase();
    if (/(autorizad|previst|abert|andamento|ativo)/.test(status)) return 'aberto';
    if (/(encerrad|finalizad|concluid)/.test(status)) return 'passado';

    var inicio = dataValida(c.inicio), fim = dataValida(c.fim),
        prova = dataValida(c.prova);
    if (inicio && inicio > h) return 'aberto';
    if (prova && prova < h) return 'passado';
    if (fim && fim >= h) return 'aberto';
    if (prova && prova >= h) return 'aberto';
    if (fim && fim < h) {
      var dias = Math.round((new Date(h) - new Date(fim)) / 864e5);
      return dias <= 180 ? 'aberto' : 'passado';
    }
    return 'aberto';
  }

  function ehTotal() {
    try { return !!(typeof S !== 'undefined' && S && S.eu && (S.eu.total || S.eu.admin)); }
    catch (e) { return false; }
  }

  function bloqueado(c) {
    if (!c) return false;
    if (typeof c.bloqueado === 'boolean') return c.bloqueado;
    return classificacao(c) === 'aberto' && !ehTotal();
  }

  function concursoPorId(id) {
    try {
      if (typeof S === 'undefined' || !S || !Array.isArray(S.concursos)) {
        return null;
      }
      for (var i = 0; i < S.concursos.length; i++) {
        if (S.concursos[i].id === id) return S.concursos[i];
      }
    } catch (e) { /* S ainda não carregou */ }
    return null;
  }

  function idDoCard(card) {
    var a = card.querySelector('a[href^="#concurso-"]');
    return a ? decodeURIComponent(a.getAttribute('href').slice(10)) : null;
  }

  // Selo e botão do card bloqueado; clique (capa ou botão) vai ao paywall.
  function reforcarCards(raiz) {
    var cards = raiz.querySelectorAll('article.cartao.edital');
    Array.prototype.forEach.call(cards, function (card) {
      var c = concursoPorId(idDoCard(card));
      if (!c || !bloqueado(c) || card.dataset.editaisFix) return;
      card.dataset.editaisFix = '1';
      var selo = card.querySelector('.selo');
      if (selo) selo.textContent = '🔒 Plano Pro';
      var botao = card.querySelector('.miolo a.bt');
      if (botao) {
        botao.setAttribute('href', '#planos');
        botao.textContent = '🔒 Plano Pro';
      }
      var capa = card.querySelector('a.capa');
      if (capa) capa.setAttribute('href', '#planos');
    });
  }

  function bannerGostinho() {
    var tela = document.getElementById('tela');
    if (!tela) return;
    if (ehTotal()) { // Pro/admin: tira banner já injetado (ex.: após login)
      var velho = tela.querySelector('[data-editais-gostinho]');
      if (velho) velho.remove();
      return;
    }
    var rota = (location.hash || '').slice(1).split('-')[0] || 'inicio';
    if (rota !== 'editais' && rota !== 'concursos' && rota !== 'concurso') {
      return;
    }
    if (tela.querySelector('[data-editais-gostinho]')) return;
    var alvo = tela.querySelector('section.faixa');
    if (!alvo) return;
    var caixa = document.createElement('div');
    caixa.className = 'aviso-plano';
    caixa.setAttribute('data-editais-gostinho', '1');
    caixa.innerHTML = '<span>🔒 ' + TEXTO_GOSTINHO + '</span>' +
      '<a class="bt forte mini" href="#planos">Ver plano</a>';
    alvo.appendChild(caixa);
  }

  // No edital aberto aberto direto pela URL, o servidor já manda teaser
  // (materias: [], sem fonte) e o app.js mostra o paywall; aqui só
  // acrescentamos quantas matérias a trilha tem, como gostinho.
  function teaserTrilha() {
    var m = /^#concurso-(.+)$/.exec(location.hash || '');
    if (!m) return;
    var c = concursoPorId(decodeURIComponent(m[1]));
    if (!c || !bloqueado(c)) return;
    var tela = document.getElementById('tela');
    if (!tela || tela.querySelector('[data-editais-teaser]')) return;
    var vazio = tela.querySelector('.vazio');
    if (!vazio) return;
    var p = document.createElement('p');
    p.className = 'cinza';
    p.setAttribute('data-editais-teaser', '1');
    p.textContent = TEXTO_GOSTINHO + (c.qtdMaterias
      ? ' A trilha deste edital tem ' + c.qtdMaterias +
        (c.qtdMaterias === 1 ? ' matéria' : ' matérias') + '.'
      : '');
    vazio.appendChild(p);
  }

  var aplicando = false;
  function aplicar() {
    if (aplicando) return;
    aplicando = true;
    try {
      reforcarCards(document);
      bannerGostinho();
      teaserTrilha();
    } catch (e) { /* nunca quebrar a tela por causa do reforço */ }
    aplicando = false;
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', aplicar);
    window.addEventListener('hashchange', function () {
      setTimeout(aplicar, 60);
    });
    if (typeof MutationObserver !== 'undefined') {
      var obs = new MutationObserver(function () { aplicar(); });
      var iniciar = function () {
        var tela = document.getElementById('tela');
        if (tela) obs.observe(tela, { childList: true, subtree: true });
        aplicar();
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
      } else {
        iniciar();
      }
    }
  }

  // Exposto para teste e para o app.js poder reusar um dia.
  var api = {
    classificacao: classificacao,
    bloqueado: bloqueado,
    TEXTO_GOSTINHO: TEXTO_GOSTINHO
  };
  if (typeof window !== 'undefined') window.BIZU_EDITAIS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
