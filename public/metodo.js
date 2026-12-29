/* MÉTODO BIZU MILITAR (front): meta do dia + sequência, mapa de progresso
   por matéria/tópico, revisão espaçada das erradas (1 → 3 → 7 dias) e
   simulado cronometrado com nota. Tudo rotulado por curso/origem
   (migration-painel-por-curso.sql): revisão em grupos curso/caderno/
   simulado/treino livre, meta geral, ponto fraco do curso primeiro.
   Rebalanceamento Free x Total: ponto fraco/mapa/estatísticas, revisão
   agrupada, meta ajustável e revisão comentada do simulado são do
   Total; free vê vitrine com cadeado (dado pago nem vem no JSON). O servidor (RPCs metodo_*, revisao_fila,
   simulado_*) é quem manda: plano, cota, gabarito e nota vêm dele — aqui
   nada de premium é inventado nem liberado na tela.

   Integração (app.js passa o contexto): { S, api, esc, ic, n1, avisar,
   estudar, ir } — S.eu {total, admin, nome}, S.concursos, S.materias.
   Botões próprios usam data-metodo="acao" (data-c é do app.js); só o
   "treinar tópico" usa data-c="treinar" data-m data-s, que já existe.
   Sem <form>: o submit global do app interceptaria. Selects/inputs usam
   data-metodo-change. A delegação é registrada uma vez e lê o ctx da
   última tela/cards (window.BizuMetodo._ctx).

   Respostas do simulado: cada toque salva no aparelho (localStorage
   "bizu-simulado-<id>") e no servidor (simuladoSalvar, debounce 800ms).
   Ao retomar, mescla os dois e o SERVIDOR vence em conflito — o backup
   local só cobre o que ainda não subiu (ex.: caiu a internet no toque). */
