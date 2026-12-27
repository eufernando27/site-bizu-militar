/* Painel do aluno: a home de quem já tem conta.
   Visitante continua vendo a home de vendas (app.js só chama isto logado).
   Dados reais, sem inventar: api('painel') traz total/certas/erradas,
   matérias, semana (14 dias), sequência e cota do dia; api('perfil') traz
   cursos seguidos e matérias em andamento; api('cadernos') os cadernos;
   api('assistenteStatus') os usos do Caveira. Se alguma chamada falhar,
   o bloco some com elegância e o resto do painel aparece.
   A lógica de montar os blocos é pura (montar) para testar com dados fake. */
(function () {
  'use strict';

  var escPadrao = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var pc = function (a, b) { return b ? Math.round(a / b * 100) : 0; };
  var n1 = function (n, s, p) { return n.toLocaleString('pt-BR') + ' ' + (n === 1 ? s : p); };
  var dataBR = function (d) { return d ? String(d).split('-').reverse().join('/') : 'a definir'; };
  var diasAte = function (de, ate) {
    return Math.round((new Date(ate + 'T12:00:00') - new Date(de + 'T12:00:00')) / 864e5);
  };

  /* ---------- escolhas puras (testáveis) ---------- */

  // Continuar de onde parou: curso seguido > caderno aberto > matéria em andamento
  function continuar(perfil, cadernos) {
    var cursos = (perfil && perfil.cursos) || [];
    for (var i = 0; i < cursos.length; i++) {
      var c = cursos[i];
      if (!c.bloqueado && c.proxima) return { tipo: 'curso', curso: c };
    }
    var itens = (cadernos && cadernos.itens) || [];
    for (var j = 0; j < itens.length; j++) {
      var cad = itens[j];
      if (cad.proxima && cad.certas + cad.erradas < cad.total) return { tipo: 'caderno', caderno: cad };
    }
    var materias = (perfil && perfil.materias) || [];
    if (materias.length) return { tipo: 'materia', materia: materias[0] };
    if (cursos.length && !cursos[0].bloqueado) return { tipo: 'curso', curso: cursos[0] };
    return null;
  }

  // Meta do dia: free = limite diário real (cota); Total = meta sugerida 50
  function metaDoDia(painel, eu) {
    if (!painel) return null;
    var semana = painel.semana || [];
    var hoje = semana.length ? semana[semana.length - 1] : null;
    var feitas = hoje ? (hoje.certas || 0) + (hoje.erradas || 0) : 0;
    var meta = eu && eu.total ? 50 : ((painel.cota && painel.cota.limite) || 30);
    if (painel.cota && typeof painel.cota.usadas === 'number') feitas = painel.cota.usadas;
    return { feitas: feitas, meta: meta, sequencia: painel.sequencia || 0, bateu: feitas >= meta };
  }

  // Prova mais próxima: primeiro entre os editais seguidos, senão entre os abertos
  function proximaProva(concursos, eu, hojeISO, ehAberto) {
    var lista = (concursos || []).filter(function (c) { return c.prova && c.prova >= hojeISO; });
    if (!lista.length) return null;
    var seguidos = (eu && eu.cursos) || [];
    var meus = lista.filter(function (c) { return seguidos.indexOf(c.id) >= 0; });
    var fonte = meus.length ? meus : lista.filter(function (c) { return ehAberto(c); });
    if (!fonte.length) fonte = lista;
    fonte = fonte.slice().sort(function (a, b) { return a.prova < b.prova ? -1 : 1; });
    var c = fonte[0];
    return { concurso: c, dias: diasAte(hojeISO, c.prova), meu: meus.length > 0, aberto: ehAberto(c) };
  }

  // Matéria mais fraca (com pelo menos 3 respostas; senão a de menor %)
  function materiaFraca(painel) {
    if (!painel || !painel.materias) return null;
    var lista = Object.keys(painel.materias).map(function (m) {
      var x = painel.materias[m] || {};
      return { materia: m, certas: x.certas || 0, erradas: x.erradas || 0, total: (x.certas || 0) + (x.erradas || 0) };
    }).filter(function (m) { return m.materia && m.total > 0; });
    if (!lista.length) return null;
    var comBase = lista.filter(function (m) { return m.total >= 3; });
    var fonte = comBase.length ? comBase : lista;
    fonte.sort(function (a, b) { return pc(a.certas, a.total) - pc(b.certas, b.total) || b.total - a.total; });
    return fonte[0];
  }

  /* ---------- HTML ---------- */

  function montar(ctx) {
    var S = ctx.S, eu = S.eu, esc = ctx.esc || escPadrao, ic = ctx.ic;
    var primeiro = String(eu.nome || '').trim().split(' ')[0] || 'guerreiro';
    var hora = new Date().getHours();
    var saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    var painel = ctx.painel, perfil = ctx.perfil, status = ctx.status;

    var h = '';
    // 1. Saudação
    h += '<section class="faixa pa-topo"><div class="pa-saudacao">'
      + ctx.avatar(eu.nome, eu.foto, 'grande', 'data-fp-eu')
      + '<div><h1>' + saudacao + ', ' + esc(primeiro) + '!</h1>'
      + '<p class="pa-sub">Bora estudar um pouco hoje?</p></div>'
      + '<span class="selo pa-selo">' + (eu.admin ? 'Admin' : eu.total ? 'Plano Total' : 'Plano Grátis') + '</span>'
      + '</div></section>';

    h += '<section class="faixa pa-grade">';

    // 2. Continuar de onde parou
    var cont = continuar(perfil, ctx.cadernos);
    h += '<div class="caixa pa-card pa-largo"><h2>Continuar de onde parou</h2>';
    if (cont && cont.tipo === 'curso') {
      var c = cont.curso;
      h += '<p><b>' + esc(c.nome) + '</b></p>'
        + '<p class="cinza peq">' + c.feitas + ' de ' + n1(c.questoes, 'questão', 'questões')
        + (c.proxima ? ' · próximo passo: ' + esc(c.proxima) : '') + '</p>'
        + '<div class="pista"><i class="am" style="width:' + pc(c.feitas + (c.vistas || 0), c.questoes + (c.aulas || 0)) + '%"></i></div>'
        + '<div class="linha">'
        + (c.proxima ? '<button class="sol" data-c="treinar" data-m="' + esc(c.proxima) + '">Continuar agora</button>' : '')
        + '<a class="bt" href="#concurso-' + esc(c.id) + '">Abrir curso</a>'
        + '<button class="liso mini remover-curso" data-c="removerCurso" data-painel="1" data-id="' + esc(c.id) + '" data-nome="' + esc(c.nome) + '" aria-label="Remover ' + esc(c.nome) + ' dos meus cursos">' + ic('lixo', 16) + 'Remover</button></div>';
    } else if (cont && cont.tipo === 'caderno') {
      var cad = cont.caderno, feitasCad = cad.certas + cad.erradas;
      h += '<p><b>' + esc(cad.nome) + '</b></p>'
        + '<p class="cinza peq">' + feitasCad + ' de ' + n1(cad.total, 'questão', 'questões') + ' resolvidas</p>'
        + '<div class="pista"><i class="am" style="width:' + pc(feitasCad, cad.total) + '%"></i></div>'
        + '<div class="linha"><button class="sol" data-c="abrirCaderno" data-id="' + esc(cad.id) + '" data-n="' + esc(cad.nome) + '">Continuar caderno</button></div>';
    } else if (cont && cont.tipo === 'materia') {
      var m = cont.materia;
      h += '<p><b>' + esc(m.materia) + '</b></p>'
        + '<p class="cinza peq">' + m.feitas + ' de ' + m.questoes + ' questões</p>'
        + '<div class="pista"><i class="am" style="width:' + pc(m.feitas, m.questoes) + '%"></i></div>'
        + '<div class="linha"><button class="sol" data-c="treinar" data-m="' + esc(m.materia) + '">Continuar questões</button></div>';
    } else {
      h += '<p class="cinza">Escolha um edital e comece sua trilha — seu progresso fica guardado aqui.</p>'
        + '<div class="linha"><a class="bt sol" href="#editais">Ver editais</a>'
        + '<a class="bt" href="#questoes">Resolver questões</a></div>';
    }
    h += '</div>';

    // 3. Método (metodo.js): meta ajustável + sequência, ponto fraco por
    // tópico, revisão das erradas e simulado cronometrado. Sem o resumo
    // (migration não rodada/sem rede), cai no card antigo de meta.
    if (ctx.metodo && ctx.metodoResumo) {
      h += ctx.metodo.cardsHTML(ctx.metodoResumo, ctx);
    }
    var meta = metaDoDia(painel, eu);
    if (meta && !ctx.metodoResumo) {
      h += '<div class="caixa pa-card"><h2>Meta de hoje</h2>'
        + '<p class="pa-numero">' + meta.feitas + '<span class="cinza"> / ' + meta.meta + ' questões</span></p>'
        + '<div class="pista" role="img" aria-label="' + meta.feitas + ' de ' + meta.meta + ' questões hoje">'
        + '<i class="' + (meta.bateu ? 'v' : 'am') + '" style="width:' + Math.min(100, pc(meta.feitas, meta.meta)) + '%"></i></div>'
        + '<p class="cinza peq">' + (meta.bateu
          ? (eu.total ? 'Meta batida! Quem quer mais, resolve mais. 💀' : 'Você usou suas questões grátis de hoje. No Total, sem limite.')
          : 'Faltam ' + n1(meta.meta - meta.feitas, 'questão', 'questões') + ' pra bater a meta.')
        + '</p>'
        + '<p class="pa-sequencia">' + (meta.sequencia
          ? '🔥 ' + n1(meta.sequencia, 'dia seguido', 'dias seguidos') + ' estudando'
          : 'Resolva 1 questão hoje pra começar sua sequência 🔥') + '</p>'
        + (meta.bateu && !eu.total ? '<a class="bt sol" href="#planos">Questões sem limite no Total</a>' : '<a class="bt" href="#questoes">Resolver agora</a>')
        + '</div>';
    }

    // 4. Assistente Caveira
    h += '<div class="caixa pa-card pa-caveira"><div class="linha">'
      + '<img src="img/logo-128.png" alt="" width="56" height="56">'
      + '<div><h2>Assistente Caveira</h2>'
      + '<p class="cinza peq">' + (eu.total
        ? 'Ilimitado no seu plano Total.'
        : status && typeof status.usosRestantes === 'number'
          ? (status.usosRestantes > 0
            ? 'Você tem ' + n1(status.usosRestantes, 'simulado grátis', 'simulados grátis') + ' restante' + (status.usosRestantes === 1 ? '' : 's') + '.'
            : 'Seus simulados grátis acabaram — no Total é ilimitado.')
          : '2 simulados grátis por conta. No Total, ilimitado.')
      + '</p></div></div>'
      + '<a class="bt forte" href="#assistente">Gerar simulado</a></div>';

    // 5. Contagem regressiva da prova
    var prova = proximaProva(S.concursos, eu, ctx.hoje, ctx.aberto);
    if (prova) {
      var bloqueado = prova.aberto && !eu.total;
      h += '<div class="caixa pa-card"><h2>' + (prova.meu ? 'Sua próxima prova' : 'Prova chegando') + '</h2>'
        + '<p class="pa-numero">' + (prova.dias <= 0 ? 'É hoje!' : prova.dias === 1 ? 'Falta 1 dia' : 'Faltam ' + prova.dias + ' dias') + '</p>'
        + '<p><b>' + esc(prova.concurso.nome) + '</b></p>'
        + '<p class="cinza peq">Prova em ' + dataBR(prova.concurso.prova) + '</p>'
        + (bloqueado
          ? '<p class="cinza peq">' + ic('cadeado', 16) + ' A trilha deste edital é do plano Total.</p>'
            + '<a class="bt sol" href="#planos">Estudar pra essa prova no Total</a>'
          : '<a class="bt" href="#concurso-' + esc(prova.concurso.id) + '">Abrir edital</a>')
        + '</div>';
    }

    // 6. Desempenho
    h += '<div class="caixa pa-card"><h2>Seu desempenho</h2>';
    if (painel && painel.total > 0) {
      var fraca = ctx.metodoResumo ? null : materiaFraca(painel);
      h += '<p class="pa-numero">' + pc(painel.certas, painel.total) + '%<span class="cinza"> de acertos</span></p>'
        + '<p class="cinza peq">' + n1(painel.total, 'questão resolvida', 'questões resolvidas')
        + ' · ' + painel.certas + ' certas · ' + painel.erradas + ' erradas</p>'
        + (fraca
          ? '<p>Matéria pra reforçar: <b>' + esc(fraca.materia) + '</b> '
            + '<span class="cinza peq">(' + pc(fraca.certas, fraca.total) + '% em ' + n1(fraca.total, 'questão', 'questões') + ')</span></p>'
            + '<div class="linha"><button class="sol" data-c="treinar" data-m="' + esc(fraca.materia) + '">Treinar ' + esc(fraca.materia) + '</button>'
            + '<a class="bt" href="#painel">Ver tudo</a></div>'
          : '<a class="bt" href="#painel">Ver desempenho completo</a>');
    } else {
      h += '<p class="cinza">Você ainda não respondeu nenhuma questão. A primeira é a mais importante — depois o site mostra onde você está forte e onde precisa reforçar.</p>'
        + '<a class="bt sol" href="#questoes">Responder a primeira questão</a>';
    }
    h += '</div>';

    // 7. Notícias em destaque (slider no lugar do card único, sem duplicar)
    var noticia = (S.noticias || [])[0];
    if (noticia) {
      h += '<div class="pa-card pa-noticia"><h2 class="pa-titulo-fora">Notícias em destaque</h2>'
        + (ctx.sliderNoticias ? ctx.sliderNoticias(S.noticias) : ctx.cartaoNoticia(noticia)) + '</div>';
    }

    h += '</section>';

    // 8. Questão do dia (a caixa de questões continua)
    if (ctx.questaoHTML) {
      h += '<section class="faixa clara"><div class="cabeca"><h2>Questão do dia</h2>'
        + '<a href="#questoes">Resolver mais</a></div>'
        + '<div class="caixa">' + ctx.questaoHTML + '</div></section>';
    }
    return h;
  }

  /* Busca os dados em paralelo; falha num bloco não derruba o painel. */
  function tela(ctx) {
    var pega = function (acao) {
      return Promise.resolve().then(function () { return ctx.api(acao); })
        .catch(function () { return null; });
    };
    return Promise.all([pega('painel'), pega('perfil'), pega('cadernos'), pega('assistenteStatus'),
      ctx.metodo ? pega('metodoResumo') : Promise.resolve(null)])
      .then(function (r) {
        ctx.painel = r[0]; ctx.perfil = r[1]; ctx.cadernos = r[2]; ctx.status = r[3];
        ctx.metodoResumo = r[4];
        return montar(ctx);
      });
  }

  var BizuPainel = { tela: tela, montar: montar, continuar: continuar, metaDoDia: metaDoDia, proximaProva: proximaProva, materiaFraca: materiaFraca };
  if (typeof window !== 'undefined') window.BizuPainel = BizuPainel;
  if (typeof module !== 'undefined' && module.exports) module.exports = BizuPainel;
})();
