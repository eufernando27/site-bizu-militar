/* RANKING SEMANAL (front): quem mais acertou questões na semana
   (segunda a domingo, America/Sao_Paulo; zera toda segunda).
   Quem manda é o servidor (RPC ranking_semanal, migration-
   ranking-semanal.sql): ordem, números, selo Pro e nome oculto vêm
   prontos — aqui só desenha. Só conta a primeira resposta de cada
   questão na semana (anti-farm no servidor).
   Visitante vê a vitrine (top 50) com convite pra criar conta;
   logado vê a própria posição mesmo fora do top 50 e pode ocultar
   o nome (vira "Aluno oculto" pros outros; opt-out também na Conta).
   Na página inicial entra a versão compacta (compacto/compactoHTML)
   no lugar da caixa de questão de exemplo, pra visitante e logado.
   Integração: app.js passa { S, api, esc, ic, n1, avisar }.
   Botões próprios usam data-ranking="acao" (data-c é do app.js). */
(function () {
  'use strict';

  var escPadrao = function (v) {
    return String(v == null ? '' : v).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c];
    });
  };
  // "2026-12-21" -> "21/12" (sem deslocar fuso)
  function dataCurta(v) {
    var p = String(v || '').split('-');
    return p.length === 3 ? p[2] + '/' + p[1] : '';
  }

  var ctx = null;

  function avatarHTML(linha, esc, classe) {
    if (typeof window !== 'undefined' && window.BizuFoto && window.BizuFoto.avatar) {
      return window.BizuFoto.avatar(linha.nome, linha.foto, classe || 'pequena');
    }
    var inicial = (String(linha.nome || '?').trim() || '?')[0].toUpperCase();
    return '<span class="avatar ' + (classe || 'pequena') + '">' +
      esc(inicial) + '</span>';
  }

  // Busca ao vivo (busca-lista.js), só na lista completa; sem o script,
  // a tela sai como antes, sem campo.
  function campoBusca(o) {
    return (typeof window !== 'undefined' && window.BizuBusca && window.BizuBusca.campo)
      ? window.BizuBusca.campo(o) : '';
  }

  function linhaHTML(linha, esc, n1) {
    var top = linha.posicao <= 3;
    var nome = esc(linha.nome) +
      (linha.voce ? ' <span class="rk-voce-tag">você' +
        (linha.oculto ? ' · oculto' : '') + '</span>' : '') +
      (linha.pro ? ' <span class="selo rk-pro">Pro</span>' : '');
    return '<div class="rk-linha' + (top ? ' rk-top rk-top-' + linha.posicao : '') +
      (linha.voce ? ' rk-voce' : '') + '" data-busca-texto="' +
      esc(String(linha.nome || '') + (linha.voce ? ' você' : '')) + '">' +
      '<span class="rk-pos">' + (top
        ? '<img src="img/logo-128.png" alt="" width="30" height="30">' +
          '<b>' + linha.posicao + 'º</b>'
        : linha.posicao + 'º') + '</span>' +
      avatarHTML(linha, esc, top ? '' : 'pequena') +
      '<span class="rk-nome"><b>' + nome + '</b>' +
      '<small>' + n1(linha.total, 'questão respondida', 'questões respondidas') +
      ' · ' + linha.percentual + '% de acerto</small></span>' +
      '<span class="rk-certas"><b>' + linha.certas + '</b><small>certas</small></span>' +
      '</div>';
  }

  function telaHTML(r, c) {
    var esc = c.esc || escPadrao;
    var n1 = c.n1 || function (n, s, p) { return n + ' ' + (n === 1 ? s : p); };
    var logado = !!(c.S && c.S.eu);
    var semana = r.semana
      ? dataCurta(r.semana.inicio) + ' a ' + dataCurta(r.semana.fim) : '';
    var cabeca = '<section class="faixa amarela"><div class="pilha">' +
      '<h1>💀 Ranking da semana</h1>' +
      '<p>Quem mais acertar questões de segunda a domingo fica no topo. ' +
      'Zera toda segunda-feira — semana nova, chance nova pra todo mundo.' +
      (semana ? ' <b>Semana de ' + semana + '.</b>' : '') + '</p>' +
      '<p class="peq">Conta só a primeira resposta de cada questão na vida — refazer é treino e não pontua. Questões geradas pelo Caveira IA não valem ponto, e o teto é de 300 questões pontuáveis por dia.</p></div></section>';

    var corpo = '';
    if (!r.top || !r.top.length) {
      corpo = '<div class="vazio"><h3>Ninguém pontuou ainda esta semana</h3>' +
        '<p class="cinza">Responda a primeira questão e seja o primeiro ' +
        'do ranking.</p><a class="bt sol" href="#questoes">Responder questões</a></div>';
    } else {
      corpo = campoBusca({ alvo: '#rk-lista-completa', rotulo: 'Pesquisar aluno',
          placeholder: 'Ex.: nome do aluno', singular: 'aluno', plural: 'alunos',
          item: '.rk-linha' }) +
        '<div class="rk-lista" id="rk-lista-completa">' +
        r.top.map(function (l) { return linhaHTML(l, esc, n1); }).join('') +
        '</div>' +
        (r.participantes > r.top.length
          ? '<p class="peq cinza" style="margin-top:10px">Mostrando os ' +
            r.top.length + ' primeiros de ' + r.participantes +
            ' alunos na disputa.</p>' : '');
    }

    var sua = '';
    if (logado && r.voce) {
      var foraDoTop = !r.top.some(function (l) { return l.voce; });
      sua = '<div class="bloco rk-sua"><h2>Sua posição</h2>' +
        linhaHTML(r.voce, esc, n1) +
        (foraDoTop
          ? '<p class="peq cinza" style="margin-top:8px">Você está fora ' +
            'do top 50 por enquanto — acerte mais questões pra subir.</p>'
          : '') +
        '<div class="linha" style="margin-top:12px">' +
        '<a class="bt sol" href="#questoes">Responder e subir</a>' +
        '<button data-ranking="ocultar" aria-pressed="' + !!r.oculto + '">' +
        (r.oculto ? 'Mostrar meu nome no ranking'
                  : 'Ocultar meu nome no ranking') + '</button></div>' +
        (r.oculto
          ? '<p class="peq cinza" style="margin-top:8px">Pros outros você ' +
            'aparece como “Aluno oculto”, sem nome nem foto.</p>' : '') +
        '</div>';
    } else if (logado) {
      sua = '<div class="bloco rk-sua"><h2>Sua posição</h2>' +
        '<p class="cinza">Você ainda não respondeu nenhuma questão esta ' +
        'semana. A primeira já te coloca no ranking.</p>' +
        '<div class="linha" style="margin-top:12px">' +
        '<a class="bt sol" href="#questoes">Responder questões</a>' +
        '<button data-ranking="ocultar" aria-pressed="' + !!r.oculto + '">' +
        (r.oculto ? 'Mostrar meu nome no ranking'
                  : 'Ocultar meu nome no ranking') + '</button></div></div>';
    } else {
      sua = '<div class="bloco rk-sua"><h2>Entre na disputa</h2>' +
        '<p class="cinza">Crie sua conta grátis, responda questões e ' +
        'apareça aqui com seu nome. Dá pra ocultar o nome quando quiser.</p>' +
        '<div class="linha" style="margin-top:12px">' +
        '<a class="bt sol" href="#cadastro">Criar conta grátis</a>' +
        '<a class="bt" href="#entrar">Já tenho conta</a></div></div>';
    }

    return cabeca + '<section class="faixa">' + sua + corpo + '</section>';
  }

  async function tela(c) {
    ctx = c;
    var r = await c.api('rankingSemanal');
    return telaHTML(r, c);
  }

  /* Versão compacta pra página inicial (visitante no hero, logado no
     painel — no lugar da caixa de questão de exemplo/questão do dia):
     top N com top 3 em destaque, sua posição se logado, ver completo
     (#ranking) e CTA de criar conta pra visitante. A aba Ranking
     continua existindo com o top 50 e o opt-out. */
  function compactoHTML(r, c, limite) {
    r = r || {};
    var esc = c.esc || escPadrao;
    var n1 = c.n1 || function (n, s, p) { return n + ' ' + (n === 1 ? s : p); };
    var logado = !!(c.S && c.S.eu);
    var top = (r.top || []).slice(0, limite || 5);
    var semana = r.semana
      ? dataCurta(r.semana.inicio) + ' a ' + dataCurta(r.semana.fim) : '';
    var h = '<div class="caixa rk-home">' +
      '<div class="cabeca rk-home-cabeca"><h2>💀 Ranking da semana</h2>' +
      '<a href="#ranking">Ver completo</a></div>' +
      '<p class="cinza peq">Quem mais acertar questões de segunda a domingo ' +
      'fica no topo. Zera toda segunda-feira.' +
      (semana ? ' <b>Semana de ' + semana + '.</b>' : '') + '</p>';
    if (!top.length) {
      h += '<p class="cinza">Ninguém pontuou ainda esta semana. ' +
        (logado ? 'Responda a primeira questão e seja o primeiro do ranking.'
                : 'Crie sua conta grátis e seja o primeiro do ranking.') + '</p>';
    } else {
      h += '<div class="rk-lista rk-home-lista">' +
        top.map(function (l) { return linhaHTML(l, esc, n1); }).join('') +
        '</div>';
      // sua posição mesmo fora do corte compacto
      if (logado && r.voce && !top.some(function (l) { return l.voce; })) {
        h += '<p class="peq cinza rk-home-sua">Sua posição:</p>' +
          linhaHTML(r.voce, esc, n1);
      } else if (logado && !r.voce) {
        h += '<p class="peq cinza rk-home-sua">Você ainda não respondeu ' +
          'nenhuma questão esta semana. A primeira já te coloca no ranking.</p>';
      }
      if (r.participantes > top.length) {
        h += '<p class="peq cinza" style="margin-top:8px">Mostrando os ' +
          top.length + ' primeiros de ' + r.participantes +
          ' alunos na disputa.</p>';
      }
    }
    h += '<div class="linha" style="margin-top:14px">' +
      (logado
        ? '<a class="bt sol" href="#questoes">Responder e subir</a>' +
          '<a class="bt" href="#ranking">Ver ranking completo</a>'
        : '<a class="bt forte" href="#cadastro">Criar conta grátis e entrar na disputa</a>' +
          '<a class="bt" href="#ranking">Ver ranking completo</a>') +
      '</div></div>';
    return h;
  }

  async function compacto(c, limite) {
    ctx = c;
    var r = await c.api('rankingSemanal');
    return compactoHTML(r, c, limite);
  }

  // Opt-out também na tela Conta (app.js injeta este bloco).
  function blocoContaHTML(oculto) {
    return '<h2>Ranking da semana</h2>' +
      '<p class="cinza">Seu nome e foto aparecem no ranking semanal de ' +
      'questões certas. Se preferir, oculte: você continua na lista como ' +
      '“Aluno oculto”, sem nome nem foto.</p>' +
      '<button data-ranking="ocultar" aria-pressed="' + !!oculto + '">' +
      (oculto ? 'Mostrar meu nome no ranking'
              : 'Ocultar meu nome no ranking') + '</button>' +
      '<p class="peq" style="margin-top:8px"><a href="#ranking">' +
      'Ver o ranking da semana</a></p>';
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', async function (e) {
      var b = e.target.closest && e.target.closest('[data-ranking="ocultar"]');
      if (!b || !ctx) return;
      var querOcultar = b.getAttribute('aria-pressed') !== 'true';
      b.disabled = true;
      try {
        await ctx.api('rankingOcultar', { oculto: querOcultar });
        if (ctx.S && ctx.S.eu) ctx.S.eu.rankingOculto = querOcultar;
        if (ctx.avisar) ctx.avisar(querOcultar
          ? 'Nome oculto no ranking. Pros outros: “Aluno oculto”.'
          : 'Seu nome voltou a aparecer no ranking.');
        // redesenha a tela atual (ranking ou conta) já com o estado novo
        if (typeof window !== 'undefined' &&
            (location.hash === '#ranking' || location.hash === '#conta')) {
          dispatchEvent(new HashChangeEvent('hashchange'));
        }
      } catch (erro) {
        b.disabled = false;
        if (ctx.avisar) ctx.avisar(erro.message || 'Não deu pra salvar agora.');
      }
    });
  }

  var BizuRanking = {
    tela: tela,
    telaHTML: telaHTML,
    compacto: compacto,
    compactoHTML: compactoHTML,
    blocoContaHTML: blocoContaHTML,
    _ctx: function (c) { ctx = c; },
  };
  if (typeof window !== 'undefined') window.BizuRanking = BizuRanking;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BizuRanking;
  }
})();
