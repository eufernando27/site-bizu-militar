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
  // Busca ao vivo (busca-lista.js) só em lista longa, pra não inchar o painel.
  var buscaLista = function (mostra, o) {
    return mostra && typeof window !== 'undefined' && window.BizuBusca
      ? window.BizuBusca.campo(o) : '';
  };

  /* ---------- abas ---------- */
  // chave = abaAdmin do app.js; prova/importar moram dentro de Questões.
  var ABAS = [
    ['visao', 'Visão geral'],
    ['questoes', 'Questões'],
    ['provaspdf', 'Provas anteriores'],
    ['aulas', 'Aulas'],
    ['concursos', 'Editais'],
    ['noticias', 'Notícias'],
    ['novidades', 'Novidades'],
    ['emails', 'E-mails'],
    ['alunos', 'Usuários'],
    ['visitas', 'Visitas e IPs'],
    ['ranking', 'Ranking anti-fraude'],
    ['pedidos', 'Pagamentos'],
    ['config', 'Configurações'],
  ];
  var ABA_DA_TELA = { prova: 'questoes', importar: 'questoes' };
  // provaspdf = PDFs de provas anteriores (upload exclusivo do admin)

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
        cartao('Assinantes Pro', num(n.assinantes), reais(n.recebido) + ' recebidos em 30 dias') +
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
      cartao('Assinantes Pro', num(u.assinantes), num(u.renovacoes) + ' renovações automáticas ativas') +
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
        (a.admin ? 'Admin' : a.total ? 'Pro' : 'Grátis') + '</span><br><span class="peq cinza">' + esc(a.email) +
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

  /* ---------- Visitas e IPs (migration-admin-ip-pagamentos.sql) ---------- */
  var dataHora = function (t) { return t ? new Date(t).toLocaleString('pt-BR') : '—'; };
  // hora curta pra linha compacta: relativa se recente, senão dd/mm hh:mm
  var horaCurta = function (t) {
    if (!t) return '—';
    var d = new Date(t), min = Math.floor((Date.now() - d.getTime()) / 60000);
    if (min < 1) return 'agora';
    if (min < 60) return 'há ' + min + ' min';
    if (min < 1440) return 'há ' + Math.floor(min / 60) + 'h';
    if (min < 10080) return 'há ' + Math.floor(min / 1440) + 'd';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' +
      d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };
  var ouTraco = function (v, fmt) { return v == null ? '—' : fmt(v); };

  function montarVisitas(V, aj) {
    aj = aj || {}; var esc = aj.esc || escPadrao;
    if (!V) return '<div class="caixa adm-bloco"><h2>Visitas e IPs</h2>' +
      '<p class="cinza">Ainda não ligado: rode a migration-admin-ip-pagamentos.sql e publique a Edge Function <code>visitas</code>. ' +
      'O IP é capturado no servidor a partir daí — visitas antigas não têm IP.</p></div>';
    var r = V.resumo || {};
    var top = (V.topIps || []).map(function (x) {
      return '<div class="item"><span><b>' + esc(x.ip) + '</b>' +
        (x.bloqueado ? ' <span class="selo nao">Bloqueado</span>' : '') +
        '<br><span class="peq cinza">' + esc([x.cidade, x.pais].filter(Boolean).join(', ') || 'local não informado') +
        ' · última ' + dataHora(x.ultima) + ' · ' + num(x.logados) + ' logado(s)</span></span>' +
        '<span class="peq cinza">' + num(x.total) + ' visitas</span>' +
        '<button class="mini" data-c="' + (x.bloqueado ? 'desbloquearIp' : 'bloquearIp') +
        '" data-ip="' + esc(x.ip) + '">' + (x.bloqueado ? 'Desbloquear' : 'Bloquear') + '</button></div>';
    }).join('');
    // histórico abreviado: últimas 10 por padrão, "Ver mais" expande +20
    var todasRecentes = V.recentes || [];
    var mostrar = Math.max(10, aj.mostrarRecentes || 10);
    var recentes = todasRecentes.slice(0, mostrar).map(function (x) {
      var quem = x.email ? (x.nome || x.email) : 'visitante';
      var detalhe = dataHora(x.t) + (x.email ? ' · ' + x.email : '') +
        ' · ' + ([x.cidade, x.pais].filter(Boolean).join(', ') || 'local não informado');
      return '<div class="item" title="' + esc(detalhe) + '"><span><b>' + esc(x.ip || 'sem IP (antiga)') + '</b>' +
        (x.bloqueado ? ' <span class="selo nao">Bloqueado</span>' : '') +
        ' <span class="peq cinza">#' + esc(x.pagina) + ' · ' + esc(quem) + '</span></span>' +
        '<span class="peq cinza">' + horaCurta(x.t) + '</span></div>';
    }).join('');
    var rodapeRecentes = todasRecentes.length > 10
      ? '<div class="linha" style="margin-top:10px;align-items:center">' +
        '<span class="peq cinza">Mostrando ' + Math.min(mostrar, todasRecentes.length) +
        ' de ' + todasRecentes.length + (todasRecentes.length >= 100 ? ' mais recentes' : '') + '</span>' +
        (mostrar < todasRecentes.length
          ? '<button class="mini" data-c="verMaisVisitas">Ver mais</button>' : '') +
        (mostrar > 10
          ? '<button class="mini" data-c="mostrarMenosVisitas">Mostrar menos</button>' : '') +
        '</div>'
      : '';
    var bloqueados = (V.bloqueados || []).map(function (x) {
      return '<div class="item"><span><b>' + esc(x.ip) + '</b><br><span class="peq cinza">' +
        esc(x.motivo || 'sem motivo') + ' · ' + dataHora(x.t) + '</span></span>' +
        '<button class="mini" data-c="desbloquearIp" data-ip="' + esc(x.ip) + '">Desbloquear</button></div>';
    }).join('');
    return '<div class="adm-grade">' +
      cartao('Visitas (' + num(V.dias) + ' dias)', num(r.visitas), num(r.comIp) + ' com IP registrado') +
      cartao('IPs únicos', num(r.ipsUnicos), 'no período') +
      cartao('Visitas antigas sem IP', num(r.semIpAntigas),
        r.primeiroIpEm ? 'IP só daqui pra frente (desde ' + dataHora(r.primeiroIpEm) + ')' : 'IP só daqui pra frente') +
      '</div>' +
      '<div class="caixa adm-bloco"><h2>Buscar por IP ou e-mail</h2>' +
      '<div class="linha" style="margin-top:10px"><input id="busca-ip" type="search" placeholder="Ex.: 187.45 ou aluno@email.com" style="flex:1">' +
      '<button class="sol" data-c="buscarIp">Buscar</button>' +
      [7, 30, 90].map(function (d) {
        return '<button data-c="periodoVisitas" data-dias="' + d + '" aria-selected="' + (V.dias === d) + '">' + d + ' dias</button>';
      }).join('') + '</div>' +
      '<p class="peq cinza" style="margin-top:8px">IP guardado por até 90 dias e depois anonimizado (LGPD). Bloquear um IP impede o registro de visitas dele.</p></div>' +
      '<div class="dupla adm-bloco"><div><h2>Top IPs</h2><div style="margin-top:10px">' +
        (top || '<p class="cinza">Nenhum IP registrado ainda no período.</p>') + '</div></div>' +
      '<div><h2>IPs bloqueados</h2><div style="margin-top:10px">' +
        (bloqueados || '<p class="cinza">Nenhum IP bloqueado.</p>') + '</div></div></div>' +
      '<div class="caixa adm-bloco"><h2>Visitas recentes</h2><div style="margin-top:10px">' +
        (recentes || '<p class="cinza">Nenhuma visita no período/busca.</p>') + '</div>' +
        rodapeRecentes + '</div>';
  }

  /* ---------- Métricas de pagamento (hoje fonte: Mercado Pago) ---------- */
  var METODO = { pix: 'Pix', cartao: 'Cartão', boleto: 'Boleto', auto: 'Renovação (cartão)', outro: 'Outro' };
  var SITUACAO = { aprovado: 'Aprovado', aguardando: 'Pendente', recusado: 'Recusado',
    estornado: 'Reembolso', chargeback: 'Chargeback', conferir: 'Conferir' };

  function montarPagamentos(P, aj) {
    aj = aj || {}; var esc = aj.esc || escPadrao, reais = aj.reais || reaisPadrao;
    if (!P) return '<div class="caixa adm-bloco"><h2>Métricas de pagamento</h2>' +
      '<p class="cinza">Ainda não ligado: rode a migration-admin-ip-pagamentos.sql. ' +
      'Taxa e líquido aparecem quando o Mercado Pago mandar no aviso (daqui pra frente).</p></div>';
    var r = P.resumo || {};
    var lista = function (itens, chave) {
      return (itens || []).map(function (x) {
        return '<div class="item"><span><b>' + esc(METODO[x[chave]] || x[chave]) + '</b></span>' +
          '<span class="peq cinza">' + num(x.total) + ' · ' + reais(x.bruto) + '</span></div>';
      }).join('') || '<p class="cinza">Nada no período.</p>';
    };
    var transLista = P.transacoes || [];
    var trans = transLista.map(function (x) {
      return '<div class="item"><span><b>' + esc(x.nome || 'Conta excluída') + '</b>, ' + reais(x.valor) +
        '<br><span class="peq cinza">' + dataHora(x.t) + ' · ' + esc(x.email || '—') +
        ' · plano ' + esc(x.plano || '—') + ' · ' + esc(METODO[x.metodo] || x.metodo || '—') +
        ' · taxa ' + ouTraco(x.taxa, reais) + ' · líquido ' + ouTraco(x.liquido, reais) +
        ' · MP nº ' + esc(x.idMp || '—') + '</span></span>' +
        '<span class="selo ' + (x.situacao === 'aprovado' ? 'ok' : 'nao') + '">' +
        esc(SITUACAO[x.situacao] || x.situacao || '—') + '</span></div>';
    }).join('');
    return '<div class="caixa adm-bloco"><h2>Métricas de pagamento · Mercado Pago</h2>' +
      '<div class="linha" style="margin:10px 0">' +
      [['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias'], ['tudo', 'Tudo']].map(function (par) {
        return '<button data-c="periodoPagamentos" data-dias="' + par[0] + '">' + par[1] + '</button>';
      }).join('') +
      '<span class="peq cinza">' + esc(P.de) + ' a ' + esc(P.ate) + '</span>' +
      '<button class="sol mini" data-c="exportarCsvPagamentos">Exportar CSV</button></div>' +
      '<div class="adm-grade">' +
      cartao('Receita bruta', reais(r.bruto), num(r.aprovados) + ' aprovados · ticket médio ' + ouTraco(r.ticketMedio, reais)) +
      cartao('Receita líquida', ouTraco(r.liquido, reais),
        r.comTaxa ? 'taxas ' + reais(r.taxas) + ' em ' + num(r.comTaxa) + ' pagamento(s) com taxa informada'
                  : 'taxa ainda não informada pelo MP') +
      cartao('MRR estimado', reais(r.mrr), num(r.renovacaoAtiva) + ' renovações automáticas ativas') +
      cartao('Conversão free → Pro', ouTraco(r.conversaoPct, function (v) { return String(v).replace('.', ',') + '%'; }),
        num(r.pagantes) + ' pagantes de ' + num(r.usuarios) + ' usuários') +
      cartao('Pendentes / recusados', num(r.pendentes) + ' / ' + num(r.recusados), 'no período') +
      cartao('Reembolsos / chargebacks', num(r.reembolsos) + ' / ' + num(r.chargebacks),
        reais(r.reembolsadoValor) + ' devolvidos') +
      cartao('Renovações / cancelamentos', num(r.renovacoes) + ' / ' + num(r.cancelamentos),
        num(r.assinantes) + ' assinantes Pro agora') +
      '</div>' +
      '<div class="dupla"><div><h3>Por plano</h3><div style="margin-top:8px">' + lista(P.porPlano, 'plano') + '</div></div>' +
      '<div><h3>Por método</h3><div style="margin-top:8px">' + lista(P.porMetodo, 'metodo') + '</div></div></div>' +
      '<h3 style="margin-top:18px">Transações do período</h3>' +
      buscaLista(transLista.length > 8, { alvo: '#adm-transacoes', rotulo: 'Pesquisar transação', placeholder: 'Nome, e-mail, plano ou nº do Mercado Pago', singular: 'transação', plural: 'transações', item: '.item' }) +
      '<div id="adm-transacoes" style="margin-top:8px">' +
      (trans || '<p class="cinza">Nenhuma transação no período.</p>') + '</div></div>';
  }

  function csvPagamentos(transacoes) {
    var cel = function (v) {
      var s = v == null ? '' : String(v);
      // CSV injection: célula começando com = + - @ (ou tab/CR) vira
      // fórmula na planilha; prefixo ' neutraliza sem mudar o texto.
      if (/^\s*[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    var linhas = [['data', 'nome', 'email', 'plano', 'metodo', 'valor', 'taxa', 'liquido', 'situacao', 'id_mp', 'fonte']];
    (transacoes || []).forEach(function (x) {
      linhas.push([x.t ? new Date(x.t).toISOString() : '', x.nome, x.email, x.plano,
        METODO[x.metodo] || x.metodo, x.valor, x.taxa, x.liquido,
        SITUACAO[x.situacao] || x.situacao, x.idMp, x.fonte || 'mercado_pago']);
    });
    return linhas.map(function (l) { return l.map(cel).join(';'); }).join('\n');
  }


  /* ---------- Dispositivos por conta (anti-compartilhamento) ---------- */
  function montarDispositivos(D, aj) {
    aj = aj || {}; var esc = aj.esc || escPadrao;
    if (!D) return '<div class="caixa adm-bloco"><h2>Aparelhos por conta</h2>' +
      '<p class="cinza">Ainda não ligado: rode a migration-seguranca-anti-compartilhamento.sql. ' +
      'Cada conta fica limitada a 3 aparelhos ativos.</p></div>';
    var listaDisp = D || [];
    var itens = listaDisp.map(function (x) {
      return '<div class="item"><span><b>' + esc(x.nome || 'Sem nome') + '</b>' +
        (x.alerta ? ' <span class="selo nao">Alerta: ' + num(x.ips7d) + ' IPs em 7 dias</span>' : '') +
        '<br><span class="peq cinza">' + esc(x.email || '') + ' · ' +
        (x.admin ? 'Admin' : x.total ? 'Pro' : 'Grátis') + ' · ' +
        num(x.dispositivos) + ' aparelho(s) ativo(s) de ' + num(x.dispositivosTotal) +
        ' · ' + num(x.ips7d) + ' IP(s) em 7 dias · último uso ' + dataHora(x.ultimoUso) +
        '</span></span>' +
        '<button class="mini" data-c="revogarDispositivos" data-id="' + esc(x.usuario) +
        '">Revogar aparelhos</button></div>';
    }).join('');
    return '<div class="caixa adm-bloco"><h2>Aparelhos por conta</h2>' +
      '<p class="peq cinza" style="margin:8px 0">Limite de 3 aparelhos ativos por conta; ' +
      'o 4º login desconecta o mais antigo. Alerta quando a conta usa mais de 3 IPs em 7 dias.</p>' +
      buscaLista(listaDisp.length > 8, { alvo: '#adm-dispositivos', rotulo: 'Pesquisar conta', placeholder: 'Nome ou e-mail', singular: 'conta', plural: 'contas', item: '.item' }) +
      '<div id="adm-dispositivos" style="margin-top:10px">' +
      (itens || '<p class="cinza">Nenhum aparelho registrado ainda.</p>') + '</div></div>';
  }

  /* ---------- Provas anteriores: PDFs enviados pelo admin ----------
     Formulário "Nova prova anterior" + lista com origem de cada PDF
     (upload do admin ou link oficial). Os arquivos vão para o bucket
     privado pela Edge Function provas-anteriores; aqui é só a tela.
     L = resposta de api('adminProvasPdf') ({provas:[...]}) ou null;
     editando = prova em edição (preenche o formulário) ou null. */
  var tamanhoMb = function (bytes) {
    return bytes ? (bytes / 1048576).toFixed(1).replace('.', ',') + ' MB' : '';
  };
  function origemPdf(rotulo, pdf, id, qual, esc) {
    var texto = !pdf || !pdf.origem ? 'sem arquivo'
      : pdf.origem === 'upload'
        ? 'upload seu' + (pdf.nome ? ' · ' + pdf.nome : '') +
          (pdf.tamanho ? ' · ' + tamanhoMb(pdf.tamanho) : '')
        : 'link oficial';
    return '<span class="peq cinza">' + rotulo + ': ' + esc(texto) + '</span>' +
      (pdf && pdf.origem
        ? ' <button class="liso mini" data-c="removerArquivoProva" data-id="' + esc(id) +
          '" data-qual="' + qual + '">Remover</button>'
        : '');
  }
  function montarProvasPdf(L, editando, aj) {
    aj = aj || {}; var esc = aj.esc || escPadrao;
    if (!L) return '<div class="caixa adm-bloco"><h2>Provas anteriores (PDF)</h2>' +
      '<p class="cinza">Ainda não ligado: rode a migration-provas-anteriores-upload.sql ' +
      'e publique a Edge Function <code>provas-anteriores</code>.</p></div>';
    var x = editando || {};
    var campoP = function (nome, rotulo, valor, mais) {
      return '<label>' + rotulo + '<input name="' + nome + '" value="' +
        esc(valor == null ? '' : valor) + '" ' + (mais || '') + '></label>';
    };
    var form = '<form data-f="provaPdfSalvar" style="max-width:760px">' +
      '<h2>' + (x.id ? 'Editar prova anterior' : 'Nova prova anterior') + '</h2>' +
      '<p class="cinza">Suba o PDF da prova e o do gabarito: eles ficam guardados ' +
      'no site, exclusivos do plano Pro (o aluno baixa por link temporário). ' +
      'Se a prova já tiver questões cadastradas com a mesma banca, órgão, cargo e ano, ' +
      'o PDF entra no mesmo cartão. Sem questões, vira um cartão “PDF exclusivo”.</p>' +
      '<input type="hidden" name="id" value="' + esc(x.id || '') + '">' +
      '<div class="duas">' +
      campoP('banca', 'Banca', x.banca, 'required placeholder="Ex.: Vunesp"') +
      campoP('orgao', 'Órgão', x.orgao, 'required placeholder="Ex.: PM SP"') +
      campoP('cargo', 'Cargo', x.cargo, 'placeholder="Ex.: Soldado"') +
      campoP('ano', 'Ano', x.ano, 'type="number" min="1990" max="2100" required') +
      campoP('tipo', 'Tipo/caderno (opcional)', x.tipo, 'placeholder="Ex.: Tipo 1"') +
      '</div>' +
      '<div class="duas">' +
      '<label>PDF da prova (máx. 30 MB)<input name="prova" type="file" accept="application/pdf"></label>' +
      '<label>PDF do gabarito (máx. 30 MB)<input name="gabarito" type="file" accept="application/pdf"></label>' +
      '</div>' +
      '<div class="duas">' +
      campoP('provaUrl', 'ou link oficial da prova', x.prova && x.prova.url, 'type="url" placeholder="https://"') +
      campoP('gabaritoUrl', 'ou link oficial do gabarito', x.gabarito && x.gabarito.url, 'type="url" placeholder="https://"') +
      '</div>' +
      (x.id ? '<p class="peq cinza">Para trocar um arquivo, escolha o PDF novo e salve. ' +
        'Sem escolher nada, o arquivo atual continua.</p>' : '') +
      '<p class="erro" role="alert"></p>' +
      '<div class="linha"><button class="sol">' +
      (x.id ? 'Salvar prova' : 'Publicar prova exclusiva') + '</button>' +
      (x.id ? '<button type="button" class="liso" data-c="cancelarProvaPdf">Cancelar</button>' : '') +
      '</div></form>';
    var provasLista = L.provas || [];
    var lista = provasLista.map(function (p) {
      return '<div class="item"><span><b>' + esc(p.orgao) + '</b> · ' + esc(p.banca) +
        ' · ' + esc(p.ano) + (p.tipo ? ' · ' + esc(p.tipo) : '') +
        '<br><span class="peq cinza">' + esc(p.cargo || 'cargo não informado') + ' · ' +
        (p.questoes ? num(p.questoes) + ' questões cadastradas' : 'só PDF (cartão exclusivo)') +
        '</span><br>' + origemPdf('Prova', p.prova, p.id, 'prova', esc) +
        '<br>' + origemPdf('Gabarito', p.gabarito, p.id, 'gabarito', esc) +
        '</span><span class="linha">' +
        '<button class="mini" data-c="baixarProvaPdf" data-banca="' + esc(p.banca) +
        '" data-orgao="' + esc(p.orgao) + '" data-cargo="' + esc(p.cargo) +
        '" data-ano="' + esc(p.ano) + '" data-qual="prova">Ver prova</button>' +
        '<button class="mini" data-c="baixarProvaPdf" data-banca="' + esc(p.banca) +
        '" data-orgao="' + esc(p.orgao) + '" data-cargo="' + esc(p.cargo) +
        '" data-ano="' + esc(p.ano) + '" data-qual="gabarito">Ver gabarito</button>' +
        '<button class="mini" data-c="editarProvaPdf" data-id="' + esc(p.id) + '">Editar</button>' +
        '<button class="liso mini" data-c="excluirProvaPdf" data-id="' + esc(p.id) + '">Excluir</button>' +
        '</span></div>';
    }).join('');
    return form +
      '<div class="caixa adm-bloco"><h2>Provas com PDF (' + num(provasLista.length) + ')</h2>' +
      buscaLista(provasLista.length > 8, { alvo: '#adm-provas-pdf', rotulo: 'Pesquisar prova com PDF', placeholder: 'Órgão, banca, cargo ou ano', singular: 'prova', plural: 'provas', item: '.item' }) +
      '<div id="adm-provas-pdf" style="margin-top:10px">' +
      (lista || '<p class="cinza">Nenhuma prova ainda. Suba a primeira no formulário acima.</p>') +
      '</div><p class="peq cinza" style="margin-top:10px">Excluir apaga o cartão e os PDFs enviados; ' +
      'as questões já cadastradas continuam no banco.</p></div>';
  }

  /* ---------- visita da sessão (IP capturado no servidor) ---------- */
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
    montarVisitas: montarVisitas, montarPagamentos: montarPagamentos,
    montarDispositivos: montarDispositivos,
    montarProvasPdf: montarProvasPdf,
    csvPagamentos: csvPagamentos,
  };
})();
