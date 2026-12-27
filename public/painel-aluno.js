/* Painel do aluno: a home de quem já tem conta.
   Visitante continua vendo a home de vendas (app.js só chama isto logado).
   Dados reais, sem inventar: api('painel') traz total/certas/erradas,
   matérias, semana (14 dias), sequência e cota do dia; api('perfil') traz
   cursos seguidos e matérias em andamento; api('cadernos') os cadernos;
   api('assistenteStatus') os usos do Caveira. Ordem: Hoje -> Revisão
   (por curso/caderno/treino) -> Continuar -> Ponto fraco -> Simulado ->
   Caveira -> prova -> Progresso geral. Se alguma chamada falhar,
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

  // Curso principal do aluno (1º seguido): do contexto do servidor, do
  // perfil ou de S.eu.cursos + S.concursos. null = ainda não escolheu.
  function cursoPrincipalPainel(ctx) {
    var resumo = ctx.metodoResumo;
    if (resumo && resumo.contexto && resumo.contexto.cursoPrincipal) {
      var c = resumo.contexto.cursoPrincipal;
      return { id: c.id, nome: c.nome + (c.cargo ? ' — ' + c.cargo : '') };
    }
    var cursos = (ctx.perfil && ctx.perfil.cursos) || [];
    if (cursos.length) {
      return { id: cursos[0].id, nome: cursos[0].nome
        + (cursos[0].cargo ? ' — ' + cursos[0].cargo : '') };
    }
    var ids = (ctx.S && ctx.S.eu && ctx.S.eu.cursos) || [];
    var concursos = (ctx.S && ctx.S.concursos) || [];
    for (var i = 0; i < concursos.length; i++) {
      if (String(concursos[i].id) === String(ids[0])) {
        return { id: concursos[i].id, nome: concursos[i].nome
          + (concursos[i].cargo ? ' — ' + concursos[i].cargo : '') };
      }
    }
    return ids.length ? { id: ids[0], nome: ids[0] } : null;
  }

  /* Desempenho estilo QConcursos: período + círculo + dificuldade +
     disciplinas. Free: resumo; disciplinas são Total (servidor manda null). */
  var PERIODOS = [[1, 'Hoje'], [7, 'Últimos 7 dias'], [15, 'Últimos 15 dias'],
    [30, 'Últimos 30 dias'], [0, 'Desde o início']];
  var NIVEIS = { 1: 'Fácil', 2: 'Médio', 3: 'Difícil' };
  function desempenhoHTML(d, esc) {
    esc = esc || escPadrao;
    if (!d) return '<p class="cinza peq">Desempenho indisponível agora.</p>';
    var total = d.total || 0, certas = d.certas || 0, erradas = d.erradas || 0;
    var pct = pc(certas, total);
    var R = 52, C = 2 * Math.PI * R;
    var h = '<div class="pa-des-topo"><h2>Meu desempenho</h2>'
      + '<div class="pa-periodos" role="tablist" aria-label="Período">'
      + PERIODOS.map(function (p) {
          return '<button role="tab" aria-selected="' + (d.dias === p[0]) + '" data-c="periodoDesempenho" data-dias="' + p[0] + '">' + p[1] + '</button>';
        }).join('') + '</div></div>';
    if (!total) {
      return h + '<p class="cinza">Nenhuma questão resolvida neste período. '
        + '<a href="#questoes">Resolver agora</a> e seu gráfico nasce aqui.</p>';
    }
    h += '<div class="pa-des-grade"><div class="pa-des-circulo">'
      + '<svg viewBox="0 0 128 128" role="img" aria-label="' + total + ' questões resolvidas, ' + pct + '% de acerto">'
      + '<circle cx="64" cy="64" r="' + R + '" class="pa-anel-fundo"/>'
      + '<circle cx="64" cy="64" r="' + R + '" class="pa-anel-erros" stroke-dasharray="' + C + '" stroke-dashoffset="0"/>'
      + '<circle cx="64" cy="64" r="' + R + '" class="pa-anel-acertos" stroke-dasharray="' + (C * certas / total) + ' ' + C + '"/>'
      + '</svg><div class="pa-des-centro"><b>' + total.toLocaleString('pt-BR') + '</b>'
      + '<span>questões resolvidas</span></div></div>'
      + '<div class="pa-des-legenda"><span class="pa-leg-item"><i class="pa-ponto pa-acerto"></i>'
      + '<b>Acertos:</b> ' + certas.toLocaleString('pt-BR') + ' (' + pct + '%)</span>'
      + '<span class="pa-leg-item"><i class="pa-ponto pa-erro"></i>'
      + '<b>Erros:</b> ' + erradas.toLocaleString('pt-BR') + ' (' + pc(erradas, total) + '%)</span>'
      + '<b class="pa-des-pct">' + pct + '% de acerto</b></div>'
      + '<div class="pa-des-dificuldade"><h3>Dificuldade das questões resolvidas</h3>'
      + (d.dificuldade || []).map(function (x) {
          return '<div class="pa-barra-linha"><span>' + (NIVEIS[x.nivel] || x.nivel) + '</span>'
            + '<div class="pa-barra"><i style="width:' + pc(x.total, total) + '%"></i></div>'
            + '<b>' + pc(x.total, total) + '%</b>'
            + '<small class="cinza">' + x.total + ' · ' + pc(x.certas, x.total) + '% acerto</small></div>';
        }).join('') + '</div>';
    // Lateral escura: desempenho por disciplinas (Pro)
    h += '<aside class="pa-des-disciplinas"><h3>Desempenho por disciplinas</h3>';
    if (d.disciplinasBloqueadas || !d.disciplinas) {
      h += '<div class="pa-des-borrado" aria-hidden="true">'
        + [82, 64, 47, 71].map(function (v) {
            return '<div class="pa-disc"><span>Disciplina</span><b>' + v + '%</b>'
              + '<div class="pa-barra"><i style="width:' + v + '%"></i></div></div>';
          }).join('') + '</div>'
        + '<p>Seu desempenho por matéria está pronto — desbloqueie no Pro.</p>'
        + '<a class="bt sol pa-des-analisar" href="#planos">Desbloquear no Pro</a>';
    } else if (!d.disciplinas.length) {
      h += '<p>Suas disciplinas aparecem depois da primeira resposta.</p>';
    } else {
      var fraca = d.disciplinas[0];
      h += d.disciplinas.slice(0, 6).map(function (m) {
        var p = pc(m.certas, m.total);
        return '<div class="pa-disc"><span>' + esc(m.materia) + '</span><b>' + p + '%</b>'
          + '<div class="pa-barra"><i style="width:' + p + '%"></i></div>'
          + '<small>' + m.certas + '/' + m.total + '</small></div>';
      }).join('')
        + '<div class="pa-des-acoes">'
        + '<button class="sol" data-c="treinar" data-m="' + esc(fraca.materia) + '">Treinar ponto fraco</button>'
        + '<a class="bt pa-des-analisar" href="#painel">Analisar</a></div>';
    }
    return h + '</aside></div>';
  }

  /* Ordem do painel (sem embolar): saudação com o curso do aluno, depois
     Hoje (meta geral) -> Revisão (por curso/caderno/treino) -> Continuar
     -> Ponto fraco -> Simulado -> Caveira -> prova -> Progresso geral ->
     notícias -> questão do dia. Cada card diz o quê e de qual curso é. */
  function montar(ctx) {
    var S = ctx.S, eu = S.eu, esc = ctx.esc || escPadrao, ic = ctx.ic;
    var primeiro = String(eu.nome || '').trim().split(' ')[0] || 'guerreiro';
    var hora = new Date().getHours();
    var saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    var painel = ctx.painel, perfil = ctx.perfil, status = ctx.status;
    var curso = cursoPrincipalPainel(ctx);
    var metodo = ctx.metodo && ctx.metodoResumo ? ctx.metodo : null;

    var h = '';
    // QUADRO ÚNICO (27/12/2026): tudo do aluno num quadro só, como
    // SQ10/QConcursos — cabeçalho, números do dia, continuar em destaque
    // e linhas internas separadas por fio, sem cards espalhados.
    h += '<section class="faixa pa-faixa"><div class="pa-quadro">'
      + '<div class="pa-quadro-topo"><div class="pa-saudacao">'
      + ctx.avatar(eu.nome, eu.foto, 'grande', 'data-fp-eu')
      + '<div><h1>' + saudacao + ', ' + esc(primeiro) + '!</h1>'
      + '<p class="pa-sub">' + (curso
        ? 'Seu curso: <b>' + esc(curso.nome) + '</b> — bora estudar um pouco hoje?'
        : 'Você ainda não escolheu um curso. '
          + '<a class="pa-link-curso" href="#editais">Escolher meu curso</a> '
          + 'pra revisão e simulado serem do seu edital.')
      + '</p></div>'
      + '<span class="selo pa-selo">' + (eu.admin ? 'Admin' : eu.total ? 'Plano Pro' : 'Plano Grátis') + '</span>'
      + '</div></div>';

    // Faixa de números: visão geral num relance
    var resumoM = ctx.metodoResumo || {};
    var metaK = resumoM.meta || metaDoDia(painel, eu) || {};
    var feitasK = metaK.feitas || 0, alvoK = metaK.meta || 20;
    var seqK = metaK.sequencia || (painel && painel.sequencia) || 0;
    var revK = (resumoM.revisao && resumoM.revisao.vencidas) || 0;
    var pctK = painel && painel.total ? pc(painel.certas, painel.total) + '%' : '—';
    var kpi = function (valor, rotulo) {
      return '<div class="pa-kpi"><b>' + valor + '</b><span>' + rotulo + '</span></div>';
    };
    h += '<div class="pa-kpis" role="group" aria-label="Resumo do dia">'
      + kpi(feitasK + '<small>/' + alvoK + '</small>', 'questões hoje')
      + kpi(seqK ? '🔥 ' + seqK : '0', seqK === 1 ? 'dia seguido' : 'dias seguidos')
      + kpi(pctK, 'de acertos no geral')
      + kpi(revK, revK === 1 ? 'revisão vencida' : 'revisões vencidas')
      + '</div>';

    h += '<div class="pa-desempenho" id="pa-desempenho">'
      + desempenhoHTML(ctx.desempenho, esc) + '</div>';

    h += '<div class="pa-secoes">';

    // 2. Hoje: meta + sequência (geral, rotulado no card do método).
    // Sem o resumo do método, cai no card antigo, também rotulado geral.
    if (metodo) {
      h += metodo.cardHojeHTML(ctx.metodoResumo, ctx);
      // 3. Revisão por grupo: curso / caderno / simulado / treino livre
      h += metodo.cardRevisaoHTML(ctx.metodoResumo, ctx);
    } else {
      var meta = metaDoDia(painel, eu);
      if (meta) {
        h += '<div class="pa-linha"><h2>Hoje · meta geral</h2>'
          + '<p class="cinza peq">Conta tudo que você resolver hoje, de qualquer curso ou treino.</p>'
          + '<p class="pa-numero">' + meta.feitas + '<span class="cinza"> / ' + meta.meta + ' questões</span></p>'
          + '<div class="pista" role="img" aria-label="' + meta.feitas + ' de ' + meta.meta + ' questões hoje">'
          + '<i class="' + (meta.bateu ? 'v' : 'am') + '" style="width:' + Math.min(100, pc(meta.feitas, meta.meta)) + '%"></i></div>'
          + '<p class="cinza peq">' + (meta.bateu
            ? (eu.total ? 'Meta batida! Quem quer mais, resolve mais. 💀' : 'Você usou suas questões grátis de hoje. No Pro, sem limite.')
            : 'Faltam ' + n1(meta.meta - meta.feitas, 'questão', 'questões') + ' pra bater a meta.')
          + '</p>'
          + '<p class="pa-sequencia">' + (meta.sequencia
            ? '🔥 ' + n1(meta.sequencia, 'dia seguido', 'dias seguidos') + ' estudando (geral)'
            : 'Resolva 1 questão hoje pra começar sua sequência 🔥') + '</p>'
          + (meta.bateu && !eu.total ? '<a class="bt sol" href="#planos">Questões sem limite no Pro</a>' : '<a class="bt" href="#questoes">Resolver agora</a>')
          + '</div>';
      }
      h += '<div class="pa-linha"><h2>'
        + (curso ? 'Revisão do seu curso: ' + esc(curso.nome) : 'Revisão geral das erradas')
        + '</h2><p class="cinza peq">Questões que você errou, voltando na hora certa (1 → 3 → 7 dias), '
        + 'separadas por curso, caderno e treino livre.</p>'
        + '<a class="bt sol" href="#revisao">Abrir revisão</a></div>';
    }

    // 4. Continuar de onde parou, dizendo de onde é
    var cont = continuar(perfil, ctx.cadernos);
    var tituloContinuar = !cont ? 'Comece pelo seu curso'
      : cont.tipo === 'curso' ? 'Continuar no seu curso'
      : cont.tipo === 'caderno' ? 'Continuar seu caderno'
      : 'Continuar treino livre';
    h += '<div class="pa-linha pa-continuar"><h2>' + tituloContinuar + '</h2>';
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
      h += '<p><b>Caderno: ' + esc(cad.nome) + '</b></p>'
        + '<p class="cinza peq">' + feitasCad + ' de ' + n1(cad.total, 'questão', 'questões') + ' resolvidas</p>'
        + '<div class="pista"><i class="am" style="width:' + pc(feitasCad, cad.total) + '%"></i></div>'
        + '<div class="linha"><button class="sol" data-c="abrirCaderno" data-id="' + esc(cad.id) + '" data-n="' + esc(cad.nome) + '">Continuar caderno</button></div>';
    } else if (cont && cont.tipo === 'materia') {
      var m = cont.materia;
      h += '<p><b>' + esc(m.materia) + '</b> <span class="cinza peq">(treino livre, fora de um curso)</span></p>'
        + '<p class="cinza peq">' + m.feitas + ' de ' + m.questoes + ' questões</p>'
        + '<div class="pista"><i class="am" style="width:' + pc(m.feitas, m.questoes) + '%"></i></div>'
        + '<div class="linha"><button class="sol" data-c="treinar" data-m="' + esc(m.materia) + '">Continuar questões</button></div>';
    } else {
      h += '<p class="cinza">Escolha um curso e comece sua trilha — a revisão '
        + 'e o simulado passam a ser do seu edital, e o progresso fica guardado aqui.</p>'
        + '<div class="linha"><a class="bt sol" href="#editais">Escolher meu curso</a>'
        + '<a class="bt" href="#questoes">Treino livre de questões</a></div>';
    }
    h += '</div>';

    // 5. Ponto fraco (do curso primeiro) e 6. Simulado (do curso)
    if (metodo) {
      h += metodo.cardFracoHTML(ctx.metodoResumo, ctx);
      h += metodo.cardSimuladoHTML(ctx.metodoResumo, ctx);
    }

    // 7. Assistente Caveira (simulado montado por IA — diferente do cronometrado)
    h += '<div class="pa-linha pa-caveira"><div class="linha">'
      + '<img src="img/logo-128.png" alt="" width="56" height="56">'
      + '<div><h2>Assistente Caveira</h2>'
      + '<p class="cinza peq">Simulado montado por IA, do jeito que você pedir'
      + (curso ? ' — pode pedir nas matérias do seu curso (' + esc(curso.nome) + ')' : '')
      + '. ' + (eu.total
        ? 'Ilimitado no seu plano Pro.'
        : status && typeof status.usosRestantes === 'number'
          ? (status.usosRestantes > 0
            ? 'Você tem ' + n1(status.usosRestantes, 'simulado grátis', 'simulados grátis') + ' restante' + (status.usosRestantes === 1 ? '' : 's') + '.'
            : 'Seus simulados grátis acabaram — no Pro é ilimitado.')
          : '2 simulados grátis por conta. No Pro, ilimitado.')
      + '</p></div></div>'
      + '<a class="bt forte" href="#assistente">Gerar simulado com o Caveira</a></div>';

    // 8. Contagem regressiva da prova
    var prova = proximaProva(S.concursos, eu, ctx.hoje, ctx.aberto);
    if (prova) {
      var bloqueado = prova.aberto && !eu.total;
      h += '<div class="pa-linha"><h2>' + (prova.meu ? 'Sua próxima prova' : 'Prova chegando') + '</h2>'
        + '<p class="pa-numero">' + (prova.dias <= 0 ? 'É hoje!' : prova.dias === 1 ? 'Falta 1 dia' : 'Faltam ' + prova.dias + ' dias') + '</p>'
        + '<p><b>' + esc(prova.concurso.nome) + '</b></p>'
        + '<p class="cinza peq">Prova em ' + dataBR(prova.concurso.prova) + '</p>'
        + (bloqueado
          ? '<p class="cinza peq">' + ic('cadeado', 16) + ' A trilha deste edital é do plano Pro.</p>'
            + '<a class="bt sol" href="#planos">Estudar pra essa prova no Pro</a>'
          : '<a class="bt" href="#concurso-' + esc(prova.concurso.id) + '">Abrir edital</a>')
        + '</div>';
    }

    h += '</div>'; // fecha .pa-secoes

    // Atalhos rápidos, no pé do quadro
    h += '<nav class="pa-atalhos" aria-label="Atalhos">'
      + '<a href="#questoes">Questões</a>'
      + '<a href="#simulados">Meus simulados</a>'
      + '<a href="#revisao">Revisão</a>'
      + '<a href="#assistente">Assistente Caveira</a>'
      + '<a href="#editais">Editais</a>'
      + '<a href="#aulas">Aulas</a>'
      + '<a href="#painel">Meu progresso</a>'
      + '</nav></div></section>'; // fecha quadro

    // 10. Notícias em destaque (slider, sem duplicar) — conteúdo, fora do quadro
    var noticia = (S.noticias || [])[0];
    if (noticia) {
      h += '<section class="faixa junto"><div class="pa-noticia"><h2 class="pa-titulo-fora">Notícias em destaque</h2>'
        + (ctx.sliderNoticias ? ctx.sliderNoticias(S.noticias) : ctx.cartaoNoticia(noticia)) + '</div></section>';
    }

    // 11. Questão do dia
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
    var pega2 = function (acao, corpo) {
      return Promise.resolve().then(function () { return ctx.api(acao, corpo); })
        .catch(function () { return null; });
    };
    return Promise.all([pega('painel'), pega('perfil'), pega('cadernos'), pega('assistenteStatus'),
      ctx.metodo ? pega('metodoResumo') : Promise.resolve(null), pega2('desempenho', { dias: 30 })])
      .then(function (r) {
        ctx.painel = r[0]; ctx.perfil = r[1]; ctx.cadernos = r[2]; ctx.status = r[3];
        ctx.metodoResumo = r[4]; ctx.desempenho = r[5];
        return montar(ctx);
      });
  }

  var BizuPainel = { tela: tela, montar: montar, continuar: continuar, metaDoDia: metaDoDia, proximaProva: proximaProva, materiaFraca: materiaFraca, cursoPrincipalPainel: cursoPrincipalPainel, desempenhoHTML: desempenhoHTML };
  if (typeof window !== 'undefined') window.BizuPainel = BizuPainel;
  if (typeof module !== 'undefined' && module.exports) module.exports = BizuPainel;
})();
