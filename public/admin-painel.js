/* Painel ADMIN do Bizu Militar — diferente do painel do aluno.
   Quem entra como admin cai em #admin e vê: faixa escura "PAINEL ADMIN",
   abas (Visão geral | Questões | Aulas | Editais | Notícias | Usuários |
   Pagamentos | Configurações) e, na Visão geral, o dashboard de métricas
   (api('adminMetricas') -> RPC admin_metricas, migration-admin-metricas.sql).
   As telas de edição continuam sendo as do app.js (admin.questoes, admin.aulas
   etc.); este módulo só reorganiza a casca e monta o dashboard.
   Importar prova/planilha continuam dentro da aba Questões (botões lá).
   Se a RPC de métricas ainda não existir no banco (migration não rodada),
   o dashboard cai para os números que api('admin') já trazia.
   Também registra a visita da sessão (1x, sem dado pessoal) para as
   métricas de visitas. A lógica de montar é pura (montar) para testar. */
(function () {
  'use strict';

  var escPadrao = function (v) {
    return String(v == null ? '' : v).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var num = function (v) { return Number(v || 0).toLocaleString('pt-BR'); };
  var reaisPadrao = function (v) {
    return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };
  var quandoPadrao = function (t) { return t ? new Date(t).toLocaleDateString('pt-BR') : ''; };

  /* ---------- abas ---------- */
  // chave = abaAdmin do app.js; prova/importar moram dentro de Questões.
  var ABAS = [
    ['visao', 'Visão geral'],
    ['questoes', 'Questões'],
    ['aulas', 'Aulas'],
    ['concursos', 'Editais'],
    ['noticias', 'Notícias'],
    ['alunos', 'Usuários'],
    ['pedidos', 'Pagamentos'],
    ['config', 'Configurações'],
  ];
  var ABA_DA_TELA = { prova: 'questoes', importar: 'questoes' };

  function abas(abaAtual, pedidosAguardando, esc) {
    esc = esc || escPadrao;
    var atual = ABA_DA_TELA[abaAtual] || abaAtual;
    return ABAS.map(function (par) {
      var k = par[0], rotulo = par[1];
      if (k === 'pedidos' && pedidosAguardando) rotulo += ' (' + pedidosAguardando + ')';
      return '<button aria-selected="' + (atual === k) + '" data-c="abaAdmin" data-k="' + k + '">' + esc(rotulo) + '</button>';
    }).join('');
  }

  function topo(esc) {
    esc = esc || escPadrao;
    return '<section class="faixa adm-topo"><p class="adm-etiqueta">Área restrita</p>' +
      '<h1>PAINEL ADMIN</h1>' +
      '<p class="adm-sub">Métricas do site e edição de questões, aulas, editais, notícias, usuários, pagamentos e configurações.</p></section>';
  }

  /* ---------- dashboard (Visão geral) ---------- */
  function cartao(rotulo, valor, detalhe) {
    return '<div class="caixa adm-cartao"><span class="adm-rotulo">' + rotulo + '</span>' +
      '<b class="adm-valor">' + valor + '</b>' +
      (detalhe ? '<span class="peq cinza">' + detalhe + '</span>' : '') + '</div>';
  }

  function grafico(serie, esc) {
    // barras duplas por dia: visitas (clara) e cadastros novos (amarela)
    var max = 1;
    serie.forEach(function (d) { max = Math.max(max, d.visitas || 0, d.novos || 0, d.respostas || 0); });
    var barras = serie.map(function (d) {
      var h = function (v) { return Math.max(v ? 4 : 0, Math.round((v || 0) / max * 100)); };
      return '<div class="adm-dia" title="' + esc(d.dia.split('-').reverse().join('/')) +
        ': ' + num(d.visitas) + ' visitas, ' + num(d.novos) + ' cadastros, ' + num(d.respostas) + ' respostas">' +
        '<div class="adm-barras"><i class="adm-b-visita" style="height:' + h(d.visitas) + '%"></i>' +
        '<i class="adm-b-novo" style="height:' + h(d.novos) + '%"></i></div>' +
        '<span>' + esc(String(d.dia).slice(8)) + '</span></div>';
    }).join('');
    var rotulo = serie.map(function (d) {
      return d.dia.slice(8) + '/' + d.dia.slice(5, 7) + ': ' + (d.visitas || 0) + ' visitas, ' + (d.novos || 0) + ' cadastros';
    }).join('; ');
    return '<div class="adm-grafico" role="img" aria-label="Últimos 14 dias. ' + esc(rotulo) + '">' + barras + '</div>' +
      '<p class="peq cinza adm-legenda"><i class="adm-ponto adm-b-visita"></i> visitas ' +
      '<i class="adm-ponto adm-b-novo"></i> cadastros novos</p>';
  }

  // ADM = resposta de api('admin'); MET = resposta de api('adminMetricas') ou null.
  // aj = ajudantes do app.js {esc, reais, quando, n1, avatar}.
  function montar(ADM, MET, aj) {
    aj = aj || {};
    var esc = aj.esc || escPadrao;
    var reais = aj.reais || reaisPadrao;
    var quando = aj.quando || quandoPadrao;
    var avatar = aj.avatar || function (nome) {
      return '<span class="avatar pequena">' + esc((String(nome || '?').trim() || '?')[0].toUpperCase()) + '</span>';
    };
    var n = (ADM && ADM.numeros) || {};

    if (!MET) {
      // migration-admin-metricas.sql ainda não rodada: mostra o que já existia.
      var dias = (ADM && ADM.dias) || [];
      var serie = dias.map(function (d) { return { dia: d.dia, novos: d.novos, visitas: 0, respostas: 0 }; });
      return '<div class="adm-grade">' +
        cartao('Usuários cadastrados', num(n.alunos), num(n.novos) + ' novos em 7 dias') +
        cartao('Estudaram em 7 dias', num(n.ativos), 'responderam questão') +
        cartao('Assinantes Total', num(n.assinantes), reais(n.recebido) + ' recebidos em 30 dias') +
        cartao('Questões no banco', num(n.questoes), num(n.respostas) + ' respostas · ' + num(n.noticias) + ' notícias') +
        '</div>' +
        '<div class="caixa adm-bloco"><h2>Cadastros nos últimos 14 dias</h2>' + grafico(serie, esc) +
        '<p class="peq cinza">Rode a migration-admin-metricas.sql no Supabase para ligar visitas, receita total, simulados do Caveira e o resto das métricas.</p></div>' +
        ultimosUsuarios(((ADM && ADM.alunos) || []).filter(function (a) { return !a.admin; }).slice(0, 5), esc, quando, avatar) +
        atalhos(ADM);
    }

    var u = MET.usuarios || {}, e = MET.estudo || {}, v = MET.visitas || {},
        d = MET.dinheiro || {}, c = MET.conteudo || {};
    var paginas = (v.paginas7 || []).map(function (p) {
      return '<div class="item"><span><b>#' + esc(p.pagina) + '</b></span><span class="peq cinza">' + num(p.total) + ' visitas em 7 dias</span></div>';
    }).join('');
    var ultimosPag = (d.ultimos || []).map(function (p) {
      var forma = { pix: 'Pix', cartao: 'Cartão', auto: 'Renovação' }[p.forma] || p.forma || '';
      return '<div class="item"><span class="selo">' + esc(forma) + '</span><span><b>' + esc(p.nome) + '</b>, ' + reais(p.valor) +
        '<br><span class="peq cinza">' + quando(p.t) + '</span></span>' +
        '<span class="selo ' + (p.situacao === 'aprovado' ? 'ok' : 'nao') + '">' +
        esc({ aprovado: 'Liberado', estornado: 'Devolvido', conferir: 'Conferir' }[p.situacao] || p.situacao || '') + '</span></div>';
    }).join('');

    return '<div class="adm-grade">' +
      cartao('Usuários cadastrados', num(u.total), '+' + num(u.novosHoje) + ' hoje · +' + num(u.novos7) + ' em 7 dias') +
      cartao('Visitas hoje', num(v.hoje), num(v.unicosHoje) + ' visitantes únicos · ' + num(v.dias7) + ' em 7 dias') +
      cartao('Ativos hoje', num(u.ativosHoje), 'responderam questão · ' + num(u.ativos7) + ' em 7 dias') +
      cartao('Entraram logados hoje', num(u.entraramHoje), num(u.entraram7) + ' em 7 dias') +
      cartao('Assinantes Total', num(u.assinantes), num(u.renovacoes) + ' renovações automáticas ativas') +
      cartao('Receita (30 dias)', reais(d.recebido30), reais(d.recebidoTotal) + ' no total · ' + num(d.pagamentosAprovados) + ' pagamentos aprovados') +
      cartao('Questões respondidas hoje', num(e.respostasHoje), num(e.respostasTotal) + ' no total · ' + num(e.acertosPct) + '% de acertos') +
      cartao('Simulados do Caveira', num(e.simuladosTotal), num(e.simuladosHoje) + ' hoje · ' + num(e.simulados7) + ' em 7 dias') +
      '</div>' +
      '<div class="caixa adm-bloco"><h2>Últimos 14 dias</h2>' + grafico(MET.serie14 || [], esc) + '</div>' +
      '<div class="dupla adm-bloco">' +
        '<div>' + ultimosUsuarios(MET.ultimosUsuarios || [], esc, quando, avatar) + '</div>' +
        '<div><h2>Últimos pagamentos</h2><div style="margin-top:10px">' +
          (ultimosPag || '<p class="cinza">Nenhum pagamento ainda.</p>') + '</div>' +
          (d.pedidosAguardando ? '<p style="margin-top:12px"><button class="sol mini" data-c="abaAdmin" data-k="pedidos">' +
            num(d.pedidosAguardando) + ' pedido(s) aguardando conferência</button></p>' : '') +
        '</div>' +
      '</div>' +
      '<div class="dupla adm-bloco">' +
        '<div><h2>Conteúdo do site</h2><div style="margin-top:10px">' +
          linhaConteudo('Questões', num(c.questoes) + ' (' + num(c.questoesPremium) + ' premium)', 'questoes') +
          linhaConteudo('Aulas e PDFs', num(c.aulas), 'aulas') +
          linhaConteudo('Editais', num(c.editais), 'concursos') +
          linhaConteudo('Notícias', num(c.noticias), 'noticias') +
          linhaConteudo('Comentários', num(e.comentarios), null) +
        '</div></div>' +
        '<div><h2>Páginas de entrada (7 dias)</h2><div style="margin-top:10px">' +
          (paginas || '<p class="cinza">Nenhuma visita registrada ainda. As visitas começam a contar a partir de agora.</p>') +
          '<p class="peq cinza" style="margin-top:10px">' + num(v.dias30) + ' visitas em 30 dias · ' + num(v.unicos30) + ' visitantes únicos</p>' +
        '</div></div>' +
      '</div>' + atalhos(ADM);
  }

  function linhaConteudo(rotulo, valor, aba) {
    return '<div class="item"><span><b>' + rotulo + '</b></span><span class="peq cinza">' + valor + '</span>' +
      (aba ? '<button class="mini" data-c="abaAdmin" data-k="' + aba + '">Editar</button>' : '') + '</div>';
  }

  function ultimosUsuarios(lista, esc, quando, avatar) {
    var itens = lista.map(function (a) {
      return '<div class="item">' + avatar(a.nome, a.foto, 'pequena') +
        '<span><b>' + esc(a.nome) + '</b> <span class="selo ' + (a.total ? 'preto' : '') + '">' +
        (a.admin ? 'Admin' : a.total ? 'Total' : 'Grátis') + '</span><br><span class="peq cinza">' + esc(a.email) +
        (a.resolvidas != null ? ' · ' + num(a.resolvidas) + ' respostas' : '') + '</span></span>' +
        '<span class="peq cinza">' + quando(a.desde) + '</span></div>';
    }).join('');
    return '<h2>Últimos usuários cadastrados</h2><div style="margin-top:10px">' +
      (itens || '<p class="cinza">Ninguém se cadastrou ainda.</p>') + '</div>';
  }

  function atalhos(ADM) {
    var pedidos = (ADM && ADM.pedidos && ADM.pedidos.length) || 0;
    return '<div class="bloco linha"><button class="sol" data-c="novaNoticia">Escrever notícia</button>' +
      '<button data-c="abaAdmin" data-k="questoes">Nova questão</button>' +
      '<button data-c="abaAdmin" data-k="config">Configurações e preços</button>' +
      (pedidos ? '<button data-c="abaAdmin" data-k="pedidos">' + pedidos + ' pedido(s) aguardando</button>' : '') +
      '</div>';
  }

  /* ---------- visita da sessão (sem dado pessoal) ---------- */
  function idVisitante() {
    try {
      var id = localStorage.getItem('bizu-visitante');
      if (id && /^[A-Za-z0-9_-]{8,64}$/.test(id)) return id;
      var bytes = new Uint8Array(16);
      (window.crypto || {}).getRandomValues ? crypto.getRandomValues(bytes)
        : bytes.forEach(function (_, i) { bytes[i] = Math.floor(Math.random() * 256); });
      id = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      localStorage.setItem('bizu-visitante', id);
      return id;
    } catch (e) { return null; }
  }

  // Chama 1x por sessão do navegador. Nunca quebra o site: erro é ignorado
  // (ex.: migration ainda não rodada). Não registra na prévia nem em /admin.
  function registrarVisita(apiFn) {
    try {
      if (window.PREVIA || typeof apiFn !== 'function') return;
      if (/\/admin(\.html)?$/.test(location.pathname)) return;
      if (sessionStorage.getItem('bizu-visita-registrada')) return;
      var visitante = idVisitante();
      if (!visitante) return;
      var pagina = (location.hash.slice(1).split('-')[0] || 'inicio')
        .toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'inicio';
      sessionStorage.setItem('bizu-visita-registrada', '1');
      var r = apiFn('registrarVisita', { visitante: visitante, pagina: pagina });
      if (r && r.catch) r.catch(function () {});
    } catch (e) { /* visita é opcional */ }
  }

  window.BizuAdmin = {
    ABAS: ABAS, abas: abas, topo: topo, montar: montar,
    grafico: grafico, registrarVisita: registrarVisita,
  };
})();