(function () {
  'use strict';

  /* ---------- helpers puros (testáveis no node) ---------- */

  var escPadrao = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var pc = function (a, b) { return b ? Math.round(a / b * 100) : 0; };
  var n1Padrao = function (n, s, p) { return Number(n || 0).toLocaleString('pt-BR') + ' ' + (n === 1 ? s : p); };
  var LETRAS = 'ABCDEFGHIJ';
  var NIVEL = ['', 'Fácil', 'Média', 'Difícil'];
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };

  // 0 -> "0:00", 65 -> "1:05", 3661 -> "1:01:01" (cronômetro)
  function formatarTempo(seg) {
    seg = Math.max(0, Math.floor(Number(seg) || 0));
    var h = Math.floor(seg / 3600), m = Math.floor(seg % 3600 / 60), s = seg % 60;
    return h ? h + ':' + pad2(m) + ':' + pad2(s) : m + ':' + pad2(s);
  }
  // 2700 -> "45 min", 3600 -> "1h", 5400 -> "1h30" (rótulo de opção)
  function rotuloTempo(seg) {
    var min = Math.round((Number(seg) || 0) / 60);
    if (min < 60) return min + ' min';
    var h = Math.floor(min / 60), r = min % 60;
    return r ? h + 'h' + pad2(r) : h + 'h';
  }
  // ritmo por questão: 1min30 (prova), 2min (padrão), 2min30 (folga)
  function temposPara(qtd) {
    qtd = Number(qtd) || 0;
    return qtd > 0 ? [qtd * 90, qtd * 120, qtd * 150] : [];
  }
  // "2026-12-30T..." ou "2026-12-30" -> "30/12" (sem deslocar fuso)
  function dataCurta(v) {
    if (!v) return '';
    var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[3] + '/' + m[2];
    var d = new Date(v);
    return isNaN(d) ? '' : pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1);
  }
  function dataBR(v) {
    if (!v) return '';
    var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[3] + '/' + m[2] + '/' + m[1];
    var d = new Date(v);
    return isNaN(d) ? '' : d.toLocaleDateString('pt-BR');
  }
  // minutos que faltam até um instante ISO (ceil: "faltam 12 min")
  function minutosRestantes(ateISO, agora) {
    var fim = Date.parse(ateISO || '');
    if (isNaN(fim)) return null;
    return Math.max(0, Math.ceil((fim - (agora || Date.now())) / 60000));
  }
  function segundosRestantes(ateISO, agora) {
    var fim = Date.parse(ateISO || '');
    if (isNaN(fim)) return null;
    return Math.max(0, Math.ceil((fim - (agora || Date.now())) / 1000));
  }
  // nota 0–10 com vírgula: 7.5 -> "7,5", 8 -> "8,0"
  function notaBR(nota) {
    var n = Number(nota);
    if (nota == null || isNaN(n)) return '—';
    return n.toFixed(1).replace('.', ',');
  }
  // texto de compartilhar montado dos campos (o servidor manda o dele em
  // textoCompartilhar; este é o reserva e o helper testável)
  function textoNota(r) {
    r = r || {};
    var titulo = r.titulo || 'Simulado Bizu Militar';
    var respondidas = r.respondidas != null ? r.respondidas : (r.certas || 0) + (r.erradas || 0);
    var percentual = r.percentual != null ? r.percentual : pc(r.certas || 0, respondidas);
    return '💀 Fiz ' + (r.certas || 0) + '/' + (r.total || 0) + ' no simulado "' + titulo
      + '" do Bizu Militar — nota ' + notaBR(r.nota) + ' (' + percentual + '% de acertos)! '
      + 'Bora treinar também?';
  }
  function opcoesMeta(total) { return total ? [10, 20, 30, 50, 80, 100] : [10, 20, 30]; }
  function percentualDe(item) {
    if (!item) return 0;
    if (item.percentual != null) return Math.round(Number(item.percentual) || 0);
    return pc(item.certas || 0, item.feitas || (item.certas || 0) + (item.erradas || 0));
  }
  // respostasSalvas pode vir como mapa {questaoId: alt}, lista ou contagem
  function contarRespostas(v) {
    if (v == null) return 0;
    if (typeof v === 'number') return v;
    if (Array.isArray(v)) return v.length;
    return Object.keys(v).filter(function (k) { return v[k] != null; }).length;
  }
  function normalizarRespostas(v) {
    var saida = {};
    if (!v || typeof v !== 'object' || Array.isArray(v)) return saida;
    Object.keys(v).forEach(function (k) {
      var alt = Number(v[k]);
      if (v[k] != null && !isNaN(alt)) saida[k] = alt;
    });
    return saida;
  }
  // mescla backup local + servidor; em conflito, o servidor vence
  function mesclarRespostas(local, servidor) {
    var saida = normalizarRespostas(local);
    var srv = normalizarRespostas(servidor);
    Object.keys(srv).forEach(function (k) { saida[k] = srv[k]; });
    return saida;
  }
  // tópicos agrupados por matéria (ordem do servidor; dentro, pior % antes)
  function agruparTopicos(topicos) {
    var ordem = [], mapa = {};
    (topicos || []).forEach(function (t) {
      if (!t || !t.materia) return;
      if (!mapa[t.materia]) { mapa[t.materia] = []; ordem.push(t.materia); }
      mapa[t.materia].push(t);
    });
    return ordem.map(function (materia) {
      return {
        materia: materia,
        topicos: mapa[materia].slice().sort(function (a, b) {
          return percentualDe(a) - percentualDe(b) || (b.feitas || 0) - (a.feitas || 0);
        }),
      };
    });
  }
  /* ----- contexto de curso / grupos de revisão (puros) ----- */

  // Curso principal: o primeiro seguido. Fonte preferida é o contexto do
  // servidor (metodo_resumo.contexto); sem ele (migration nova ainda não
  // rodada), monta de S.eu.cursos + S.concursos, que o inicio já traz.
  function cursosDoAluno(resumo, ctx) {
    var doServidor = resumo && resumo.contexto && resumo.contexto.cursos;
    if (Array.isArray(doServidor)) return doServidor;
    var eu = ctx && ctx.S && ctx.S.eu;
    var concursos = (ctx && ctx.S && ctx.S.concursos) || [];
    return ((eu && eu.cursos) || []).map(function (id) {
      var c = null;
      for (var i = 0; i < concursos.length; i++) {
        if (String(concursos[i].id) === String(id)) { c = concursos[i]; break; }
      }
      return c ? {
        id: c.id, nome: c.nome || c.id, cargo: c.cargo || '',
        materias: c.materias || [], bloqueado: !!c.bloqueado,
      } : { id: id, nome: id, cargo: '', materias: [], bloqueado: false };
    });
  }
  function cursoPrincipal(resumo, ctx) {
    var cursos = cursosDoAluno(resumo, ctx);
    return cursos.length ? cursos[0] : null;
  }
  function nomeCurso(curso) {
    if (!curso) return '';
    return curso.nome + (curso.cargo ? ' — ' + curso.cargo : '');
  }
  var PRIO_GRUPO = { curso: 1, caderno: 2, simulado: 3, livre: 4 };
  // Grupos da revisão já vêm do servidor particionados (cada questão num
  // grupo só). Sem grupos no resumo (servidor antigo), devolve [] e a tela
  // cai no card único rotulado como geral — nunca finge um grupo.
  function gruposRevisao(resumo) {
    var grupos = resumo && resumo.revisao && resumo.revisao.grupos;
    if (!Array.isArray(grupos)) return [];
    return grupos.filter(function (g) { return g && g.chave && g.rotulo; })
      .slice().sort(function (a, b) {
        return (PRIO_GRUPO[a.tipo] || 9) - (PRIO_GRUPO[b.tipo] || 9)
          || (b.vencidas || 0) - (a.vencidas || 0);
      });
  }
  function grupoPorChave(resumo, chave) {
    var grupos = gruposRevisao(resumo);
    for (var i = 0; i < grupos.length; i++) {
      if (grupos[i].chave === chave) return grupos[i];
    }
    return null;
  }
  // Pedido da sessão de revisão: sempre de um grupo nomeado.
  function pedidoRevisao(grupo, sessaoMax) {
    return {
      limite: sessaoMax || (grupo && grupo.vencidas) || 20,
      grupo: grupo ? grupo.chave : null,
      titulo: grupo ? grupo.rotulo : 'Revisão geral das erradas',
    };
  }

  function letraAlt(q, i) { return q && q.tipo === 'CE' ? 'CE'[i] || '' : LETRAS[i] || ''; }
  function alternativasDe(q) {
    var alts = (q && q.alternativas) || [];
    if (q && q.tipo === 'CE' && alts.length < 2) return ['Certo', 'Errado'];
    return alts;
  }
  // "B) texto" a partir do índice; null -> "em branco"
  function textoAlt(q, idx) {
    if (idx == null || idx === '') return 'em branco';
    var i = Number(idx);
    if (isNaN(i)) return String(idx);
    var texto = alternativasDe(q)[i];
    var letra = letraAlt(q, i);
    return (letra ? letra + ') ' : '') + (texto != null && texto !== '' ? texto : (q && q.tipo === 'CE' ? ['Certo', 'Errado'][i] || '' : ''));
  }

  /* ---------- contexto / estado ---------- */

  var CTX = null;
  var SIM = {
    fase: 'montar', // 'montar' | 'prova' | 'resultado'
    status: null, aberto: null, resultado: null,
    pos: 0, respostas: {}, erro: '', erroCodigo: '',
    confirmAbandonar: false, confirmEntregar: false,
    ocupado: false, entregando: false, avisoSalvarMostrado: false,
    pedido: { fonte: 'geral', concursoId: '', materias: [], quantidade: 20, tempoSeg: 2400,
      formato: 'treino', redacao: false, redacaoTema: 0, distribuicao: {}, distEditada: false },
    aba: 'disponiveis', redacaoTexto: '',
  };
  var REV = { erro: '', erroCodigo: '', sessaoMax: 0, vencidas: 0, resumo: null, topicos: null };
  var pedidoSimuladoInicializado = false;

  function guardarCtx(ctx) {
    if (ctx) CTX = ctx;
    if (typeof window !== 'undefined' && window.BizuMetodo) window.BizuMetodo._ctx = CTX;
    return CTX;
  }
  function escDe(ctx) { return (ctx && ctx.esc) || escPadrao; }
  function n1De(ctx) { return (ctx && ctx.n1) || n1Padrao; }
  function temProCtx(ctx) {
    var eu = (ctx && ctx.S && ctx.S.eu) || (CTX && CTX.S && CTX.S.eu);
    return !!(eu && (eu.total || eu.admin));
  }
  function ehTotal(resumo, ctx) {
    if (temProCtx(ctx)) return true; // admin/Pro nunca vê upsell, mesmo se o resumo vier velho
    if (resumo && typeof resumo.total === 'boolean') return resumo.total;
    return false;
  }
  function avisar(msg) { if (CTX && CTX.avisar) CTX.avisar(msg); }
  function classeBarra(pct) { return pct >= 70 ? 'v' : pct >= 40 ? 'am' : 'x'; }
  function barraHTML(pct, rotulo) {
    pct = Math.max(0, Math.min(100, Math.round(pct || 0)));
    return '<div class="pista met-pista" role="img" aria-label="' + escPadrao(rotulo || (pct + '%')) + '">'
      + '<i class="' + classeBarra(pct) + '" style="width:' + pct + '%"></i></div>';
  }
  // Busca ao vivo em lista longa (busca-lista.js, carregado antes no
  // index); sem o script, a tela sai como antes, sem campo.
  function campoBusca(o) {
    return (typeof window !== 'undefined' && window.BizuBusca && window.BizuBusca.campo)
      ? window.BizuBusca.campo(o) : '';
  }
  function erroHTML(erro, codigo) {
    if (!erro) return '';
    var cta = ((codigo === 'plano' || codigo === 'limite') && !temProCtx(null))
      ? ' <a href="#planos"><b>Conhecer o plano Pro</b></a>' : '';
    return '<p class="erro" role="alert">' + escPadrao(erro) + cta + '</p>';
  }
  function conviteVisitante(titulo, texto) {
    return '<section class="faixa"><div class="vazio"><h2>' + escPadrao(titulo) + '</h2>'
      + '<p class="cinza">' + escPadrao(texto) + '</p>'
      + '<div class="linha"><a class="bt sol" href="#cadastro">Criar conta grátis</a>'
      + '<a class="bt" href="#entrar">Já tenho conta</a></div></div></section>';
  }

  /* ---------- 1) cards do painel do aluno ---------- */

  function cardHoje(resumo, ctx) {
    var esc = escDe(ctx), n1 = n1De(ctx), total = ehTotal(resumo, ctx);
    var meta = resumo.meta || {};
    var feitas = meta.feitas || 0, alvo = meta.meta || 20, bateu = !!meta.bateu || feitas >= alvo;
    var opcoes = opcoesMeta(total).slice();
    if (opcoes.indexOf(alvo) < 0) { opcoes.push(alvo); opcoes.sort(function (a, b) { return a - b; }); }
    var principal = cursoPrincipal(resumo, ctx);
    var h = '<article class="met-card"><p class="met-etiqueta">Hoje · meta geral</p>'
      + '<p class="peq cinza">Conta tudo que você resolver hoje'
      + (principal ? ' — do seu curso (' + esc(nomeCurso(principal)) + '), de caderno ou treino livre.'
        : ', de qualquer matéria, caderno ou treino livre.') + '</p>'
      + '<p class="met-numero">' + feitas + '<span class="cinza"> / ' + alvo + ' questões</span></p>'
      + barraHTML(pc(feitas, alvo), feitas + ' de ' + alvo + ' questões hoje')
      + '<p class="peq cinza">' + (bateu
        ? 'Meta batida! Quem quer mais, resolve mais. 💀'
        : 'Faltam ' + n1(alvo - feitas, 'questão', 'questões') + ' pra bater a meta de hoje.') + '</p>'
      + '<p class="met-sequencia">' + (meta.sequencia
        ? '🔥 ' + n1(meta.sequencia, 'dia seguido', 'dias seguidos') + ' estudando (geral)'
        : 'Resolva 1 questão hoje pra começar sua sequência 🔥') + '</p>'
      + (principal && typeof meta.feitasNoCursoPrincipal === 'number'
        ? '<p class="peq cinza">Dessas, <b>' + meta.feitasNoCursoPrincipal
          + '</b> foram das matérias do seu curso: ' + esc(nomeCurso(principal)) + '.</p>'
        : '');
    if (meta.cota && !total) {
      h += '<p class="peq cinza">Plano grátis: ' + (meta.cota.usadas || 0) + ' de ' + (meta.cota.limite || alvo)
        + ' questões da cota de hoje usadas. <a class="met-link" href="#planos">Sem limite no Pro</a></p>';
    }
    if (total) {
      h += '<div class="linha met-ajustar"><label class="met-rotulo">Ajustar meta'
        + '<select class="met-select" data-metodo-change="meta" aria-label="Meta diária de questões">'
        + opcoes.map(function (n) {
          return '<option value="' + n + '"' + (n === alvo ? ' selected' : '') + '>' + n + ' por dia</option>';
        }).join('')
        + '</select></label>'
        + '<button type="button" class="sol" data-metodo="salvarMeta">Salvar</button></div>';
    } else {
      h += '<p class="peq cinza">🔒 Meta fixa de ' + alvo + ' por dia no grátis. '
        + 'No <a class="met-link" href="#planos">Pro</a> você ajusta sua meta e vê seu histórico completo.</p>';
    }
    h += '</article>';
    return h;
  }

  // Vitrine do ponto fraco pro free: barras borradas SEM dado real
  // (matéria/tópico/% nem vêm do servidor). Só o gancho + CTA.
  function teaserFracoHTML(temPontoFraco) {
    return '<article class="met-card met-travado"><p class="met-etiqueta">🔒 Seu ponto fraco · Plano Pro</p>'
      + '<h3 class="met-titulo">' + (temPontoFraco
        ? 'Seu ponto fraco está pronto — desbloqueie no Pro'
        : 'Descubra seu ponto fraco no Pro') + '</h3>'
      + '<div class="met-borrado" aria-hidden="true">'
      + '<p class="met-numero">••%<span class="cinza"> de acertos</span></p>'
      + barraHTML(35, '') + barraHTML(55, '') + barraHTML(75, '')
      + '</div>'
      + '<p class="cinza">O método já sabe em qual matéria e tópico você mais erra. '
      + 'No Pro você vê o ponto fraco, o mapa completo por tópico e treina direto nele — '
      + 'é onde cada questão vale mais ponto na prova.</p>'
      + '<div class="linha"><a class="bt sol" href="#planos">Desbloquear meu ponto fraco</a></div></article>';
  }

  function cardFraco(resumo, ctx) {
    var esc = escDe(ctx), n1 = n1De(ctx), total = ehTotal(resumo, ctx);
    if (!total) {
      return teaserFracoHTML(!!(resumo.progresso && resumo.progresso.temPontoFraco));
    }
    var fraco = (resumo.progresso && resumo.progresso.fraco) || null;
    var principalFraco = cursoPrincipal(resumo, ctx);
    var noCurso = !!(fraco && fraco.contexto === 'curso');
    var h = '<article class="met-card"><p class="met-etiqueta">'
      + (noCurso ? 'Ponto fraco no seu curso' : 'Seu ponto fraco (geral)') + '</p>'
      + '<p class="peq cinza">' + (noCurso
        ? 'Dentro das matérias do seu curso: <b>' + esc(fraco.cursoNome || nomeCurso(principalFraco)) + '</b>.'
        : principalFraco
          ? 'Ainda sem respostas suficientes nas matérias de <b>' + esc(nomeCurso(principalFraco))
            + '</b> — por enquanto, este é o ponto fraco geral.'
          : 'Sem curso escolhido, o ponto fraco é geral. Escolha um curso pra ele ser do seu edital.')
      + '</p>';
    if (fraco && (fraco.assunto || fraco.materia)) {
      var pct = percentualDe(fraco);
      var ehTopico = fraco.tipo === 'topico' && fraco.assunto;
      h += '<h3 class="met-titulo">' + esc(ehTopico ? fraco.assunto : fraco.materia) + '</h3>'
        + (ehTopico && fraco.materia ? '<p class="peq cinza">' + esc(fraco.materia) + '</p>' : '')
        + '<p class="met-numero">' + pct + '%<span class="cinza"> de acertos</span></p>'
        + barraHTML(pct, pct + '% de acertos em ' + (ehTopico ? fraco.assunto : fraco.materia))
        + '<p class="peq cinza">' + n1(fraco.feitas || 0, 'questão respondida', 'questões respondidas')
        + ' · ' + (fraco.certas || 0) + ' certas · ' + (fraco.erradas || 0) + ' erradas. '
        + 'É aqui que cada questão vale mais.</p>'
        + '<div class="linha"><button type="button" class="sol" data-c="treinar" data-m="' + esc(fraco.materia) + '"'
        + (ehTopico ? ' data-s="' + esc(fraco.assunto) + '"' : '') + '>'
        + (ehTopico ? 'Treinar só esse tópico' : 'Treinar essa matéria') + '</button>'
        + '<a class="met-link" href="#painel">Ver meu mapa</a></div>';
    } else {
      h += '<h3 class="met-titulo">Ainda sem mapa</h3>'
        + '<p class="cinza">Responda algumas questões e o método aponta seu ponto fraco — '
        + 'o tópico onde treinar rende mais ponto na prova.</p>'
        + '<div class="linha"><a class="bt sol" href="#questoes">Responder questões</a>'
        + '<a class="met-link" href="#painel">Ver meu mapa</a></div>';
    }
    return h + '</article>';
  }

  // Linha de um grupo da revisão: rótulo diz de onde é, botão revisa só ele.
  function linhaGrupoRevisao(grupo, ctx, sessaoMax) {
    var esc = escDe(ctx), n1 = n1De(ctx);
    var h = '<div class="met-grupo-rev"><div class="met-grupo-topo">'
      + '<b>' + esc(grupo.rotulo) + '</b>'
      + (grupo.vencidas > 0
        ? '<span class="met-grupo-qtd">' + n1(grupo.vencidas, 'vencida', 'vencidas') + '</span>'
        : '<span class="peq cinza">em dia 💀</span>')
      + '</div>'
      + (grupo.descricao ? '<p class="peq cinza">' + esc(grupo.descricao) + '</p>' : '');
    if (grupo.vencidas > 0) {
      h += '<div class="linha"><button type="button" class="sol" data-metodo="comecarRevisao"'
        + ' data-grupo="' + esc(grupo.chave) + '" data-rotulo="' + esc(grupo.rotulo) + '">'
        + 'Revisar ' + (grupo.tipo === 'curso' ? 'meu curso'
          : grupo.tipo === 'caderno' ? 'este caderno'
          : grupo.tipo === 'simulado' ? 'este simulado' : 'treino livre')
        + (sessaoMax && grupo.vencidas > sessaoMax ? ' (até ' + sessaoMax + ' agora)' : '')
        + '</button></div>';
    } else if (grupo.proxima) {
      h += '<p class="peq cinza">Próxima revisão deste grupo em <b>'
        + dataCurta(grupo.proxima) + '</b>.</p>';
    }
    if (grupo.bloqueadasPremium > 0 && !temProCtx(ctx)) {
      h += '<p class="peq cinza">🔒 ' + n1(grupo.bloqueadasPremium, 'questão premium', 'questões premium')
        + ' deste grupo só revisa no <a class="met-link" href="#planos">Pro</a>.</p>';
    }
    return h + '</div>';
  }

  function conviteEscolherCurso(ctx) {
    return '<div class="met-grupo-rev"><b>Você ainda não escolheu um curso</b>'
      + '<p class="peq cinza">Escolha seu curso (PRF, Bombeiros, CFO…) e a revisão, '
      + 'o ponto fraco e o simulado passam a ser do seu edital — sem mistura.</p>'
      + '<div class="linha"><a class="bt sol" href="#editais">Escolher meu curso</a></div></div>';
  }

  function cardRevisao(resumo, ctx) {
    var esc = escDe(ctx), n1 = n1De(ctx), total = ehTotal(resumo, ctx);
    var rev = resumo.revisao || {};
    if (!total) {
      // Free: revisão geral, até 5/dia. Agrupar por curso/caderno = Total.
      var restantes = typeof rev.restantesHoje === 'number' ? rev.restantesHoje : 5;
      var hf = '<article class="met-card"><p class="met-etiqueta">Revisão das erradas · grátis</p>'
        + '<h3 class="met-titulo">Revisão geral das erradas</h3>'
        + '<p class="peq cinza">Suas erradas voltam em 1 → 3 → 7 dias. No grátis são '
        + '<b>até 5 por dia</b>, misturadas; no Pro a fila é completa e separada '
        + 'por curso, caderno e simulado.</p>';
      if (rev.vencidas > 0 && restantes > 0) {
        hf += '<p><b>' + n1(rev.vencidas, 'questão vencida', 'questões vencidas') + '</b> esperando'
          + ' · hoje você ainda revisa <b>' + restantes + '</b>.</p>'
          + '<div class="linha"><button type="button" class="sol" data-metodo="comecarRevisao"'
          + ' data-rotulo="Revisão geral das erradas">Revisar até ' + Math.min(5, restantes, rev.vencidas)
          + ' agora</button><a class="met-link" href="#planos">Fila completa no Pro</a></div>';
      } else if (rev.vencidas > 0) {
        hf += '<p class="cinza">Você já revisou as 5 grátis de hoje 💀 '
          + n1(rev.vencidas, 'questão continua', 'questões continuam') + ' na fila pra amanhã.</p>'
          + '<div class="linha"><a class="bt sol" href="#planos">Revisar tudo no Pro</a></div>';
      } else {
        hf += '<p class="cinza">Você está em dia 💀'
          + (rev.proxima ? ' Próxima revisão em <b>' + dataCurta(rev.proxima) + '</b>.' : ' Nenhuma errada na fila.')
          + '</p>';
      }
      if (rev.bloqueadasPremium > 0) {
        hf += '<p class="peq cinza">🔒 ' + n1(rev.bloqueadasPremium, 'questão premium', 'questões premium')
          + ' da fila só revisa no <a class="met-link" href="#planos">Pro</a>.</p>';
      }
      return hf + '<div class="linha"><a class="met-link" href="#revisao">Abrir a tela de revisão</a></div></article>';
    }
    var principal = cursoPrincipal(resumo, ctx);
    var grupos = gruposRevisao(resumo);
    var h = '<article class="met-card"><p class="met-etiqueta">Revisão das erradas</p>'
      + '<h3 class="met-titulo">'
      + (principal ? 'Revisão do seu curso: ' + esc(nomeCurso(principal))
        : 'Revisão geral das erradas') + '</h3>'
      + '<p class="peq cinza">Cada grupo é uma sessão separada — você sempre sabe '
      + 'de qual curso, caderno ou treino está revisando.</p>';
    if (!principal) h += conviteEscolherCurso(ctx);
    if (grupos.length) {
      if (grupos.length >= 5) {
        h += campoBusca({ alvo: '#met-revisao-grupos-card',
          rotulo: 'Pesquisar grupo de revisão',
          placeholder: 'Ex.: CFO, caderno, simulado',
          singular: 'grupo', plural: 'grupos', item: '.met-grupo-rev' });
      }
      h += '<div class="pilha" id="met-revisao-grupos-card">' + grupos.map(function (g) {
        return linhaGrupoRevisao(g, ctx, rev.sessaoMax);
      }).join('') + '</div>';
    } else if (rev.vencidas > 0) {
      // servidor antigo, sem grupos: sessão única rotulada como geral
      h += '<p><b>' + n1(rev.vencidas, 'questão vencida', 'questões vencidas')
        + '</b> na revisão geral de hoje.</p>'
        + '<div class="linha"><button type="button" class="sol" data-metodo="comecarRevisao"'
        + ' data-rotulo="Revisão geral das erradas">Revisar agora</button></div>';
    } else {
      h += '<p class="cinza">Você está em dia 💀'
        + (rev.proxima ? ' Próxima revisão em <b>' + dataCurta(rev.proxima) + '</b>.' : ' Nenhuma errada na fila.')
        + '</p>';
    }
    h += '<div class="linha"><a class="met-link" href="#revisao">Abrir a tela de revisão</a></div>';
    return h + '</article>';
  }

  function cardSimulado(resumo, ctx) {
    var esc = escDe(ctx), n1 = n1De(ctx);
    var sim = resumo.simulado || {};
    var principal = cursoPrincipal(resumo, ctx);
    var h = '<article class="met-card"><p class="met-etiqueta">Simulado cronometrado</p>'
      + '<h3 class="met-titulo">'
      + (principal ? 'Simulado do seu curso: ' + esc(nomeCurso(principal))
        : 'Simulado geral') + '</h3>'
      + '<p class="peq cinza">Prova com relógio e nota'
      + (principal ? ', já montado nas matérias do seu curso (dá pra trocar na tela).'
        : ' — escolha um curso pra ele sair nas matérias do seu edital.') + '</p>';
    if (sim.aberto) {
      var faltam = minutosRestantes(sim.aberto.terminaEm);
      h += '<p><b>' + esc(sim.aberto.titulo || 'Simulado em andamento') + '</b>'
        + (faltam != null ? ' · faltam ' + n1(faltam, 'minuto', 'minutos') : '')
        + ' · ' + n1(contarRespostas(sim.aberto.respostasSalvas), 'resposta salva', 'respostas salvas') + '.</p>'
        + '<div class="linha"><a class="bt sol" href="#simulado">Continuar simulado</a></div>';
    } else if (sim.podeIniciar === false && !ehTotal(resumo, ctx)) {
      h += '<p class="cinza">Simulado grátis da semana usado'
        + (sim.proximoLiberadoEm ? ' — o próximo libera em <b>' + dataCurta(sim.proximoLiberadoEm) + '</b>' : '')
        + '.</p><div class="linha"><a class="bt" href="#simulado">Ver simulado</a>'
        + '<a class="met-link" href="#planos">Ilimitado no Pro</a></div>';
    } else {
      h += '<p class="cinza">' + (sim.ultimo
        ? 'Último simulado: <b>nota ' + notaBR(sim.ultimo.nota) + '</b> (' + (sim.ultimo.certas || 0)
          + '/' + (sim.ultimo.total || 0) + '). Bora superar?'
        : 'Prova de verdade, com relógio correndo e nota no fim.')
        + '</p><div class="linha"><a class="bt sol" href="#simulado">Fazer simulado</a></div>';
    }
    return h + '</article>';
  }

  function cardsHTML(resumo, ctx) {
    guardarCtx(ctx);
    if (!resumo) return '';
    return '<div class="met-cards">'
      + cardHoje(resumo, ctx) + cardRevisao(resumo, ctx)
      + cardFraco(resumo, ctx) + cardSimulado(resumo, ctx)
      + '</div>';
  }

  /* ---------- 2) seção do painel (#painel): mapa de progresso ---------- */

  function linhaProgresso(item, ctx, rotulo, sub, treinar, buscaTexto) {
    var esc = escDe(ctx), pct = percentualDe(item);
    var feitas = item.feitas || (item.certas || 0) + (item.erradas || 0);
    return '<div class="met-linha" data-busca-texto="'
      + esc(buscaTexto || ((rotulo || '') + ' ' + (sub || '')))
      + '"><div class="met-linha-topo"><span><b>' + esc(rotulo) + '</b>'
      + (item.doCurso ? ' <span class="met-selo-curso">do seu curso</span>' : '')
      + (sub ? ' <span class="cinza peq">' + esc(sub) + '</span>' : '') + '</span>'
      + '<span class="met-linha-num"><b>' + pct + '%</b> <span class="cinza peq">'
      + (item.certas || 0) + '/' + feitas + ' certas</span></span></div>'
      + '<div class="linha met-linha-barra">' + barraHTML(pct, pct + '% em ' + rotulo)
      + (treinar || '') + '</div></div>';
  }
  function botaoTreinar(ctx, materia, assunto, rotulo) {
    var esc = escDe(ctx);
    return '<button type="button" class="mini" data-c="treinar" data-m="' + esc(materia) + '"'
      + (assunto ? ' data-s="' + esc(assunto) + '"' : '') + '>' + esc(rotulo || 'Questões') + '</button>';
  }
  // Destino do botão de aula: aula exata do assunto (vídeo primeiro),
  // senão vídeo/material da matéria, senão a lista de aulas da matéria
  // no bloco Aulas (#aulas-<materia>). Nunca inventa link de aula.
  function slugMetodo(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function destinoAula(ctx, materia, assunto) {
    var aulas = (ctx && ctx.S && Array.isArray(ctx.S.aulas)) ? ctx.S.aulas : [];
    // Matéria do tópico pode vir curta ("Geografia") e a aula cadastrada
    // longa ("Geografia do Brasil"), ou o contrário: casa por inclusão.
    var sm = slugMetodo(materia);
    var daMateria = aulas.filter(function (a) {
      var sa = slugMetodo(a.materia);
      return sa === sm || (sm && (sa.indexOf(sm) === 0 || sm.indexOf(sa) === 0));
    });
    // Assunto exato primeiro; depois assunto parecido (um contém o outro
    // ou compartilham palavra forte: "Regiões" ~ "Regiões do Brasil",
    // "Clima" ~ "Climas do Brasil", "Economia regional" ~ "Economia").
    var palavras = function (t) {
      return slugMetodo(t).split('-').filter(function (p) { return p.length > 3; });
    };
    var pa = palavras(assunto);
    var parecidas = assunto ? daMateria.filter(function (a) {
      var sa = slugMetodo(a.assunto), st = slugMetodo(assunto);
      if (!sa || sa === st) return false;
      if (sa.indexOf(st) >= 0 || st.indexOf(sa) >= 0) return true;
      return palavras(a.assunto).some(function (p) { return pa.indexOf(p) >= 0; });
    }) : [];
    var exatas = assunto ? daMateria.filter(function (a) {
      return slugMetodo(a.assunto) === slugMetodo(assunto);
    }) : [];
    var ehVideo = function (a) {
      return a.tipo === 'video' && /(?:youtube|youtu\.be)/i.test(a.url || '');
    };
    // Vídeo do YouTube do tópico manda: só cai em material (lei/PDF) se
    // não existir vídeo nenhum da matéria; lista só sem aula nenhuma.
    var pools = [
      { lista: exatas.filter(ehVideo), exata: true },
      { lista: parecidas.filter(ehVideo), exata: true },
      { lista: daMateria.filter(ehVideo), exata: false },
      { lista: exatas, exata: true },
      { lista: parecidas, exata: true },
      { lista: daMateria, exata: false }
    ];
    for (var i = 0; i < pools.length; i++) {
      if (!pools[i].lista.length) continue;
      var escolhida = pools[i].lista.filter(function (a) { return !a.bloqueada; })[0]
        || pools[i].lista[0];
      var video = escolhida.tipo === 'video';
      if (escolhida.bloqueada && !temProCtx(ctx)) {
        return { href: '#planos', rotulo: '🔒 ' + (video ? 'Aula em vídeo' : 'Material') + ' (Pro)' };
      }
      return {
        href: '#aula-' + escolhida.id,
        rotulo: video
          ? (pools[i].exata ? '▶ Ver aula em vídeo' : '▶ Ver aula da matéria')
          : (pools[i].exata ? 'Ver material da aula' : 'Ver material da matéria')
      };
    }
    return { href: '#aulas-' + slugMetodo(materia), rotulo: 'Ver aulas da matéria' };
  }
  function botaoAula(ctx, materia, assunto) {
    var esc = escDe(ctx);
    var d = destinoAula(ctx, materia, assunto === 'Sem assunto' ? '' : assunto);
    return '<a class="bt mini" href="' + esc(d.href) + '">' + esc(d.rotulo) + '</a>';
  }

  function secaoPainelHTML(resumo, ctx) {
    guardarCtx(ctx);
    if (!resumo) return '';
    var esc = escDe(ctx), n1 = n1De(ctx), total = ehTotal(resumo, ctx);
    var prog = resumo.progresso || {};
    var geral = prog.geral || { feitas: 0, certas: 0, erradas: 0, percentual: 0 };
    var pctGeral = percentualDe(geral);

    var principalMapa = cursoPrincipal(resumo, ctx);
    var h = '<section class="met-secao" aria-label="Mapa de progresso do método">'
      + '<div class="cabeca"><div class="pilha"><h2>Mapa de progresso (geral)</h2>'
      + '<p class="cinza">Seu desempenho em tudo que já respondeu.'
      + (principalMapa
        ? ' As matérias do seu curso (<b>' + esc(nomeCurso(principalMapa))
          + '</b>) vêm marcadas e o ponto fraco dele aparece primeiro.'
        : ' Escolha um curso pra ver o que é do seu edital.')
      + '</p></div>'
      + '<a href="#revisao">Revisão de erradas</a></div>';

    // geral no topo (card dark)
    h += '<article class="met-card met-geral"><p class="met-etiqueta">Progresso geral (todos os cursos e treinos)</p>'
      + '<p class="met-numero">' + pctGeral + '%<span class="cinza"> de acertos</span></p>'
      + barraHTML(pctGeral, pctGeral + '% de acertos no geral')
      + '<p class="peq cinza">' + n1(geral.feitas || 0, 'questão respondida', 'questões respondidas')
      + ' · ' + (geral.certas || 0) + ' certas · ' + (geral.erradas || 0) + ' erradas</p></article>';

    if (!geral.feitas) {
      h += '<div class="vazio"><h3>Seu mapa nasce na primeira resposta</h3>'
        + '<p class="cinza">Responda algumas questões e aqui aparece seu desempenho por matéria'
        + (total ? ' e por tópico' : '') + ', com o ponto fraco em destaque.</p>'
        + '<a class="bt sol" href="#questoes">Responder questões</a></div></section>';
      return h;
    }

    if (total && Array.isArray(prog.topicos)) {
      // Total: fracos no topo + tópicos agrupados por matéria
      var fracos = prog.fracos || [];
      if (fracos.length) {
        h += '<div class="caixa met-bloco"><h3>🎯 Treine estes tópicos primeiro</h3>'
          + '<p class="cinza peq">'
          + (principalMapa ? 'Tópicos do seu curso (' + esc(nomeCurso(principalMapa))
              + ') primeiro; depois os demais, do pior pro melhor.'
            : 'Seus menores acertos, do pior pro melhor.') + '</p>'
          + fracos.map(function (t) {
            return linhaProgresso(t, ctx, t.assunto || t.materia, t.assunto ? t.materia : '',
              botaoTreinar(ctx, t.materia, t.assunto, 'Questões do tópico')
              + botaoAula(ctx, t.materia, t.assunto));
          }).join('') + '</div>';
      }
      var grupos = agruparTopicos(prog.topicos);
      h += '<div class="caixa met-bloco"><h3>Progresso por tópico</h3>';
      if (!grupos.length) {
        h += '<p class="cinza">Os tópicos aparecem conforme você responde questões de cada assunto.</p>';
      }
      if (prog.topicos.length >= 8) {
        h += campoBusca({ alvo: '#met-progresso-topicos',
          rotulo: 'Pesquisar tópico', placeholder: 'Ex.: crase, Geografia',
          singular: 'tópico', plural: 'tópicos',
          item: '.met-linha', grupo: '.met-grupo-topicos' });
      }
      h += '<div id="met-progresso-topicos">' + grupos.map(function (g) {
        return '<div class="met-grupo-topicos"><h4 class="met-grupo">' + esc(g.materia) + '</h4>'
          + g.topicos.map(function (t) {
            return linhaProgresso(t, ctx, t.assunto || 'Sem assunto',
              t.questoesBanco ? 'banco: ' + n1(t.questoesBanco, 'questão', 'questões') : '',
              botaoTreinar(ctx, t.materia, t.assunto, 'Questões')
              + botaoAula(ctx, t.materia, t.assunto),
              (t.materia || g.materia || '') + ' ' + (t.assunto || ''));
          }).join('') + '</div>';
      }).join('') + '</div></div>';
    } else {
      // Free: só o geral acima. Ponto fraco + mapa por matéria/tópico são
      // do Pro (nem vêm no JSON) — aqui é vitrine borrada + CTA.
      h += teaserFracoHTML(!!prog.temPontoFraco);
    }
    return h + '</section>';
  }

  /* ---------- 3) tela de revisão espaçada (#revisao) ---------- */


  // "você 56% · média dos alunos 72% · faltam 16 pontos pra média"
  function comparativoHTML(item, ctx) {
    var esc = escDe(ctx);
    if (item.percentual == null) {
      return '<span class="cinza">sem respostas suas ainda neste tópico</span>';
    }
    var h = '<b>você ' + item.percentual + '%</b> <span class="cinza">('
      + (item.certas || 0) + '/' + (item.feitas || 0) + ')</span>';
    if (item.mediaAlunos == null) {
      return h + ' <span class="cinza">· média dos alunos ainda formando</span>';
    }
    var dif = item.mediaAlunos - item.percentual;
    h += ' · média dos alunos <b>' + item.mediaAlunos + '%</b>';
    if (dif > 0) h += ' · <b class="met-falta">faltam ' + dif + (dif === 1 ? ' ponto' : ' pontos') + ' pra média</b>';
    else if (dif < 0) h += ' · <b class="met-acima">' + (-dif) + (dif === -1 ? ' ponto' : ' pontos') + ' acima da média 💀</b>';
    else h += ' · <b class="met-acima">na média 💀</b>';
    return h;
  }
  function barraComparativo(item) {
    if (item.percentual == null) return '';
    var voce = Math.max(0, Math.min(100, item.percentual));
    var media = item.mediaAlunos == null ? null
      : Math.max(0, Math.min(100, item.mediaAlunos));
    return '<div class="met-comp-barra" role="img" aria-label="Você '
      + voce + '%' + (media == null ? '' : ', média dos alunos ' + media + '%') + '">'
      + '<i class="' + classeBarra(voce) + '" style="width:' + voce + '%"></i>'
      + (media == null ? '' : '<span class="met-comp-media" style="left:' + media
        + '%" title="Média dos alunos: ' + media + '%"></span>')
      + '</div>';
  }
  // Onde corrigir: matérias/assuntos da fila, seu % vs média (Pro).
  // Free: resumo + vitrine (dado detalhado nem vem do servidor).
  function ondeCorrigirHTML(ctx) {
    var esc = escDe(ctx), n1 = n1De(ctx);
    var dados = REV.topicos;
    if (!dados) return '';
    if (dados.bloqueado) {
      var r = dados.resumo || {};
      return '<article class="met-card met-travado"><p class="met-etiqueta">🎯 Onde você precisa corrigir · Plano Pro</p>'
        + '<p class="cinza">Você tem <b>' + n1(r.fila || 0, 'errada na fila', 'erradas na fila')
        + '</b>' + (r.vencidas ? ' (' + r.vencidas + ' pra revisar hoje)' : '')
        + '. No Pro esta tela abre por matéria e assunto: quantas erradas em cada '
        + 'tópico, seu % de acerto, a média dos alunos e quantos pontos faltam '
        + 'pra você chegar nela — com treino direto no tópico.</p>'
        + '<div class="linha"><a class="bt sol" href="#planos">Ver onde corrigir no Pro</a></div></article>';
    }
    var materias = dados.materias || [];
    if (!materias.length) return '';
    var h = '<article class="met-card"><p class="met-etiqueta">🎯 Onde você precisa corrigir</p>'
      + '<p class="peq cinza">Suas erradas separadas por matéria e assunto. '
      + 'A barrinha branca na barra é a média dos alunos naquele tópico.</p>';
    var totalAssuntos = materias.reduce(function (a, m) {
      return a + ((m.assuntos || []).length);
    }, 0);
    if (totalAssuntos >= 6) {
      h += campoBusca({ alvo: '#met-onde-corrigir-lista',
        rotulo: 'Pesquisar tópico para corrigir',
        placeholder: 'Ex.: crase, Português',
        singular: 'tópico', plural: 'tópicos',
        item: '.met-top-assunto', grupo: '.met-top-materia' });
    }
    h += '<div class="pilha" id="met-onde-corrigir-lista">' + materias.map(function (m) {
      var hm = '<div class="met-top-materia"><div class="met-grupo-topo">'
        + '<b>' + esc(m.materia) + '</b>'
        + '<span class="met-grupo-qtd">' + n1(m.naFila, 'na fila', 'na fila') + '</span></div>'
        + '<p class="peq">' + comparativoHTML(m, ctx) + '</p>'
        + barraComparativo(m)
        + (m.assuntos || []).map(function (a) {
          return '<div class="met-top-assunto" data-busca-texto="'
            + esc((m.materia || '') + ' ' + (a.assunto || ''))
            + '"><div class="met-grupo-topo">'
            + '<span>' + esc(a.assunto) + '</span>'
            + '<span class="peq cinza">' + n1(a.naFila, 'errada na fila', 'erradas na fila')
            + (a.vencidas ? ' · <b>' + a.vencidas + ' pra hoje</b>'
              : a.proxima ? ' · próxima ' + dataCurta(a.proxima) : '') + '</span></div>'
            + '<p class="peq">' + comparativoHTML(a, ctx) + '</p>'
            + barraComparativo(a)
            + '<div class="linha">'
            + (a.vencidas > 0
              ? '<button type="button" class="sol mini" data-metodo="comecarRevisaoTopico"'
                + ' data-materia="' + esc(m.materia) + '" data-assunto="' + esc(a.assunto) + '">'
                + 'Revisar erradas (' + a.vencidas + ')</button>'
              : '')
            + botaoTreinar(ctx, m.materia, a.assunto === 'Sem assunto' ? '' : a.assunto,
                'Questões do tópico')
            + botaoAula(ctx, m.materia, a.assunto)
            + '</div></div>';
        }).join('')
        + '</div>';
      return hm;
    }).join('') + '</div>';
    return h + '</article>';
  }

  function revisaoInnerHTML(resumo, ctx) {
    var esc = escDe(ctx), n1 = n1De(ctx);
    var rev = (resumo && resumo.revisao) || {};
    var principal = cursoPrincipal(resumo, ctx);
    var grupos = gruposRevisao(resumo);
    REV.sessaoMax = rev.sessaoMax || 0;
    REV.vencidas = rev.vencidas || 0;
    REV.resumo = resumo;
    var totalRev = ehTotal(resumo, ctx);
    var h = '<section class="faixa met-hero"><p class="met-etiqueta">Método Bizu Militar</p>'
      + '<h1>' + (totalRev && principal
        ? 'Revisão do seu curso: ' + esc(nomeCurso(principal))
        : 'Revisão geral das erradas') + '</h1>'
      + '<p>Errou uma questão? Ela volta pra você em <b>1 dia</b>. Acertou na revisão, '
      + 'volta em <b>3 dias</b> pra confirmar — e depois em <b>7 dias</b>. '
      + (totalRev
        ? 'Cada grupo abaixo é uma sessão separada: do seu curso, de um caderno, '
          + 'de um simulado ou do treino livre. Nada misturado sem rótulo.'
        : 'No plano grátis são <b>até 5 por dia</b>, na revisão geral. No Pro a fila '
          + 'é completa e separada por curso, caderno e simulado.')
      + '</p>'
      + '<div class="linha met-intervalos" aria-label="Intervalos da revisão">'
      + '<span class="met-passo">Errou</span><span aria-hidden="true">→</span>'
      + '<span class="met-passo">1 dia</span><span aria-hidden="true">→</span>'
      + '<span class="met-passo">3 dias</span><span aria-hidden="true">→</span>'
      + '<span class="met-passo">7 dias</span></div></section>'
      + '<section class="faixa"><div class="pilha">'
      + '<p class="erro" role="alert" data-metodo-erro>' + escPadrao(REV.erro)
      + (((REV.erroCodigo === 'plano' || REV.erroCodigo === 'limite') && !totalRev)
        ? ' <a href="#planos"><b>Conhecer o plano Pro</b></a>' : '') + '</p>';

    if (!principal && totalRev) {
      h += '<article class="met-card">' + conviteEscolherCurso(ctx) + '</article>';
    }
    h += ondeCorrigirHTML(ctx);
    if (!totalRev) {
      var restantesRev = typeof rev.restantesHoje === 'number' ? rev.restantesHoje : 5;
      if (rev.vencidas > 0 && restantesRev > 0) {
        h += '<article class="met-card"><p class="met-etiqueta">Pra hoje · revisão geral</p>'
          + '<p class="met-numero">' + rev.vencidas + '<span class="cinza"> '
          + (rev.vencidas === 1 ? 'questão vencida' : 'questões vencidas') + '</span></p>'
          + '<p class="peq cinza">Hoje você ainda revisa <b>' + restantesRev + '</b> no grátis.</p>'
          + '<div class="linha"><button type="button" class="sol" data-metodo="comecarRevisao"'
          + ' data-rotulo="Revisão geral das erradas">Começar revisão (até '
          + Math.min(5, restantesRev, rev.vencidas) + ')</button>'
          + '<a class="met-link" href="#planos">Fila completa no Pro</a></div></article>';
      } else if (rev.vencidas > 0) {
        h += '<article class="met-card met-travado"><p class="met-etiqueta">🔒 5 de hoje revisadas</p>'
          + '<p class="cinza">Você já revisou as 5 grátis de hoje. '
          + n1(rev.vencidas, 'questão continua', 'questões continuam')
          + ' na fila — amanhã libera mais 5, ou revise tudo agora no Pro, '
          + 'separado por curso e caderno.</p>'
          + '<div class="linha"><a class="bt sol" href="#planos">Revisar tudo no Pro</a></div></article>';
      } else {
        h += '<article class="met-card"><p class="met-etiqueta">Pra hoje</p>'
          + '<p class="met-numero">Em dia 💀</p>'
          + '<p class="cinza">' + (rev.proxima
            ? 'Nenhuma revisão vencida. A próxima cai em <b>' + dataBR(rev.proxima) + '</b>.'
            : 'Sua fila está vazia: nenhuma errada esperando revisão. Continue resolvendo questões novas.')
          + '</p><div class="linha"><a class="bt sol" href="#questoes">Resolver questões novas</a>'
          + '<a class="met-link" href="#simulado">Fazer um simulado</a></div></article>';
      }
    } else if (grupos.length) {
      if (grupos.length >= 5) {
        h += campoBusca({ alvo: '#met-revisao-grupos',
          rotulo: 'Pesquisar grupo de revisão',
          placeholder: 'Ex.: CFO, caderno, simulado',
          singular: 'grupo', plural: 'grupos', item: '.met-grupo-card' });
      }
      h += '<div class="pilha" id="met-revisao-grupos">' + grupos.map(function (g) {
        return '<article class="met-card met-grupo-card">' + linhaGrupoRevisao(g, ctx, rev.sessaoMax)
          + (g.totalFila > g.vencidas
            ? '<p class="peq cinza">Fila completa deste grupo: '
              + n1(g.totalFila, 'questão', 'questões') + '.</p>' : '')
          + '</article>';
      }).join('') + '</div>';
    } else if (rev.vencidas > 0) {
      h += '<article class="met-card"><p class="met-etiqueta">Pra hoje · revisão geral</p>'
        + '<p class="met-numero">' + rev.vencidas + '<span class="cinza"> '
        + (rev.vencidas === 1 ? 'questão vencida' : 'questões vencidas') + '</span></p>'
        + '<div class="linha"><button type="button" class="sol" data-metodo="comecarRevisao"'
        + ' data-rotulo="Revisão geral das erradas">Começar revisão geral</button></div></article>';
    } else {
      h += '<article class="met-card"><p class="met-etiqueta">Pra hoje</p>'
        + '<p class="met-numero">Em dia 💀</p>'
        + '<p class="cinza">' + (rev.proxima
          ? 'Nenhuma revisão vencida. A próxima cai em <b>' + dataBR(rev.proxima) + '</b>.'
          : 'Sua fila está vazia: nenhuma errada esperando revisão. Continue resolvendo questões novas.')
        + '</p><div class="linha"><a class="bt sol" href="#questoes">Resolver questões novas</a>'
        + '<a class="met-link" href="#simulado">Fazer um simulado</a></div></article>';
    }
    if (rev.bloqueadasPremium > 0 && !grupos.length && !totalRev) {
      h += '<article class="met-card met-travado"><p class="met-etiqueta">🔒 Plano Pro</p>'
        + '<p class="cinza">' + n1(rev.bloqueadasPremium, 'questão premium', 'questões premium')
        + ' da sua fila só entram na revisão no plano Pro.</p>'
        + '<div class="linha"><a class="bt sol" href="#planos">Conhecer o plano Pro</a></div></article>';
    }
    return h + '</div></section>';
  }

  async function telaRevisao(ctx) {
    guardarCtx(ctx);
    if (!ctx || !ctx.S || !ctx.S.eu) {
      return conviteVisitante('Entre para revisar suas erradas',
        'Com a conta grátis, cada questão que você erra entra na fila de revisão espaçada (1 → 3 → 7 dias) — até 5 por dia. No Pro, a fila completa separada por curso e caderno.');
    }
    REV.erro = ''; REV.erroCodigo = '';
    try {
      var resumo = await ctx.api('metodoResumo');
      REV.topicos = await ctx.api('revisaoTopicos').catch(function () { return null; });
      return '<div id="met-revisao-raiz">' + revisaoInnerHTML(resumo, ctx) + '</div>';
    } catch (e) {
      REV.erro = (e && e.message) || 'Não foi possível carregar sua revisão agora.';
      REV.erroCodigo = (e && e.codigo) || '';
      return '<div id="met-revisao-raiz"><section class="faixa"><div class="pilha">'
        + erroHTML(REV.erro, REV.erroCodigo)
        + '<div class="linha"><button type="button" class="sol" data-metodo="tentarRevisao">Tentar de novo</button>'
        + '<a class="bt" href="#questoes">Resolver questões</a></div></div></section></div>';
    }
  }

  /* ---------- 4) simulado cronometrado (#simulado) ---------- */

  function pedidoPadrao() {
    return { fonte: 'geral', concursoId: '', materias: [], quantidade: 20, tempoSeg: 2400,
      formato: 'treino', redacao: false, redacaoTema: 0, distribuicao: {}, distEditada: false };
  }
  function ehTotalSim(ctx) {
    if (temProCtx(ctx)) return true;
    if (SIM.status && typeof SIM.status.total === 'boolean') return SIM.status.total;
    return false;
  }


  // Temas de redação (mesma ordem do banco no servidor; 0 = sorteio)
  var TEMAS_REDACAO = [
    'Segurança pública e confiança da população nas instituições',
    'O papel da tecnologia no policiamento moderno',
    'Violência urbana: causas e caminhos para reduzir',
    'Educação como ferramenta de prevenção da criminalidade',
    'O uso de câmeras corporais por agentes de segurança',
    'Desinformação e seus efeitos na sociedade brasileira',
    'Mobilidade urbana e qualidade de vida nas grandes cidades',
    'Preservação ambiental e desenvolvimento econômico',
    'A importância da ética no serviço público',
    'Saúde mental dos profissionais de segurança pública',
    'Inclusão social e oportunidades para jovens em situação de risco',
    'O futuro do trabalho diante da inteligência artificial'
  ];
  function materiasDoPedido(ctx) {
    var p = SIM.pedido;
    if (p.fonte === 'materias') return p.materias.slice();
    if (p.fonte === 'concurso' && p.concursoId) {
      var lista = (ctx && ctx.S && ctx.S.concursos) || [];
      for (var i = 0; i < lista.length; i++) {
        if (String(lista[i].id) === String(p.concursoId)) {
          return (lista[i].materias || []).slice();
        }
      }
    }
    return [];
  }
  function distIgual(materias, qtd) {
    var dist = {}, base = materias.length ? Math.floor(qtd / materias.length) : 0;
    var resto = qtd - base * materias.length;
    materias.forEach(function (m, i) { dist[m] = base + (i < resto ? 1 : 0); });
    return dist;
  }
  function somaDist(dist) {
    return Object.keys(dist || {}).reduce(function (a, m) {
      return a + (Number(dist[m]) || 0);
    }, 0);
  }
  // distribuição vigente: igualitária até o aluno mexer nos números
  function distribuicaoAtual(ctx) {
    var p = SIM.pedido, materias = materiasDoPedido(ctx);
    if (!materias.length) return { materias: materias, dist: {}, soma: 0 };
    if (!p.distEditada) p.distribuicao = distIgual(materias, p.quantidade);
    return { materias: materias, dist: p.distribuicao, soma: somaDist(p.distribuicao) };
  }
  function contarPalavras(texto) {
    var t = String(texto || '').trim();
    return t ? t.split(/\s+/).length : 0;
  }

  function heroSimulado(sub) {
    return '<section class="faixa met-hero"><p class="met-etiqueta">Método Bizu Militar</p>'
       + '<h1>Simulados</h1><p>' + escPadrao(sub) + '</p></section>';
  }

  function abasSimuladoHTML() {
    var aba = SIM.aba === 'montar' ? 'montar' : 'disponiveis';
    return '<nav class="sb-abas" role="tablist" aria-label="Simulados">'
      + '<button type="button" role="tab" data-metodo="abaSimulado" data-v="disponiveis"'
      + ' aria-selected="' + (aba === 'disponiveis') + '">Simulados disponíveis</button>'
      + '<button type="button" role="tab" data-metodo="abaSimulado" data-v="montar"'
      + ' aria-selected="' + (aba === 'montar') + '">Monte seu simulado</button></nav>';
  }

  function montarHTML(ctx) {
    var esc = escDe(ctx), n1 = n1De(ctx), total = ehTotalSim(ctx);
    var st = SIM.status || {}, p = SIM.pedido;
    var principalMontar = cursoPrincipal(null, ctx);
    var h = heroSimulado(principalMontar
      ? 'Simulados prontos por concurso ou montados por você — do treino rápido à prova completa '
        + 'de até 120 questões, 5 horas e redação, no formato do seu edital (' + nomeCurso(principalMontar) + ').'
      : 'Simulados prontos por concurso ou montados por você — do treino rápido à prova completa '
        + 'de até 120 questões, 5 horas e redação.')
      + '<section class="faixa"><div class="pilha">' + erroHTML(SIM.erro, SIM.erroCodigo)
      + abasSimuladoHTML();

    // simulado aberto: continuar ou abandonar (vale pras duas abas)
    if (SIM.aberto) {
      var ab = SIM.aberto, faltam = minutosRestantes(ab.terminaEm);
      h += '<article class="met-card"><p class="met-etiqueta">Simulado em andamento</p>'
        + '<h2 class="met-titulo">' + esc(ab.titulo || 'Simulado') + '</h2>'
        + '<p class="cinza">' + n1(ab.quantidade || 0, 'questão', 'questões')
        + (ab.redacao ? ' + redação' : '')
        + ' · ' + n1(contarRespostas(ab.respostasSalvas), 'resposta salva', 'respostas salvas')
        + (faltam != null ? ' · faltam <b>' + n1(faltam, 'minuto', 'minutos') + '</b>' : '') + '.</p>'
        + (SIM.confirmAbandonar
          ? '<p class="erro" role="alert">Abandonar apaga esse simulado'
            + (total ? '.' : ' e <b>não devolve</b> o simulado grátis da semana.')
            + ' Toque de novo pra confirmar.</p>'
          : (total ? '' : '<p class="peq cinza">No grátis é 1 simulado por semana — abandonar não devolve o da semana.</p>'))
        + '<div class="linha"><button type="button" class="sol" data-metodo="continuarSimulado"'
        + (SIM.ocupado ? ' disabled' : '') + '>Continuar simulado</button>'
        + '<button type="button" class="met-perigo" data-metodo="abandonarSimulado"'
        + (SIM.ocupado ? ' disabled' : '') + '>'
        + (SIM.confirmAbandonar ? 'Confirmar abandono' : 'Abandonar') + '</button></div></article>';
      return h + historicoHTML(ctx) + '</div></section>';
    }

    if (SIM.aba !== 'montar') {
      h += (window.BizuSimuladosBanco
        ? window.BizuSimuladosBanco.catalogoHTML(esc, (ctx.S && ctx.S.concursos) || [], total) : '');
      return h + historicoHTML(ctx) + '</div></section>';
    }

    if (st.podeIniciar === false && !total) {
      h += '<article class="met-card met-travado"><p class="met-etiqueta">🔒 Simulado da semana usado</p>'
        + '<p class="cinza">No plano grátis é <b>1 simulado por semana</b>'
        + (st.proximoLiberadoEm ? ' — o próximo libera em <b>' + dataBR(st.proximoLiberadoEm) + '</b>' : '')
        + '. No Pro, simulado é ilimitado e inclui questões premium.</p>'
        + '<div class="linha"><a class="bt sol" href="#planos">Simulado ilimitado no Pro</a></div></article>';
    }

    var concursos = (ctx.S && ctx.S.concursos) || [];
    var materias = Object.keys((ctx.S && ctx.S.materias) || {}).sort();
    var prova = p.formato === 'prova' && total;
    var chip = function (acao, valor, rotulo, ativo) {
      return '<button type="button" class="chip" data-metodo="' + acao + '" data-v="' + esc(valor)
        + '" aria-pressed="' + !!ativo + '">' + esc(rotulo) + '</button>';
    };
    h += '<div class="caixa met-bloco"><h2>Monte seu simulado</h2>'
      + '<div class="met-campo"><span class="met-rotulo" id="met-formato-rotulo">Formato</span>'
      + '<div class="met-chips" role="group" aria-labelledby="met-formato-rotulo">'
      + chip('formato', 'treino', 'Treino rápido (10 a 80 questões)', !prova)
      + (total
          ? chip('formato', 'prova', 'Prova completa (80 a 120 + redação)', prova)
          : '<a class="chip met-chip-travado" href="#planos" aria-label="Prova completa, só no plano Pro">'
            + '🔒 Prova completa (80 a 120 + redação) · Pro</a>')
      + '</div>'
      + (prova ? '<p class="peq cinza">Formato de prova de verdade: até <b>5 horas</b>, '
          + 'distribuição por matéria do seu jeito e <b>redação</b> no mesmo relógio.</p>' : '')
      + '</div>'
      + '<div class="met-campo"><span class="met-rotulo" id="met-fonte-rotulo">De onde vêm as questões?</span>'
      + '<div class="met-chips" role="group" aria-labelledby="met-fonte-rotulo">'
      + chip('fonte', 'geral', 'Geral (tudo misturado)', p.fonte === 'geral')
      + chip('fonte', 'concurso', 'De um concurso', p.fonte === 'concurso')
      + chip('fonte', 'materias', 'Das matérias que eu escolher', p.fonte === 'materias')
      + '</div></div>';

    if (p.fonte === 'concurso') {
      h += '<label class="met-campo">Concurso'
        + '<select data-metodo-change="concurso" aria-label="Concurso do simulado">'
        + '<option value="">Selecione o concurso…</option>'
        + concursos.map(function (c) {
          var travado = c.bloqueado && !total;
          return '<option value="' + esc(c.id) + '"' + (String(c.id) === String(p.concursoId) ? ' selected' : '')
            + (travado ? ' disabled' : '') + '>' + esc(c.nome)
            + (c.cargo ? ' — ' + esc(c.cargo) : '') + (travado ? ' 🔒 Pro' : '') + '</option>';
        }).join('') + '</select></label>'
        + (total ? '' : '<p class="peq cinza">Concursos com 🔒 são do plano Pro.</p>');
    }
    if (p.fonte === 'materias') {
      h += '<div class="met-campo"><span class="met-rotulo" id="met-materias-rotulo">Matérias do simulado</span>'
        + (materias.length >= 8 ? campoBusca({ alvo: '#met-materias-lista',
            rotulo: 'Pesquisar matéria', placeholder: 'Ex.: Geografia',
            singular: 'matéria', plural: 'matérias', item: '.met-check-item' }) : '')
        + '<div class="met-checks" id="met-materias-lista" role="group" aria-labelledby="met-materias-rotulo">'
        + (materias.length ? materias.map(function (m) {
          var qtd = ctx.S.materias[m] && ctx.S.materias[m].questoes;
          return '<label class="lado met-check-item"><input type="checkbox" data-metodo-change="materia" value="' + esc(m) + '"'
            + (p.materias.indexOf(m) >= 0 ? ' checked' : '') + '><span>' + esc(m)
            + (qtd ? ' <span class="cinza peq">(' + n1(qtd, 'questão', 'questões') + ')</span>' : '')
            + '</span></label>';
        }).join('') : '<p class="cinza">Nenhuma matéria disponível agora.</p>')
        + '</div><p class="peq cinza">' + (p.materias.length
          ? n1(p.materias.length, 'matéria escolhida', 'matérias escolhidas') + '.'
          : 'Marque pelo menos uma matéria.') + '</p></div>';
    }

    var quantidades = prova ? [80, 100, 120] : (total ? [10, 20, 30, 50, 80] : [10, 20]);
    h += '<div class="met-campo"><span class="met-rotulo" id="met-qtd-rotulo">Quantas questões?</span>'
      + '<div class="met-chips" role="group" aria-labelledby="met-qtd-rotulo">'
      + quantidades.map(function (n) { return chip('quantidade', n, String(n), p.quantidade === n); }).join('')
      + (!total && !prova ? [30, 50, 80].map(function (n) {
          return '<a class="chip met-chip-travado" href="#planos" aria-label="' + n
            + ' questões, só no plano Pro">🔒 ' + n + '</a>';
        }).join('') : '')
      + '</div>'
      + (total ? '' : '<p class="peq cinza">Simulados de 30 questões pra cima — e a prova completa '
          + 'de 80 a 120 com redação — são do <a href="#planos">plano Pro</a>.</p>')
      + '</div>';

    var tempos = prova ? [10800, 14400, 18000] : temposPara(p.quantidade);
    h += '<label class="met-campo">Tempo de prova'
      + '<select data-metodo-change="tempo" aria-label="Tempo de prova">'
      + tempos.map(function (seg) {
        return '<option value="' + seg + '"' + (seg === p.tempoSeg ? ' selected' : '') + '>'
          + rotuloTempo(seg) + (prova && p.redacao ? ' (questões + redação)' : '') + '</option>';
      }).join('') + '</select></label>';

    if (prova) {
      h += '<div class="met-campo"><span class="met-rotulo" id="met-redacao-rotulo">Redação</span>'
        + '<div class="met-chips" role="group" aria-labelledby="met-redacao-rotulo">'
        + chip('redacaoToggle', 'sim', 'Com redação', p.redacao)
        + chip('redacaoToggle', 'nao', 'Sem redação', !p.redacao)
        + '</div>'
        + (p.redacao
          ? '<label class="met-campo">Tema da redação'
            + '<select data-metodo-change="redacaoTema" aria-label="Tema da redação">'
            + '<option value="0"' + (!p.redacaoTema ? ' selected' : '')
            + '>Sortear na hora (como na prova)</option>'
            + TEMAS_REDACAO.map(function (t, i) {
                return '<option value="' + (i + 1) + '"'
                  + (p.redacaoTema === i + 1 ? ' selected' : '') + '>' + esc(t) + '</option>';
              }).join('') + '</select></label>'
            + '<p class="peq cinza">Você escreve dentro do simulado, no mesmo relógio, '
            + 'e o texto fica salvo com o resultado pra revisar depois.</p>'
          : '')
        + '</div>';

      var dd = distribuicaoAtual(ctx);
      if (dd.materias.length) {
        h += '<div class="met-campo"><span class="met-rotulo">Distribuição por matéria</span>'
          + '<p class="peq cinza">Ajuste quantas questões de cada matéria entram, como no edital. '
          + 'Precisa somar <b>' + p.quantidade + '</b> — agora soma <b data-metodo-dist-soma>'
          + dd.soma + '</b>.</p>'
          + '<div class="sb-dist-editor">' + dd.materias.map(function (m) {
              return '<label class="sb-dist-linha"><span>' + esc(m) + '</span>'
                + '<input type="number" min="0" max="' + p.quantidade + '" inputmode="numeric"'
                + ' data-metodo-change="dist" data-m="' + esc(m) + '" value="'
                + (Number(dd.dist[m]) || 0) + '" aria-label="Questões de ' + esc(m) + '"></label>';
            }).join('') + '</div>'
          + '<div class="linha"><button type="button" data-metodo="distIgual">'
          + 'Distribuir igualmente</button></div></div>';
      } else {
        h += '<p class="peq cinza">Escolha um concurso ou matérias pra definir a distribuição '
          + 'por matéria; no geral, as questões vêm misturadas de tudo.</p>';
      }
    }

    h += '<div class="met-regras"><h3>Regras do seu plano</h3><ul>'
      + (total
        ? '<li>Simulados <b>ilimitados</b>, quando quiser.</li>'
          + '<li>Treino rápido até 80 questões e <b>prova completa de 80 a 120</b>, '
          + 'até 5 horas, com redação e distribuição por matéria.</li>'
          + '<li>Inclui questões <b>premium</b>, desempenho por matéria e revisão comentada.</li>'
        : '<li><b>1 simulado por semana</b>, até 20 questões, no plano grátis.</li>'
          + '<li>As questões contam na sua <b>cota diária' + (st.cotaLimite ? ' de ' + st.cotaLimite : '') + '</b>.</li>'
          + '<li>Resultado com <b>nota e % geral</b>; por matéria e revisão comentada são do Pro.</li>'
          + '<li>Sem questões premium (são do Pro).</li>')
      + '<li>O relógio não para: zerou, entrega sozinho.</li></ul></div>';

    var ddFinal = prova ? distribuicaoAtual(ctx) : null;
    var distOk = !prova || !ddFinal.materias.length || ddFinal.soma === p.quantidade;
    var podeComecar = st.podeIniciar !== false && !SIM.ocupado && distOk
      && (p.fonte !== 'concurso' || p.concursoId)
      && (p.fonte !== 'materias' || p.materias.length);
    h += '<div class="linha"><button type="button" class="sol met-comecar" data-metodo="comecarSimulado"'
      + (podeComecar ? '' : ' disabled') + '>' + (SIM.ocupado ? 'Montando…' : 'Começar simulado') + '</button>'
      + (p.fonte === 'concurso' && !p.concursoId ? '<span class="peq cinza">Selecione o concurso pra começar.</span>' : '')
      + (p.fonte === 'materias' && !p.materias.length ? '<span class="peq cinza">Marque uma matéria pra começar.</span>' : '')
      + (!distOk ? '<span class="peq cinza">A distribuição precisa somar ' + p.quantidade
          + ' (agora ' + ddFinal.soma + ').</span>' : '')
      + '</div></div>';

    return h + historicoHTML(ctx) + '</div></section>';
  }

  function historicoHTML(ctx) {
    var esc = escDe(ctx);
    var hist = (SIM.status && SIM.status.historico) || [];
    if (!hist.length) return '';
    return '<div class="caixa met-bloco"><h2>Seus últimos simulados</h2><p class="cinza peq">Todos ficam em <a href="#simulados">Meu perfil → Meus simulados</a>, junto com os do Caveira.</p>'
      + (hist.length >= 5 ? campoBusca({ alvo: '#met-historico-simulados',
          rotulo: 'Pesquisar simulado', placeholder: 'Ex.: CFO, PRF',
          singular: 'simulado', plural: 'simulados', item: '.met-hist-item' }) : '')
      + '<div id="met-historico-simulados">' + hist.map(function (item) {
        return '<div class="item met-hist-item"><span><b>' + esc(item.titulo || 'Simulado') + '</b><br>'
          + '<span class="cinza peq">' + (item.entregueEm ? dataBR(item.entregueEm) + ' · ' : '')
          + (item.certas || 0) + '/' + (item.total || 0) + ' certas'
          + (item.percentual != null ? ' · ' + item.percentual + '%' : '')
          + (item.situacao && item.situacao !== 'entregue' ? ' · ' + esc(item.situacao) : '')
          + '</span></span><b class="met-hist-nota">' + notaBR(item.nota) + '</b></div>';
      }).join('') + '</div></div>';
  }

  function provaHTML(ctx) {
    var esc = escDe(ctx), ab = SIM.aberto || {}, questoes = ab.questoes || [];
    var totalQ = questoes.length || ab.quantidade || 0;
    var q = questoes[SIM.pos] || {};
    var respondidas = Object.keys(SIM.respostas).length;
    var restante = segundosRestantes(ab.terminaEm);
    if (restante == null) restante = ab.tempoSeg || 0;
    var escolha = SIM.respostas[q.id];

    var h = '<section class="faixa"><div class="pilha">' + erroHTML(SIM.erro, SIM.erroCodigo)
      + '<article class="met-prova">'
      + '<div class="met-prova-topo"><div><span class="met-cronometro' + (restante < 300 ? ' met-critico' : '')
      + '" id="met-cronometro" role="timer" aria-live="off" aria-label="Tempo restante">'
      + formatarTempo(restante) + '</span>'
      + '<span class="peq cinza met-prova-titulo">' + esc(ab.titulo || 'Simulado') + '</span></div>'
      + '<span class="peq" data-metodo-respondidas>' + respondidas + ' de ' + totalQ + ' respondidas</span>'
      + '<div class="pista met-pista met-prova-barra" role="img" aria-label="'
      + respondidas + ' de ' + totalQ + ' questões respondidas">'
      + '<i class="am" data-metodo-barra style="width:' + pc(respondidas, totalQ) + '%"></i></div></div>';

    var temRedacao = !!(ab.redacao && ab.redacao.tema);
    var naRedacao = temRedacao && SIM.pos >= totalQ;
    h += '<nav class="met-grade" aria-label="Questões do simulado">'
      + questoes.map(function (questao, i) {
        var resp = SIM.respostas[questao.id] != null;
        return '<button type="button" class="met-num' + (resp ? ' respondida' : '') + (i === SIM.pos ? ' atual' : '')
          + '" data-metodo="irQuestao" data-i="' + i + '" data-qid="' + esc(questao.id) + '"'
          + (i === SIM.pos ? ' aria-current="true"' : '')
          + ' aria-label="Questão ' + (i + 1) + (resp ? ', respondida' : ', em branco') + '">' + (i + 1) + '</button>';
      }).join('')
      + (temRedacao
          ? '<button type="button" class="met-num met-num-redacao'
            + (contarPalavras(SIM.redacaoTexto) ? ' respondida' : '')
            + (naRedacao ? ' atual' : '') + '" data-metodo="irQuestao" data-i="' + totalQ + '"'
            + (naRedacao ? ' aria-current="true"' : '')
            + ' aria-label="Redação">✍ Redação</button>'
          : '')
      + '</nav>';

    if (naRedacao) {
      var palavras = contarPalavras(SIM.redacaoTexto);
      h += '<div class="met-questao"><div class="meta"><b>Redação</b>'
        + '<span>mesmo relógio da prova</span></div>'
        + '<h2 class="met-questao-titulo" tabindex="-1">Redação</h2>'
        + '<p class="enun"><b>Tema:</b> ' + esc(ab.redacao.tema) + '</p>'
        + '<p class="cinza peq">Escreva um texto dissertativo-argumentativo sobre o tema, '
        + 'com introdução, desenvolvimento e conclusão (mire 25 a 30 linhas, como nas bancas). '
        + 'O texto salva sozinho enquanto você escreve e fica guardado com o resultado.</p>'
        + '<label class="met-campo">Seu texto'
        + '<textarea class="sb-redacao" data-metodo-redacao rows="16" maxlength="20000"'
        + ' placeholder="Comece sua redação aqui…" aria-label="Texto da redação">'
        + esc(SIM.redacaoTexto) + '</textarea></label>'
        + '<p class="peq cinza"><span data-metodo-redacao-palavras>' + palavras
        + (palavras === 1 ? ' palavra' : ' palavras') + '</span> · '
        + '<span data-metodo-redacao-salvo aria-live="polite">Salvo automaticamente.</span></p>';
    } else {
    var meta = [q.banca, q.orgao, q.cargo, q.ano, NIVEL[q.nivel] || ''].filter(Boolean).join(' · ');
    h += '<div class="met-questao"><div class="meta"><b>' + esc(q.materia || '') + '</b>'
      + (q.assunto ? '<span>' + esc(q.assunto) + '</span>' : '')
      + (meta ? '<span>' + esc(meta) + '</span>' : '')
      + (q.premium ? '<span class="selo">🔒 Pro</span>' : '') + '</div>'
      + '<h2 class="met-questao-titulo" tabindex="-1">Questão ' + (SIM.pos + 1) + ' de ' + totalQ + '</h2>'
      + (q.apoio ? '<details class="apoio"><summary>Texto de apoio</summary><p>' + esc(q.apoio) + '</p></details>' : '')
      + '<p class="enun">' + esc(q.enunciado || '') + '</p>'
      + (q.imagem ? '<img class="figura" src="' + esc(q.imagem) + '" alt="Figura da questão">' : '')
      + '<ul class="alts" role="group" aria-label="Alternativas da questão ' + (SIM.pos + 1) + '">'
      + alternativasDe(q).map(function (alt, i) {
        return '<li><button type="button" class="alt met-alt" data-metodo="alternativa" data-i="' + i
          + '" aria-pressed="' + (escolha === i) + '"><i>' + letraAlt(q, i) + '</i><span>'
          + esc(alt) + '</span></button></li>';
      }).join('') + '</ul>'
      + '<p class="peq cinza" data-metodo-salvo aria-live="polite">Respostas salvas automaticamente.</p>';
    }

    if (SIM.confirmEntregar) {
      var brancas = totalQ - respondidas;
      h += '<div class="met-confirmar" role="alert"><p><b>Entregar o simulado?</b> '
        + (brancas > 0
          ? 'Você deixou ' + brancas + (brancas === 1 ? ' questão' : ' questões') + ' em branco — '
            + (brancas === 1 ? 'ela não conta' : 'elas não contam') + ' no seu desempenho — só as respondidas contam.'
          : 'Você respondeu todas as questões. 💀')
            + (temRedacao && !contarPalavras(SIM.redacaoTexto)
                ? ' <b>A redação está em branco.</b>' : '')
            + ' Depois de entregar não dá pra mudar.</p>'
        + '<div class="linha"><button type="button" class="sol" data-metodo="confirmarEntrega"'
        + (SIM.entregando ? ' disabled' : '') + '>' + (SIM.entregando ? 'Entregando…' : 'Entregar agora') + '</button>'
        + '<button type="button" data-metodo="voltarProva"' + (SIM.entregando ? ' disabled' : '') + '>Voltar pra prova</button></div></div>';
    }

    h += '<div class="linha met-nav">'
      + '<button type="button" data-metodo="anterior"' + (SIM.pos <= 0 ? ' disabled' : '') + '>← Anterior</button>'
      + '<button type="button" class="liso" data-metodo="limparResposta"'
      + (escolha == null ? ' disabled' : '') + '>Limpar resposta</button>'
      + '<button type="button" data-metodo="proxima"'
      + (SIM.pos >= (temRedacao ? totalQ : totalQ - 1) ? ' disabled' : '') + '>'
      + (temRedacao && SIM.pos === totalQ - 1 ? 'Redação →' : 'Próxima →') + '</button>'
      + '<button type="button" class="forte met-entregar" data-metodo="entregar">Entregar simulado</button>'
      + '</div></div></article></div></section>';
    return h;
  }

  function resultadoHTML(ctx) {
    var esc = escDe(ctx), r = SIM.resultado || {};
    var respondidas = r.respondidas != null ? r.respondidas : (r.certas || 0) + (r.erradas || 0);
    var percentual = r.percentual != null ? r.percentual : pc(r.certas || 0, respondidas);
    var h = heroSimulado(r.revisaoBloqueada
      ? 'Resultado do seu simulado — nota e % geral no grátis; revisão comentada no Pro.'
      : 'Resultado do seu simulado — confira a revisão comentada questão por questão.')
      + '<section class="faixa"><div class="pilha">' + erroHTML(SIM.erro, SIM.erroCodigo)
      + '<article class="met-card met-resultado"><p class="met-etiqueta">' + esc(r.titulo || 'Simulado') + '</p>'
      + '<p class="met-nota">' + notaBR(r.nota) + '</p>'
      + '<p><b>' + (r.certas || 0) + ' de ' + respondidas + ' respondidas certas</b> · ' + percentual + '% de acertos</p>'
      + '<p class="cinza peq">' + (r.erradas || 0) + ' erradas · ' + (r.brancas || 0) + ' em branco (não contam no desempenho)'
      + (r.tempoUsadoSeg != null ? ' · tempo usado: ' + rotuloTempo(r.tempoUsadoSeg) : '')
      + (r.entregueEm ? ' · ' + dataBR(r.entregueEm) : '') + '</p>'
      + (r.cota && !ehTotalSim(ctx) ? '<p class="peq cinza">Plano grátis: ' + (r.cota.usadas || 0) + ' de '
        + (r.cota.limite || '') + ' questões da cota de hoje usadas.</p>' : '')
      + '<div class="linha"><button type="button" class="sol" data-metodo="copiarResultado">Copiar resultado</button>'
      + '<button type="button" data-metodo="compartilharResultado">Compartilhar</button>'
      + '<button type="button" data-metodo="novoSimulado">Novo simulado</button></div></article>';

    if ((r.porMateria || []).length) {
      h += '<div class="caixa met-bloco"><h2>Por matéria</h2>'
        + (r.porMateria.length >= 6 ? campoBusca({ alvo: '#met-resultado-materias',
            rotulo: 'Pesquisar matéria', placeholder: 'Ex.: Português',
            singular: 'matéria', plural: 'matérias', item: '.met-linha' }) : '')
        + '<div id="met-resultado-materias">' + r.porMateria.map(function (m) {
          return linhaProgresso(
            { certas: m.certas, feitas: m.total, percentual: m.percentual }, ctx, m.materia,
            (m.certas || 0) + '/' + (m.total || 0) + ' certas', botaoTreinar(ctx, m.materia, ''));
        }).join('') + '</div></div>';
    }

    if (r.redacao && r.redacao.tema) {
      var palavrasR = contarPalavras(r.redacao.texto);
      h += '<div class="caixa met-bloco"><h2>Sua redação</h2>'
        + '<p><b>Tema:</b> ' + esc(r.redacao.tema) + '</p>'
        + '<p class="cinza peq">' + palavrasR + (palavrasR === 1 ? ' palavra' : ' palavras')
        + ' · a redação não entra na nota automática — revise você mesmo: fugiu do tema? '
        + 'Tem tese clara, argumentos e conclusão com proposta? Ortografia e concordância em dia?</p>'
        + (palavrasR
            ? '<div class="sb-redacao-texto">' + esc(r.redacao.texto).split(/\n+/).map(function (par) {
                return '<p>' + par + '</p>';
              }).join('') + '</div>'
            : '<p class="cinza">Você entregou sem escrever a redação.</p>')
        + '</div>';
    }

    if (r.revisaoBloqueada && !ehTotalSim(ctx)) {
      h += '<article class="met-card met-travado"><p class="met-etiqueta">🔒 Revisão comentada · Plano Pro</p>'
        + '<h3 class="met-titulo">Veja onde você perdeu ponto</h3>'
        + '<div class="met-borrado" aria-hidden="true">' + barraHTML(40, '') + barraHTML(65, '') + barraHTML(85, '') + '</div>'
        + '<p class="cinza">No Pro, o resultado abre <b>por matéria</b> e questão por questão, '
        + 'com gabarito e comentário. Suas erradas já entraram na '
        + '<a class="met-link" href="#revisao">revisão espaçada</a> (5 por dia no grátis).</p>'
        + '<div class="linha"><a class="bt sol" href="#planos">Ver minha revisão comentada</a></div></article>';
    }
    var itens = r.revisaoItens || [];
    if (itens.length) {
      h += '<div class="caixa met-bloco"><h2>Revisão comentada</h2>'
        + '<p class="cinza peq">Toque numa questão pra ver sua resposta, o gabarito e o comentário. '
        + 'As erradas entram na sua <a href="#revisao">revisão espaçada</a>.</p>'
        + (itens.length >= 8 ? campoBusca({ alvo: '#met-revisao-comentada',
            rotulo: 'Pesquisar questão da revisão',
            placeholder: 'Ex.: crase, Português, questão 12',
            singular: 'questão', plural: 'questões', item: '.met-rev' }) : '')
        + '<div id="met-revisao-comentada">' + itens.map(function (item, i) {
          var q = item.questao || {};
          return '<details class="met-rev"><summary><span class="bola ' + (item.ok ? 'v' : 'x') + '" aria-hidden="true">'
            + (item.ok ? '✓' : '✗') + '</span><span class="met-rev-titulo"><b>Questão ' + (i + 1) + '</b> · '
            + esc([q.materia, q.assunto].filter(Boolean).join(' — '))
            + '<span class="cinza peq"> — ' + (item.suaAlternativa == null ? 'você deixou em branco' : item.ok ? 'você acertou' : 'você errou') + '</span></span></summary>'
            + '<div class="met-rev-corpo">'
            + (q.apoio ? '<details class="apoio"><summary>Texto de apoio</summary><p>' + esc(q.apoio) + '</p></details>' : '')
            + '<p class="enun">' + esc(q.enunciado || '') + '</p>'
            + (q.imagem ? '<img class="figura" src="' + esc(q.imagem) + '" alt="Figura da questão">' : '')
            + '<p>Sua resposta: <b class="' + (item.suaAlternativa == null ? '' : item.ok ? 'cv' : 'cx') + '">' + esc(textoAlt(q, item.suaAlternativa)) + '</b></p>'
            + '<p>Gabarito: <b class="cv">' + esc(textoAlt(q, item.gabarito)) + '</b></p>'
            + (item.comentario ? '<p class="texto"><b>Comentário:</b> ' + esc(item.comentario) + '</p>' : '')
            + (Array.isArray(item.explicacoes) && item.explicacoes.some(function (e, j) { return j !== item.gabarito && e; })
              ? '<details class="explicacoes"><summary>Por que as outras não são a correta</summary><ul>'
                + (q.alternativas || []).map(function (a, j) {
                    return j === item.gabarito || !item.explicacoes[j] ? ''
                      : '<li><i>' + esc(letraAlt(q, j)) + '</i><span><b>' + esc(a) + '</b><br>' + esc(item.explicacoes[j]) + '</span></li>';
                  }).join('') + '</ul></details>' : '')
            + (q.materia ? '<div class="linha">' + botaoTreinar(ctx, q.materia, q.assunto,
              q.assunto ? 'Treinar esse tópico' : 'Treinar essa matéria') + '</div>' : '')
            + '</div></details>';
        }).join('') + '</div></div>';
    }
    return h + '</div></section>';
  }

  function simuladoInnerHTML(ctx) {
    if (SIM.fase === 'prova' && SIM.aberto) return provaHTML(ctx);
    if (SIM.fase === 'resultado' && SIM.resultado) return resultadoHTML(ctx);
    return montarHTML(ctx);
  }

  async function telaSimulado(ctx) {
    guardarCtx(ctx);
    if (!ctx || !ctx.S || !ctx.S.eu) {
      return conviteVisitante('Entre para fazer simulado cronometrado',
        'Com a conta grátis você faz 1 simulado por semana (até 20 questões), com nota. No Pro, ilimitado com revisão comentada.');
    }
    // já está numa prova/resultado nesta sessão: repinta o estado atual
    if ((SIM.fase === 'prova' && SIM.aberto) || (SIM.fase === 'resultado' && SIM.resultado)) {
      agendarTimer();
      return '<div id="met-simulado-raiz">' + simuladoInnerHTML(ctx) + '</div>';
    }
    SIM.erro = ''; SIM.erroCodigo = ''; SIM.confirmAbandonar = false;
    if (!pedidoSimuladoInicializado) {
      pedidoSimuladoInicializado = true;
      var principalSim = cursoPrincipal(null, ctx);
      if (principalSim && !principalSim.bloqueado) {
        SIM.pedido.fonte = 'concurso';
        SIM.pedido.concursoId = String(principalSim.id);
      }
    }
    try {
      SIM.status = await ctx.api('simuladoStatus');
      SIM.aberto = (SIM.status && SIM.status.aberto) || null;
      SIM.fase = 'montar';
    } catch (e) {
      SIM.status = null; SIM.aberto = null; SIM.fase = 'montar';
      SIM.erro = (e && e.message) || 'Não foi possível carregar o simulado agora.';
      SIM.erroCodigo = (e && e.codigo) || '';
    }
    return '<div id="met-simulado-raiz">' + simuladoInnerHTML(ctx) + '</div>';
  }

  /* ---------- ações do simulado (timer, salvar, entregar) ---------- */

  var timer = null, salvarTimer = null;

  function pararTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }
  function agendarTimer() {
    if (typeof setTimeout !== 'undefined') setTimeout(iniciarTimer, 0);
  }
  function iniciarTimer() {
    pararTimer();
    if (typeof document === 'undefined' || SIM.fase !== 'prova' || !SIM.aberto) return;
    var tick = function () {
      var el = document.querySelector('#met-cronometro');
      if (!el || SIM.fase !== 'prova') { pararTimer(); return; } // saiu da tela
      var restante = segundosRestantes(SIM.aberto.terminaEm);
      if (restante == null) { pararTimer(); return; }
      el.textContent = formatarTempo(restante);
      el.classList.toggle('met-critico', restante < 300);
      if (restante <= 0 && !SIM.entregando) {
        pararTimer();
        avisar('Tempo esgotado! Entregando seu simulado…');
        entregarSimulado(true);
      }
    };
    tick();
    if (SIM.fase === 'prova') timer = setInterval(tick, 500);
  }

  function chaveLocal(id) { return 'bizu-simulado-' + id; }
  function lerLocal(id) {
    try {
      var bruto = localStorage.getItem(chaveLocal(id));
      var dados = bruto ? JSON.parse(bruto) : null;
      return normalizarRespostas(dados && dados.respostas);
    } catch (e) { return {}; }
  }
  function gravarLocal() {
    if (!SIM.aberto) return;
    try {
      localStorage.setItem(chaveLocal(SIM.aberto.id),
        JSON.stringify({ respostas: SIM.respostas, atualizadoEm: new Date().toISOString() }));
    } catch (e) { /* aparelho sem espaço: o servidor continua sendo a fonte */ }
  }
  function lerRedacaoLocal(id) {
    try { return localStorage.getItem(chaveLocal(id) + '-redacao') || ''; }
    catch (e) { return ''; }
  }
  function gravarRedacaoLocal() {
    if (!SIM.aberto) return;
    try {
      localStorage.setItem(chaveLocal(SIM.aberto.id) + '-redacao', SIM.redacaoTexto || '');
    } catch (e) { /* servidor continua sendo a fonte */ }
  }
  function apagarLocal(id) {
    try {
      localStorage.removeItem(chaveLocal(id));
      localStorage.removeItem(chaveLocal(id) + '-redacao');
    } catch (e) { /* idem */ }
  }

  function repintarSimulado(focoSeletor) {
    if (typeof document === 'undefined') return;
    var raiz = document.querySelector('#met-simulado-raiz');
    if (!raiz) return;
    // Repintar (ex.: marcar uma matéria) não apaga o que a pessoa
    // pesquisou nas listas: guarda por alvo e reaplica o filtro.
    var buscas = {};
    raiz.querySelectorAll('[data-busca-lista]').forEach(function (el) {
      if (el.value) buscas[el.getAttribute('data-busca-lista')] = el.value;
    });
    raiz.innerHTML = simuladoInnerHTML(CTX);
    raiz.querySelectorAll('[data-busca-lista]').forEach(function (el) {
      var valor = buscas[el.getAttribute('data-busca-lista')];
      if (valor) {
        el.value = valor;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    if (SIM.fase === 'prova') iniciarTimer(); else pararTimer();
    if (focoSeletor) {
      var alvo = raiz.querySelector(focoSeletor);
      if (alvo && alvo.focus) alvo.focus();
    }
  }

  function entrarProva(full) {
    SIM.aberto = full;
    // servidor vence em conflito; backup local cobre o que não subiu
    var doServidor = (full && (full.respostasSalvas && typeof full.respostasSalvas === 'object'
      ? full.respostasSalvas : full.respostas)) || {};
    SIM.respostas = mesclarRespostas(lerLocal(full.id), doServidor);
    SIM.redacaoTexto = (full.redacao && full.redacao.texto) || lerRedacaoLocal(full.id);
    var questoes = full.questoes || [];
    SIM.pos = 0;
    for (var i = 0; i < questoes.length; i++) {
      if (SIM.respostas[questoes[i].id] == null) { SIM.pos = i; break; }
      if (i === questoes.length - 1) SIM.pos = i;
    }
    SIM.fase = 'prova';
    SIM.erro = ''; SIM.erroCodigo = '';
    SIM.confirmEntregar = false; SIM.confirmAbandonar = false;
    SIM.avisoSalvarMostrado = false; SIM.entregando = false;
    gravarLocal();
    repintarSimulado();
    agendarTimer(); // se a tela ainda vai entrar no DOM (telaSimulado)
    if (full.aviso) avisar(full.aviso);
    if (full.retomado) avisar('Simulado retomado de onde você parou.');
  }

  function marcarSalvo(texto) {
    if (typeof document === 'undefined') return;
    var el = document.querySelector('[data-metodo-salvo]');
    if (el) el.textContent = texto;
  }
  function agendarSalvar() {
    gravarLocal();
    marcarSalvo('Salvando…');
    if (salvarTimer) clearTimeout(salvarTimer);
    salvarTimer = setTimeout(function () {
      if (!CTX || !SIM.aberto || SIM.fase !== 'prova') return;
      var id = SIM.aberto.id, respostas = Object.assign({}, SIM.respostas);
      Promise.resolve().then(function () { return CTX.api('simuladoSalvar', { id: id, respostas: respostas }); })
        .then(function (r) {
          // tempo esgotou entre o toque e o salvar: o servidor já entregou
          // com as respostas salvas e devolve o resultado (sem erro, p/ a
          // entrega não sofrer rollback) — cai direto na tela de resultado
          if (r && r.expirado && r.resultado) {
            pararTimer();
            apagarLocal(id);
            SIM.resultado = r.resultado;
            SIM.aberto = null;
            SIM.fase = 'resultado';
            repintarSimulado();
            avisar(r.mensagem || 'Tempo esgotado — simulado entregue!');
            return;
          }
          marcarSalvo('Respostas salvas ✓');
        })
        .catch(function () {
          marcarSalvo('Sem conexão pra salvar agora — respostas guardadas neste aparelho.');
          if (!SIM.avisoSalvarMostrado) {
            SIM.avisoSalvarMostrado = true;
            avisar('Não consegui salvar no servidor agora; suas respostas estão guardadas neste aparelho.');
          }
        });
    }, 800);
  }

  // atualiza a prova sem repintar tudo (não rouba o foco de quem tocou)
  function atualizarProvaNoLugar() {
    if (typeof document === 'undefined' || !SIM.aberto) return;
    var questoes = SIM.aberto.questoes || [], q = questoes[SIM.pos] || {};
    var respondidas = Object.keys(SIM.respostas).length;
    document.querySelectorAll('.met-alt').forEach(function (b) {
      b.setAttribute('aria-pressed', String(SIM.respostas[q.id] === Number(b.dataset.i)));
    });
    document.querySelectorAll('.met-num[data-qid]').forEach(function (b, i) {
      var resp = SIM.respostas[questoes[i] && questoes[i].id] != null;
      b.classList.toggle('respondida', resp);
      b.setAttribute('aria-label', 'Questão ' + (i + 1) + (resp ? ', respondida' : ', em branco'));
    });
    var cont = document.querySelector('[data-metodo-respondidas]');
    if (cont) cont.textContent = respondidas + ' de ' + questoes.length + ' respondidas';
    var barra = document.querySelector('[data-metodo-barra]');
    if (barra) barra.style.width = pc(respondidas, questoes.length) + '%';
    var limpar = document.querySelector('[data-metodo="limparResposta"]');
    if (limpar) limpar.disabled = SIM.respostas[q.id] == null;
  }

  async function entregarSimulado(automatico) {
    if (!CTX || !SIM.aberto || SIM.entregando) return;
    pararTimer(); // antes de entregar, o relógio para
    if (salvarTimer) { clearTimeout(salvarTimer); salvarTimer = null; }
    SIM.entregando = true; SIM.confirmEntregar = true;
    repintarSimulado();
    try {
      if (SIM.aberto.redacao && SIM.aberto.redacao.tema) {
        try {
          await CTX.api('simuladoRedacaoSalvar',
            { id: SIM.aberto.id, texto: SIM.redacaoTexto || '' });
        } catch (eRed) { /* entrega segue com o que já estava salvo */ }
      }
      var resultado = await CTX.api('simuladoEntregar', { id: SIM.aberto.id, respostas: SIM.respostas });
      apagarLocal(SIM.aberto.id);
      SIM.resultado = resultado;
      SIM.aberto = null;
      SIM.fase = 'resultado';
      SIM.erro = ''; SIM.erroCodigo = '';
      SIM.entregando = false; SIM.confirmEntregar = false;
      repintarSimulado();
      if (typeof window !== 'undefined') window.scrollTo(0, 0);
      avisar(automatico ? 'Tempo esgotado — simulado entregue!' : 'Simulado entregue! Nota ' + notaBR(resultado.nota) + ' 💀');
    } catch (e) {
      SIM.entregando = false;
      SIM.erro = (e && e.message) || 'Não foi possível entregar agora. Suas respostas estão salvas — tente de novo.';
      SIM.erroCodigo = (e && e.codigo) || '';
      repintarSimulado('[data-metodo="confirmarEntrega"]');
      iniciarTimer(); // se ainda há tempo, o relógio volta
      avisar(SIM.erro);
    }
  }

  async function recarregarStatus() {
    SIM.status = await CTX.api('simuladoStatus');
    SIM.aberto = (SIM.status && SIM.status.aberto) || null;
    SIM.fase = 'montar';
    SIM.confirmAbandonar = false;
  }

  function textoCompartilhar() {
    var r = SIM.resultado || {};
    return r.textoCompartilhar || textoNota(r);
  }
  async function copiarResultado() {
    var texto = textoCompartilhar();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texto);
      } else {
        var area = document.createElement('textarea');
        area.value = texto;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed'; area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      avisar('Resultado copiado! Cola onde quiser 💀');
    } catch (e) {
      avisar('Não consegui copiar automaticamente. Seu resultado: ' + texto);
    }
  }

  /* ---------- delegação de eventos (registrada 1x) ---------- */

  var eventosRegistrados = false;
  function registrarEventos() {
    if (eventosRegistrados || typeof document === 'undefined') return;
    eventosRegistrados = true;

    document.addEventListener('hashchange', function () {
      if (typeof location !== 'undefined' && location.hash !== '#simulado') pararTimer();
    });

    document.addEventListener('change', function (e) {
      var el = e.target.closest && e.target.closest('[data-metodo-change]');
      if (!el || !CTX) return;
      var campo = el.dataset.metodoChange;
      if (campo === 'concurso') {
        SIM.pedido.concursoId = el.value;
        SIM.pedido.distEditada = false;
        repintarSimulado('[data-metodo-change="concurso"]');
      } else if (campo === 'redacaoTema') {
        SIM.pedido.redacaoTema = Number(el.value) || 0;
      } else if (campo === 'dist') {
        SIM.pedido.distribuicao[el.dataset.m] = Math.max(0, Number(el.value) || 0);
        SIM.pedido.distEditada = true;
        repintarSimulado('[data-metodo-change="dist"][data-m="' + CSS.escape(el.dataset.m) + '"]');
      } else if (campo === 'tempo') {
        SIM.pedido.tempoSeg = Number(el.value) || SIM.pedido.tempoSeg;
      } else if (campo === 'materia') {
        var lista = SIM.pedido.materias, i = lista.indexOf(el.value);
        if (el.checked && i < 0) lista.push(el.value);
        if (!el.checked && i >= 0) lista.splice(i, 1);
        SIM.pedido.distEditada = false;
        repintarSimulado('[data-metodo-change="materia"][value="' + CSS.escape(el.value) + '"]');
      }
      // 'meta': só vale ao tocar em Salvar (botão ao lado do select)
    });

    var redacaoTimer = null;
    document.addEventListener('input', function (e) {
      var el = e.target.closest && e.target.closest('[data-metodo-redacao]');
      if (!el || !CTX || !SIM.aberto || SIM.fase !== 'prova') return;
      SIM.redacaoTexto = el.value;
      gravarRedacaoLocal();
      var pal = document.querySelector('[data-metodo-redacao-palavras]');
      if (pal) {
        var n = contarPalavras(SIM.redacaoTexto);
        pal.textContent = n + (n === 1 ? ' palavra' : ' palavras');
      }
      var salvo = document.querySelector('[data-metodo-redacao-salvo]');
      if (salvo) salvo.textContent = 'Salvando…';
      if (redacaoTimer) clearTimeout(redacaoTimer);
      redacaoTimer = setTimeout(function () {
        if (!CTX || !SIM.aberto || SIM.fase !== 'prova') return;
        var id = SIM.aberto.id, texto = SIM.redacaoTexto;
        Promise.resolve().then(function () {
          return CTX.api('simuladoRedacaoSalvar', { id: id, texto: texto });
        }).then(function (r) {
          if (r && r.expirado && r.resultado) {
            pararTimer();
            apagarLocal(id);
            SIM.resultado = r.resultado;
            SIM.aberto = null;
            SIM.fase = 'resultado';
            repintarSimulado();
            avisar(r.mensagem || 'Tempo esgotado — simulado entregue!');
            return;
          }
          var el2 = document.querySelector('[data-metodo-redacao-salvo]');
          if (el2) el2.textContent = 'Redação salva ✓';
        }).catch(function () {
          var el2 = document.querySelector('[data-metodo-redacao-salvo]');
          if (el2) el2.textContent = 'Sem conexão — texto guardado neste aparelho.';
        });
      }, 800);
    });

    document.addEventListener('click', async function (e) {
      var b = e.target.closest && e.target.closest('[data-metodo]');
      if (!b || !CTX) return;
      var acao = b.dataset.metodo;
      try {
        if (acao === 'salvarMeta') {
          var card = b.closest('.met-card');
          var select = card && card.querySelector('[data-metodo-change="meta"]');
          var meta = select ? Number(select.value) : 0;
          if (!meta) return;
          b.disabled = true;
          await CTX.api('metodoDefinirMeta', { meta: meta });
          avisar('Meta atualizada: ' + meta + ' questões por dia 🎯');
          if (CTX.recarregarPainel) CTX.recarregarPainel();
          else if (CTX.ir) CTX.ir('inicio');
        } else if (acao === 'tentarRevisao') {
          var raizRev = document.querySelector('#met-revisao-raiz');
          if (raizRev) raizRev.outerHTML = await telaRevisao(CTX);
        } else if (acao === 'comecarRevisaoTopico') {
          b.disabled = true;
          var filaTop = await CTX.api('revisaoFilaTopico',
            { materia: b.dataset.materia, assunto: b.dataset.assunto });
          var idsTop = (filaTop && filaTop.ids) || [];
          if (!idsTop.length) {
            b.disabled = false;
            avisar('Nenhuma errada vencida desse tópico agora. Você está em dia 💀');
            return;
          }
          CTX.estudar({ simuladoIds: idsTop,
            nomeCaderno: 'Revisão · ' + b.dataset.assunto + ' (' + b.dataset.materia + ')' });
        } else if (acao === 'comecarRevisao') {
          b.disabled = true;
          REV.erro = ''; REV.erroCodigo = '';
          var grupoRev = b.dataset.grupo
            ? (grupoPorChave(REV.resumo, b.dataset.grupo)
              || { chave: b.dataset.grupo, rotulo: b.dataset.rotulo || 'Revisão das erradas' })
            : null;
          var pedidoRev = pedidoRevisao(grupoRev, REV.sessaoMax);
          var fila = await CTX.api('revisaoFila',
            { limite: pedidoRev.limite, grupo: pedidoRev.grupo });
          var ids = (fila && fila.ids) || ((fila && fila.itens) || []).map(function (item) {
            return item && (item.id != null ? item.id : item.questaoId);
          }).filter(function (id) { return id != null; });
          if (!ids.length) {
            b.disabled = false;
            avisar('Nenhuma questão vencida pra revisar agora. Você está em dia 💀');
            return;
          }
          CTX.estudar({ simuladoIds: ids,
            nomeCaderno: (fila && fila.grupo && fila.grupo.rotulo) || pedidoRev.titulo });
        } else if (acao === 'abaSimulado') {
          SIM.aba = b.dataset.v === 'montar' ? 'montar' : 'disponiveis';
          repintarSimulado('[data-metodo="abaSimulado"][data-v="' + SIM.aba + '"]');
        } else if (acao === 'montarConcurso') {
          SIM.pedido.fonte = 'concurso';
          SIM.pedido.concursoId = b.dataset.v;
          SIM.pedido.distEditada = false;
          SIM.aba = 'montar';
          repintarSimulado('[data-metodo="comecarSimulado"]');
          if (typeof window !== 'undefined') window.scrollTo(0, 0);
        } else if (acao === 'formato') {
          SIM.pedido.formato = b.dataset.v === 'prova' ? 'prova' : 'treino';
          if (SIM.pedido.formato === 'prova') {
            if ([80, 100, 120].indexOf(SIM.pedido.quantidade) < 0) SIM.pedido.quantidade = 80;
            SIM.pedido.tempoSeg = 14400;
            SIM.pedido.redacao = true;
          } else {
            if (SIM.pedido.quantidade > 80) SIM.pedido.quantidade = 20;
            SIM.pedido.tempoSeg = temposPara(SIM.pedido.quantidade)[1];
            SIM.pedido.redacao = false;
          }
          SIM.pedido.distEditada = false;
          repintarSimulado('[data-metodo="formato"][data-v="' + SIM.pedido.formato + '"]');
        } else if (acao === 'redacaoToggle') {
          SIM.pedido.redacao = b.dataset.v === 'sim';
          repintarSimulado('[data-metodo="redacaoToggle"][data-v="' + b.dataset.v + '"]');
        } else if (acao === 'distIgual') {
          SIM.pedido.distEditada = false;
          repintarSimulado('[data-metodo="distIgual"]');
        } else if (acao === 'fonte') {
          SIM.pedido.fonte = b.dataset.v;
          SIM.pedido.distEditada = false;
          repintarSimulado('[data-metodo="fonte"][data-v="' + b.dataset.v + '"]');
        } else if (acao === 'quantidade') {
          SIM.pedido.quantidade = Number(b.dataset.v) || 20;
          if (SIM.pedido.formato !== 'prova') {
            var tempos = temposPara(SIM.pedido.quantidade);
            if (tempos.indexOf(SIM.pedido.tempoSeg) < 0) SIM.pedido.tempoSeg = tempos[1];
          }
          repintarSimulado('[data-metodo="quantidade"][data-v="' + b.dataset.v + '"]');
        } else if (acao === 'comecarModelo') {
          SIM.ocupado = true; SIM.erro = ''; SIM.erroCodigo = '';
          repintarSimulado();
          try {
            var fullModelo = await CTX.api('simuladoModeloIniciar', { modelo: b.dataset.v });
            SIM.ocupado = false;
            entrarProva(fullModelo);
          } catch (errModelo) {
            SIM.ocupado = false;
            SIM.erro = (errModelo && errModelo.message) || 'Não foi possível começar o simulado agora.';
            SIM.erroCodigo = (errModelo && errModelo.codigo) || '';
            repintarSimulado();
            avisar(SIM.erro);
          }
        } else if (acao === 'comecarSimulado') {
          var p = SIM.pedido;
          if (p.fonte === 'concurso' && !p.concursoId) { avisar('Selecione o concurso do simulado.'); return; }
          if (p.fonte === 'materias' && !p.materias.length) { avisar('Marque pelo menos uma matéria.'); return; }
          var pedido = { quantidade: p.quantidade, tempoSeg: p.tempoSeg };
          if (p.fonte === 'concurso') pedido.concursoId = p.concursoId;
          if (p.fonte === 'materias') pedido.materias = p.materias.slice();
          if (p.formato === 'prova') {
            pedido.redacao = !!p.redacao;
            pedido.redacaoTema = p.redacaoTema || 0;
            var ddPedido = distribuicaoAtual(CTX);
            if (ddPedido.materias.length) pedido.distribuicao = ddPedido.dist;
          }
          SIM.ocupado = true; SIM.erro = ''; SIM.erroCodigo = '';
          repintarSimulado();
          try {
            var full = await CTX.api('simuladoIniciar', { pedido: pedido });
            SIM.ocupado = false;
            entrarProva(full);
          } catch (err) {
            SIM.ocupado = false;
            SIM.erro = (err && err.message) || 'Não foi possível começar o simulado agora.';
            SIM.erroCodigo = (err && err.codigo) || '';
            repintarSimulado('[data-metodo="comecarSimulado"]');
            avisar(SIM.erro);
          }
        } else if (acao === 'continuarSimulado') {
          if (SIM.aberto && (SIM.aberto.questoes || []).length) {
            entrarProva(SIM.aberto); // status já traz o simulado completo
          } else {
            // sem questões no status: iniciar retoma o aberto no servidor
            SIM.ocupado = true; repintarSimulado();
            try {
              var retomado = await CTX.api('simuladoIniciar', { pedido: {} });
              SIM.ocupado = false;
              entrarProva(retomado);
            } catch (err2) {
              SIM.ocupado = false;
              SIM.erro = (err2 && err2.message) || 'Não foi possível retomar o simulado agora.';
              SIM.erroCodigo = (err2 && err2.codigo) || '';
              repintarSimulado();
              avisar(SIM.erro);
            }
          }
        } else if (acao === 'abandonarSimulado') {
          if (!SIM.confirmAbandonar) {
            SIM.confirmAbandonar = true;
            repintarSimulado('[data-metodo="abandonarSimulado"]');
            return;
          }
          SIM.ocupado = true; repintarSimulado();
          try {
            var idAbandonado = SIM.aberto && SIM.aberto.id;
            await CTX.api('simuladoAbandonar', { id: idAbandonado });
            apagarLocal(idAbandonado);
            SIM.ocupado = false; SIM.erro = ''; SIM.erroCodigo = '';
            await recarregarStatus();
            repintarSimulado();
            avisar('Simulado abandonado.');
          } catch (err3) {
            SIM.ocupado = false;
            SIM.erro = (err3 && err3.message) || 'Não foi possível abandonar agora.';
            SIM.erroCodigo = (err3 && err3.codigo) || '';
            repintarSimulado();
            avisar(SIM.erro);
          }
        } else if (acao === 'alternativa') {
          var q = (SIM.aberto.questoes || [])[SIM.pos];
          if (!q) return;
          SIM.respostas[q.id] = Number(b.dataset.i);
          SIM.confirmEntregar = false;
          atualizarProvaNoLugar();
          agendarSalvar();
        } else if (acao === 'limparResposta') {
          var q2 = (SIM.aberto.questoes || [])[SIM.pos];
          if (!q2) return;
          delete SIM.respostas[q2.id];
          SIM.confirmEntregar = false;
          atualizarProvaNoLugar();
          agendarSalvar();
        } else if (acao === 'irQuestao' || acao === 'anterior' || acao === 'proxima') {
          var totalQ = (SIM.aberto.questoes || []).length;
          var limitePos = SIM.aberto.redacao && SIM.aberto.redacao.tema ? totalQ : totalQ - 1;
          if (acao === 'irQuestao') SIM.pos = Math.min(limitePos, Number(b.dataset.i) || 0);
          if (acao === 'anterior') SIM.pos = Math.max(0, SIM.pos - 1);
          if (acao === 'proxima') SIM.pos = Math.min(limitePos, SIM.pos + 1);
          SIM.confirmEntregar = false;
          repintarSimulado('.met-questao-titulo');
        } else if (acao === 'entregar') {
          SIM.confirmEntregar = true;
          repintarSimulado('[data-metodo="confirmarEntrega"]');
        } else if (acao === 'voltarProva') {
          SIM.confirmEntregar = false;
          repintarSimulado('[data-metodo="entregar"]');
        } else if (acao === 'confirmarEntrega') {
          await entregarSimulado(false);
        } else if (acao === 'copiarResultado') {
          await copiarResultado();
        } else if (acao === 'compartilharResultado') {
          if (navigator.share) {
            try {
              await navigator.share({ title: 'Meu simulado no Bizu Militar', text: textoCompartilhar() });
            } catch (errShare) { /* aluno cancelou o compartilhamento */ }
          } else {
            await copiarResultado();
          }
        } else if (acao === 'novoSimulado') {
          SIM.resultado = null; SIM.erro = ''; SIM.erroCodigo = '';
          SIM.pedido = SIM.pedido || pedidoPadrao();
          try { await recarregarStatus(); } catch (err4) {
            SIM.fase = 'montar'; SIM.aberto = null;
            SIM.erro = (err4 && err4.message) || 'Não foi possível carregar o simulado agora.';
            SIM.erroCodigo = (err4 && err4.codigo) || '';
          }
          repintarSimulado();
          if (typeof window !== 'undefined') window.scrollTo(0, 0);
        }
      } catch (errGeral) {
        // salvar meta / começar revisão e afins: erro em PT, sem quebrar a tela
        var mensagem = (errGeral && errGeral.message) || 'Algo deu errado. Tente de novo.';
        if (acao === 'comecarRevisao') {
          REV.erro = mensagem;
          REV.erroCodigo = (errGeral && errGeral.codigo) || '';
          var erroEl = document.querySelector('[data-metodo-erro]');
          if (erroEl) {
            erroEl.innerHTML = escPadrao(mensagem)
              + (((REV.erroCodigo === 'plano' || REV.erroCodigo === 'limite') && !temProCtx(null))
                ? ' <a href="#planos"><b>Conhecer o plano Pro</b></a>' : '');
          }
          b.disabled = false;
        }
        if (acao === 'salvarMeta') b.disabled = false;
        avisar(mensagem);
      }
    });
  }
  registrarEventos();

  var BizuMetodo = {
    cardsHTML: cardsHTML,
    cardHojeHTML: function (resumo, ctx) { guardarCtx(ctx); return resumo ? cardHoje(resumo, ctx) : ''; },
    cardRevisaoHTML: function (resumo, ctx) { guardarCtx(ctx); return resumo ? cardRevisao(resumo, ctx) : ''; },
    cardFracoHTML: function (resumo, ctx) { guardarCtx(ctx); return resumo ? cardFraco(resumo, ctx) : ''; },
    cardSimuladoHTML: function (resumo, ctx) { guardarCtx(ctx); return resumo ? cardSimulado(resumo, ctx) : ''; },
    secaoPainelHTML: secaoPainelHTML,
    telaSimulado: telaSimulado,
    telaRevisao: telaRevisao,
    // helpers puros (teste no node)
    formatarTempo: formatarTempo,
    rotuloTempo: rotuloTempo,
    temposPara: temposPara,
    textoNota: textoNota,
    notaBR: notaBR,
    dataCurta: dataCurta,
    opcoesMeta: opcoesMeta,
    percentualDe: percentualDe,
    contarRespostas: contarRespostas,
    mesclarRespostas: mesclarRespostas,
    agruparTopicos: agruparTopicos,
    cursosDoAluno: cursosDoAluno,
    cursoPrincipal: cursoPrincipal,
    nomeCurso: nomeCurso,
    gruposRevisao: gruposRevisao,
    teaserFracoHTML: teaserFracoHTML,
    revisaoInnerHTML: revisaoInnerHTML,
    resultadoHTML: resultadoHTML,
    cardFracoHTML: cardFraco,
    grupoPorChave: grupoPorChave,
    pedidoRevisao: pedidoRevisao,
    linhaGrupoRevisao: linhaGrupoRevisao,
    montarCards: cardsHTML,
    montarSecaoPainel: secaoPainelHTML,
    _ctx: null,
    _sim: SIM,
    _distIgual: distIgual,
    _somaDist: somaDist,
    _contarPalavras: contarPalavras,
    _montarHTML: montarHTML,
    _provaHTML: provaHTML,
    _destinoAula: destinoAula,
    _botaoAula: botaoAula,
  };
  if (typeof window !== 'undefined') window.BizuMetodo = BizuMetodo;
  if (typeof module !== 'undefined' && module.exports) module.exports = BizuMetodo;
})();
