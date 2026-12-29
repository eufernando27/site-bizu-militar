/* MEU MAPA (front): mapa mental / cronograma do aluno, estilo FlowMapp.
   Dois tipos: 'estudos' (cronograma livre: horarios, tabelas, o que
   quiser) e 'conteudo' (ordem das materias: Portugues -> RLM -> ...).
   Modelos prontos editaveis, caixas com texto/cor, setas ligando,
   arrastar com o dedo, zoom/pan (pinca no celular, roda no desktop).
   Caixa pode apontar pra uma materia do banco e, opcionalmente, pra
   um assunto dela (ex. Lingua Portuguesa -> Estrutura de Palavras):
   botao resolve as questoes filtradas e volta pro mapa. Sem assunto,
   vale a materia toda. Assuntos vem de S.materias[m].assuntos.
   Quem manda nas regras e o servidor (migration-meu-mapa.sql):
   gratis tem 1 mapa e 1 download de PDF; Pro/admin ilimitado.
   O PDF e montado aqui e SEMPRE sai com marca d'agua do site
   (logo + bizumilitar.com) e do aluno (nome + CPF + data, CPF
   antifraude), inclusive no Pro -- decisao do Fernando.
   O arquivo so e entregue depois que o servidor autoriza e registra
   o download (mapa_baixar_pdf); se barrar, mostra o paywall.
   Integracao: app.js passa { S, api, esc, ic, n1, avisar, estudar,
   ir, materias }. Botoes proprios usam data-mapa="acao". */
(function () {
  'use strict';

  var escPadrao = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var ctx = null;
  function esc(v) { return (ctx && ctx.esc || escPadrao)(v); }
  function avisar(m) { if (ctx && ctx.avisar) ctx.avisar(m); }
  function temPro() { return !!(ctx && ctx.S && ctx.S.eu && (ctx.S.eu.total || ctx.S.eu.admin)); }
  // Busca ao vivo (busca-lista.js) só em lista longa, pra não inchar a tela.
  function buscaLista(mostra, o) {
    return mostra && typeof window !== 'undefined' && window.BizuBusca
      ? window.BizuBusca.campo(o) : '';
  }

  var CORES = {
    amarelo: { fundo: '#ffd60a', fundo2: '#ffe45c', borda: '#c9a400', texto: '#1c1a14', nome: 'Amarelo' },
    preto:   { fundo: '#23211a', fundo2: '#3a372d', borda: '#000000', texto: '#ffffff', nome: 'Preto' },
    branco:  { fundo: '#ffffff', fundo2: '#f6f2e7', borda: '#b9b4a4', texto: '#1c1a14', nome: 'Branco' },
    verde:   { fundo: '#dff3e6', fundo2: '#b7e4c7', borda: '#40916c', texto: '#14532d', nome: 'Verde' },
    vermelho:{ fundo: '#fbe3df', fundo2: '#f5c6bd', borda: '#c25e4a', texto: '#7c1d10', nome: 'Vermelho' },
    azul:    { fundo: '#dbeafe', fundo2: '#bfdbfe', borda: '#5b8cc0', texto: '#1e3a5f', nome: 'Azul' },
    roxo:    { fundo: '#ede9fe', fundo2: '#ddd6fe', borda: '#8b7cc8', texto: '#3b2a6b', nome: 'Roxo' },
    laranja: { fundo: '#ffedd5', fundo2: '#fed7aa', borda: '#d08a3e', texto: '#6b3410', nome: 'Laranja' },
    rosa:   { fundo: '#ffe4ec', fundo2: '#ffc2d4', borda: '#d6336c', texto: '#5c1031', nome: 'Rosa' },
    teal:   { fundo: '#d3f9f5', fundo2: '#99f6e4', borda: '#0f766e', texto: '#134e4a', nome: 'Verde-água' }
  };
  // cor de cada galho do mapa mental (ramo + sub-ramos herdam)
  var RAMOS = {
    roxo: '#7c3aed', azul: '#2563eb', teal: '#0d9488', verde: '#65a30d',
    amarelo: '#d9a400', laranja: '#ea580c', vermelho: '#dc2626', rosa: '#db2777',
    preto: '#1c1a14'
  };
  var ORDEM_RAMOS = ['roxo', 'azul', 'teal', 'verde', 'amarelo', 'laranja',
                     'vermelho', 'rosa'];
  var FORMAS = { arredondado: 'Arredondado', retangulo: 'Retângulo',
    circulo: 'Círculo', triangulo: 'Triângulo', seta: 'Seta', balao: 'Balão' };
  var STICKERS = ['💀','🎯','📚','✏️','⚖️','🏃','🔥','⭐','✅','❌','⏰','🧠',
    '💡','📌','🏆','🚔','🎖️','📖','🔢','🌎','🫡','💪','📝','🔁'];
  // cor do cabo de ligação (neon): nome -> [cabo, brilho]
  var CORES_LINHA = {
    amarelo: ['#8a6d00', '#ffd60a'], verde: ['#14532d', '#2ee66b'],
    azul: ['#1e3a5f', '#38bdf8'], roxo: ['#3b2a6b', '#a78bfa'],
    vermelho: ['#7c1d10', '#fb7185'], preto: ['#1c1a14', '#f5f0dc']
  };
  var TAMANHOS = { p: { larg: 150, fonte: 13, chars: 19, nome: 'P' },
                   m: { larg: 190, fonte: 15, chars: 23, nome: 'M' },
                   g: { larg: 242, fonte: 17, chars: 28, nome: 'G' } };
  var LARG = 190; // largura padrão do nó (mundo)
  function tamNo(n) { return TAMANHOS[n.tam] || TAMANHOS.m; }
  function tipoNo(n) { return n.tipoNo || 'forma'; }
  function largNo(n) {
    var t = tipoNo(n);
    if (t === 'central') return 220;
    if (t === 'sticker') return 76;
    if (t === 'nota') return 176;
    if (t === 'imagem') return 216;
    if (t === 'ramo') return tamNo(n).larg + 26;
    return tamNo(n).larg;
  }
  function fonteNo(n) { return tamNo(n).fonte + (n.fonte || 0); }
  var seq = 0;
  function uid() {
    return 'n' + Date.now().toString(36) + (seq++).toString(36) +
      Math.random().toString(36).slice(2, 6);
  }
  function caixa(texto, x, y, cor, materia, assunto) {
    return { id: uid(), texto: texto, x: x, y: y,
             cor: cor || 'branco', materia: materia || '',
             assunto: assunto || '', tipoNo: 'forma', forma: 'arredondado' };
  }
  function noCentral(texto, x, y) {
    var n = caixa(texto, x, y, 'preto'); n.tipoNo = 'central'; return n;
  }
  function noRamo(texto, x, y, corRamo, materia, assunto) {
    var n = caixa(texto, x, y, 'branco', materia, assunto);
    n.tipoNo = 'ramo';
    if (corRamo) { n.corRamo = corRamo; n.corRamoPropria = true; }
    return n;
  }
  function noNota(texto, x, y, cor) {
    var n = caixa(texto, x, y, cor || 'amarelo'); n.tipoNo = 'nota'; return n;
  }
  function noSticker(emoji, x, y) {
    var n = caixa('', x, y, 'branco');
    n.tipoNo = 'sticker'; n.sticker = emoji; return n;
  }
  // assuntos reais da materia no banco: [[nome, quantidade], ...]
  function assuntosDe(materia) {
    var m = ctx && ctx.S && ctx.S.materias && ctx.S.materias[materia];
    return Object.entries((m && m.assuntos) || {})
      .sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'); });
  }
  function seta(de, para) { return { id: uid(), de: de.id || de, para: para.id || para, cor: 'amarelo' }; }

  /* ---------- modelos prontos (mapa mental, editaveis) ---------- */
  function modeloCronograma() {
    var centro = noCentral('MINHA SEMANA\nde estudos', 90, 330);
    var dias = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
    var nos = [centro], setas = [];
    dias.forEach(function (d, i) {
      var n = noRamo(d, 470, 40 + i * 104, ORDEM_RAMOS[i % ORDEM_RAMOS.length]);
      var a = noRamo('07h–09h: matéria', 820, 18 + i * 104);
      var b = noRamo('19h–21h: questões', 820, 62 + i * 104);
      nos.push(n, a, b);
      setas.push(seta(centro, n), seta(n, a), seta(n, b));
    });
    return { nos: nos, setas: setas, versao: 2 };
  }
  function modeloTrilha() {
    var centro = noCentral('MINHA TRILHA\numa matéria por vez', 70, 360);
    var galhos = [
      ['Língua Portuguesa', 'roxo', 'Língua Portuguesa',
        ['Interpretação', 'Gramática']],
      ['Raciocínio Lógico e Matemática', 'azul', 'Raciocínio Lógico e Matemática',
        ['Proposições', 'Porcentagem']],
      ['Direito Constitucional', 'teal', 'Direito Constitucional',
        ['Direitos fundamentais', 'Organização do Estado']],
      ['Direito Administrativo', 'verde', 'Direito Administrativo',
        ['Atos administrativos', 'Licitações']],
      ['Informática', 'laranja', 'Informática', ['Windows e Office', 'Redes']],
      ['História e Geografia', 'vermelho', 'História do Brasil',
        ['Brasil República', 'Geografia do Brasil']],
      ['Revisão + simulado', 'rosa', '', ['Erradas 1-3-7 dias', 'Simulado cronometrado']]
    ];
    var nos = [centro], setas = [];
    galhos.forEach(function (g, i) {
      var y = 30 + i * 112;
      var n = noRamo(g[0], 460, y + 22, g[1], g[2]);
      nos.push(n); setas.push(seta(centro, n));
      g[3].forEach(function (sub, j) {
        var s2 = noRamo(sub, 850, y + j * 52);
        nos.push(s2); setas.push(seta(n, s2));
      });
    });
    var nota = noNota('Meta do dia:\n30 questões 💀', 90, 560, 'amarelo');
    nos.push(nota);
    return { nos: nos, setas: setas, versao: 2 };
  }
  function modeloRevisao() {
    var centro = noCentral('ERREI a questão', 80, 330);
    var a = noRamo('Revisar em 1 dia', 460, 90, 'laranja');
    var a2 = noRamo('entender o erro', 830, 90);
    var b = noRamo('Revisar em 3 dias', 460, 250, 'amarelo');
    var b2 = noRamo('refazer parecidas', 830, 250);
    var c = noRamo('Revisar em 7 dias', 460, 410, 'azul');
    var d = noRamo('DOMINEI 💀 sai da fila', 830, 380, 'verde');
    var e = noRamo('Errei de novo? volta pro começo', 830, 480, 'vermelho');
    return { nos: [centro, a, a2, b, b2, c, d, e],
             setas: [seta(centro, a), seta(a, a2), seta(centro, b),
                     seta(b, b2), seta(centro, c), seta(c, d), seta(c, e)],
             versao: 2 };
  }
  function emBranco(tipo) {
    var centro = noCentral(tipo === 'conteudo'
      ? 'Minha trilha' : 'Meu cronograma', 120, 320);
    var r1 = noRamo('Primeiro ramo — toque pra editar', 520, 210, 'roxo');
    var r2 = noRamo('Segundo ramo', 520, 360, 'verde');
    var sub = noRamo('Sub-ramo', 900, 180);
    var nota = noNota('Anote um bizu aqui 📌', 130, 520, 'rosa');
    return { nos: [centro, r1, r2, sub, nota],
             setas: [seta(centro, r1), seta(centro, r2), seta(r1, sub)],
             versao: 2 };
  }
  var MODELOS = [
    { id: 'cronograma', tipo: 'estudos', titulo: 'Cronograma semanal',
      descricao: 'Sua semana num mapa mental: dias em ramos coloridos, horários em sub-ramos.',
      dados: modeloCronograma },
    { id: 'trilha', tipo: 'conteudo', titulo: 'Trilha por matéria',
      descricao: 'A ordem dos estudos, matéria por matéria em ramos — cada ramo abre as questões dela.',
      dados: modeloTrilha },
    { id: 'revisao', tipo: 'estudos', titulo: 'Revisão das erradas',
      descricao: 'O ciclo 1 → 3 → 7 dias das questões que você errou, desenhado.',
      dados: modeloRevisao }
  ];

  /* ---------- medidas do desenho ---------- */
  function linhasDe(texto, porLinha) {
    var linhas = [];
    String(texto || '').split('\n').forEach(function (parte) {
      var palavras = parte.split(/\s+/).filter(Boolean);
      if (!palavras.length) { linhas.push(''); return; }
      var atual = '';
      palavras.forEach(function (p) {
        while (p.length > porLinha) {
          if (atual) { linhas.push(atual); atual = ''; }
          linhas.push(p.slice(0, porLinha)); p = p.slice(porLinha);
        }
        if (!atual) atual = p;
        else if ((atual + ' ' + p).length <= porLinha) atual += ' ' + p;
        else { linhas.push(atual); atual = p; }
      });
      if (atual) linhas.push(atual);
    });
    return linhas.length ? linhas : [''];
  }
  function alturaNo(n) {
    var t = tipoNo(n);
    if (t === 'sticker') return 76;
    var linhas = linhasDe(n.texto, tamNo(n).chars + (t === 'ramo' ? 4 : 0)).length;
    var base = linhas * Math.round(fonteNo(n) * 1.35);
    if (t === 'central') return Math.max(62, base + 26) + (n.imagem ? 104 : 0);
    if (t === 'ramo') return Math.max(40, base + 16) + (n.imagem ? 112 : 0);
    if (t === 'nota') return Math.max(120, base + 44) + (n.imagem ? 104 : 0);
    if (t === 'imagem') return 150 + Math.max(0, base);
    var h = Math.max(58, base + 30);
    if (n.forma === 'circulo') h = Math.max(h, largNo(n) * 0.72);
    if (n.imagem) h += 118;
    return h;
  }
  // profundidade e cor do galho de cada nó (BFS a partir do central)
  function galhos(dados) {
    var porId = {}, filhos = {}, info = {};
    (dados.nos || []).forEach(function (n) { porId[n.id] = n; });
    (dados.setas || []).forEach(function (st) {
      (filhos[st.de] = filhos[st.de] || []).push(st.para);
    });
    var fila = (dados.nos || []).filter(function (n) {
      return tipoNo(n) === 'central';
    }).map(function (n) { return { id: n.id, prof: 0, cor: null }; });
    if (!fila.length && dados.nos && dados.nos.length) {
      fila = [{ id: dados.nos[0].id, prof: 0, cor: null }];
    }
    var ordem = 0;
    while (fila.length) {
      var atual = fila.shift();
      if (info[atual.id]) continue;
      var no = porId[atual.id];
      if (!no) continue;
      var cor = atual.cor;
      if (atual.prof === 1) {
        cor = no.corRamo || ORDEM_RAMOS[ordem++ % ORDEM_RAMOS.length];
      } else if (no.corRamo && atual.prof > 1 && no.corRamoPropria) {
        cor = no.corRamo;
      }
      info[atual.id] = { prof: atual.prof, cor: cor || 'amarelo' };
      (filhos[atual.id] || []).forEach(function (f) {
        fila.push({ id: f, prof: atual.prof + 1, cor: cor });
      });
    }
    (dados.nos || []).forEach(function (n) {
      if (!info[n.id]) info[n.id] = { prof: 1, cor: n.corRamo || 'amarelo' };
    });
    return info;
  }
  // mapas antigos (caixas) abrem no novo desenho sem quebrar
  function converterDados(dados) {
    dados = dados || {};
    dados.nos = dados.nos || []; dados.setas = dados.setas || [];
    if (dados.versao >= 2) return dados;
    var ligados = {};
    dados.setas.forEach(function (st) { ligados[st.de] = 1; ligados[st.para] = 1; });
    var central = dados.nos.find(function (n) { return n.cor === 'preto'; }) ||
                  dados.nos[0];
    var i = 0;
    dados.nos.forEach(function (n) {
      if (central && n.id === central.id) { n.tipoNo = 'central'; return; }
      if (ligados[n.id]) {
        n.tipoNo = 'ramo';
        if (!n.corRamo) n.corRamo = ORDEM_RAMOS[i++ % ORDEM_RAMOS.length];
      } else {
        n.tipoNo = 'forma'; n.forma = n.forma || 'arredondado';
      }
    });
    dados.versao = 2;
    return dados;
  }
  function limites(nos) {
    if (!nos.length) return { x: 0, y: 0, w: 800, h: 600 };
    var x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
    nos.forEach(function (n) {
      x1 = Math.min(x1, n.x); y1 = Math.min(y1, n.y);
      x2 = Math.max(x2, n.x + largNo(n)); y2 = Math.max(y2, n.y + alturaNo(n));
    });
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function caminhoSeta(a, b) {
    var dir = (b.x + largNo(b) / 2) >= (a.x + largNo(a) / 2) ? 1 : -1;
    var x1 = dir > 0 ? a.x + largNo(a) : a.x;
    var y1 = a.y + alturaNo(a) / 2;
    var x2 = dir > 0 ? b.x : b.x + largNo(b);
    var y2 = b.y + alturaNo(b) - 4; // encosta na linha do ramo
    if (tipoNo(b) !== 'ramo') y2 = b.y + alturaNo(b) / 2;
    var dx = Math.max(46, Math.abs(x2 - x1) * 0.45);
    return 'M' + x1 + ' ' + y1 + ' C' + (x1 + dir * dx) + ' ' + y1 +
           ' ' + (x2 - dir * dx) + ' ' + y2 + ' ' + x2 + ' ' + y2;
  }
  /* ---------- PDF com marca d'agua (sempre) ---------- */
  function svgDoMapa(mapa, logoDataUrl, marca) {
    var nos = mapa.dados.nos || [], setas = mapa.dados.setas || [];
    var porId = {};
    nos.forEach(function (n) { porId[n.id] = n; });
    var lim = limites(nos), margem = 56, cabeca = 92, rodape = 54;
    var W = Math.max(900, lim.w + margem * 2);
    var H = lim.h + margem * 2 + cabeca + rodape;
    var ox = margem - lim.x + (W - lim.w - margem * 2) / 2;
    var oy = cabeca + margem - lim.y;
    var s = [];
    s.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H +
           '" viewBox="0 0 ' + W + ' ' + H + '">');
    s.push('<defs><marker id="ponta" viewBox="0 0 10 10" refX="8" refY="5" ' +
           'markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
           '<path d="M0 0L10 5L0 10z" fill="#1c1a14"/></marker></defs>');
    s.push('<rect width="' + W + '" height="' + H + '" fill="#faf8f1"/>');
    // marca d'agua diagonal repetida, atras do desenho: site + aluno
    var marcaTexto = 'bizumilitar.com' + (marca && marca.cpf
      ? ' · ' + (marca.nome || 'aluno') + ' · CPF ' + marca.cpf : '');
    for (var wy = 60; wy < H; wy += 190) {
      for (var wx = -120; wx < W; wx += 430) {
        s.push('<text x="' + wx + '" y="' + wy + '" font-family="sans-serif" ' +
               'font-size="30" font-weight="800" fill="#1c1a14" opacity="0.07" ' +
               'transform="rotate(-24 ' + wx + ' ' + wy + ')">' +
               esc(marcaTexto) + '</text>');
      }
    }
    // cabecalho preto com logo + nome
    s.push('<rect width="' + W + '" height="' + cabeca + '" fill="#1c1a14"/>');
    if (logoDataUrl) {
      s.push('<image href="' + logoDataUrl + '" x="22" y="14" width="64" height="64"/>');
    }
    s.push('<text x="102" y="46" font-family="sans-serif" font-size="30" ' +
           'font-weight="800" fill="#ffd60a">BIZU MILITAR</text>');
    s.push('<text x="102" y="74" font-family="sans-serif" font-size="17" ' +
           'fill="#ffffff">bizumilitar.com · Bizu de quem estuda todo dia.</text>');
    s.push('<text x="' + (W - 24) + '" y="46" text-anchor="end" font-family="sans-serif" ' +
           'font-size="21" font-weight="700" fill="#ffffff">' +
           esc(mapa.titulo || 'Meu mapa') + '</text>');
    s.push('<text x="' + (W - 24) + '" y="74" text-anchor="end" font-family="sans-serif" ' +
           'font-size="15" fill="#d5d1c4">' +
           esc((mapa.tipo === 'conteudo' ? 'Mapa de conteúdo' : 'Mapa de estudos') +
           (marca && marca.nome ? ' · ' + marca.nome : '') +
           (marca && marca.cpf ? ' · CPF ' + marca.cpf : '') +
           ' · ' + ((marca && marca.data) ||
             new Date().toLocaleDateString('pt-BR'))) + '</text>');
    // ramos curvos coloridos por galho
    var infoPdf = galhos(mapa.dados);
    s.push('<g transform="translate(' + ox + ' ' + oy + ')">');
    setas.forEach(function (st) {
      var a = porId[st.de], b = porId[st.para];
      if (!a || !b) return;
      var corGalho = RAMOS[(infoPdf[b.id] || {}).cor] || RAMOS.amarelo;
      if (st.corPropria && RAMOS[st.cor]) corGalho = RAMOS[st.cor];
      var prof = (infoPdf[b.id] || {}).prof || 1;
      s.push('<path d="' + caminhoSeta(a, b) + '" fill="none" stroke="' +
             corGalho + '" stroke-width="' + (prof <= 1 ? 5 : 3) +
             '" stroke-linecap="round"/>');
    });
    // nós: central, ramos com texto sobre a linha, formas, notas, stickers, imagens
    nos.forEach(function (n) {
      var cor = CORES[n.cor] || CORES.branco, h = alturaNo(n), w = largNo(n);
      var t = tipoNo(n);
      var corGalho = RAMOS[(infoPdf[n.id] || {}).cor] || RAMOS.amarelo;
      function textos(cx, ancora, corTexto, yBase) {
        var linhas = linhasDe(n.texto, tamNo(n).chars + (t === 'ramo' ? 4 : 0));
        var passo = Math.round(fonteNo(n) * 1.35);
        var y0 = yBase - (linhas.length - 1) * passo;
        linhas.forEach(function (l, i) {
          s.push('<text x="' + cx + '" y="' + (y0 + i * passo) +
                 '" text-anchor="' + ancora + '" font-family="sans-serif" font-size="' +
                 fonteNo(n) + '" font-weight="' + (i === 0 ? '800' : '600') +
                 '" fill="' + corTexto + '">' + esc(l) + '</text>');
        });
      }
      if (t === 'sticker') {
        s.push('<text x="' + (n.x + w / 2) + '" y="' + (n.y + 54) +
               '" text-anchor="middle" font-size="46">' +
               esc(n.sticker || '⭐') + '</text>');
      } else if (t === 'ramo') {
        if (n.imagem) {
          s.push('<image href="' + esc(n.imagem) + '" x="' + n.x + '" y="' +
                 (n.y - 96) + '" width="120" height="88" preserveAspectRatio="xMidYMid slice"/>');
        }
        textos(n.x + 4, 'start', '#1c1a14', n.y + h - 14);
        s.push('<rect x="' + n.x + '" y="' + (n.y + h - 6) + '" width="' + w +
               '" height="6" rx="3" fill="' + corGalho + '"/>');
      } else if (t === 'central') {
        s.push('<rect x="' + n.x + '" y="' + n.y + '" width="' + w + '" height="' + h +
               '" rx="' + (h / 2) + '" fill="#23211a"/>');
        textos(n.x + w / 2, 'middle', '#ffffff', n.y + h / 2 + fonteNo(n) * 0.36);
      } else if (t === 'nota') {
        s.push('<rect x="' + (n.x + 4) + '" y="' + (n.y + 6) + '" width="' + w +
               '" height="' + h + '" fill="#1c1a14" opacity="0.14"/>');
        s.push('<rect x="' + n.x + '" y="' + n.y + '" width="' + w + '" height="' + h +
               '" fill="' + cor.fundo + '"/>');
        textos(n.x + 14, 'start', cor.texto, n.y + 34);
      } else if (t === 'imagem') {
        if (n.imagem) {
          s.push('<image href="' + esc(n.imagem) + '" x="' + n.x + '" y="' + n.y +
                 '" width="' + w + '" height="140" preserveAspectRatio="xMidYMid slice"/>');
        }
        if (n.texto) textos(n.x + w / 2, 'middle', '#1c1a14', n.y + h - 8);
      } else {
        var rx = n.forma === 'retangulo' ? 4 : n.forma === 'circulo' ? h / 2 : 16;
        if (n.forma === 'triangulo') {
          s.push('<polygon points="' + (n.x + w / 2) + ',' + n.y + ' ' +
                 (n.x + w) + ',' + (n.y + h) + ' ' + n.x + ',' + (n.y + h) +
                 '" fill="' + cor.fundo + '" stroke="' + cor.borda + '" stroke-width="2"/>');
        } else if (n.forma === 'seta') {
          s.push('<polygon points="' + n.x + ',' + n.y + ' ' + (n.x + w - 34) + ',' +
                 n.y + ' ' + (n.x + w) + ',' + (n.y + h / 2) + ' ' + (n.x + w - 34) +
                 ',' + (n.y + h) + ' ' + n.x + ',' + (n.y + h) + '" fill="' +
                 cor.fundo + '" stroke="' + cor.borda + '" stroke-width="2"/>');
        } else {
          s.push('<rect x="' + (n.x + 4) + '" y="' + (n.y + 5) + '" width="' + w +
                 '" height="' + h + '" rx="' + rx + '" fill="#1c1a14" opacity="0.14"/>');
          s.push('<rect x="' + n.x + '" y="' + n.y + '" width="' + w + '" height="' + h +
                 '" rx="' + rx + '" fill="' + cor.fundo + '" stroke="' +
                 (cor.borda || '#1c1a14') + '" stroke-width="2"/>');
        }
        var yTxt = n.y + h / 2 + fonteNo(n) * 0.36 + (n.imagem ? 52 : 0);
        textos(n.x + w / 2, 'middle', cor.texto, yTxt);
        if (n.imagem) {
          s.push('<image href="' + esc(n.imagem) + '" x="' + (n.x + 14) + '" y="' +
                 (n.y + 10) + '" width="' + (w - 28) + '" height="100" ' +
                 'preserveAspectRatio="xMidYMid slice"/>');
        }
      }
      if (n.sticker && t !== 'sticker') {
        s.push('<text x="' + (n.x + w - 4) + '" y="' + (n.y + 6) +
               '" text-anchor="middle" font-size="30">' + esc(n.sticker) + '</text>');
      }
      if (n.materia) {
        s.push('<circle cx="' + (n.x + w - 14) + '" cy="' + (n.y + 14) +
               '" r="9" fill="#ffd60a" stroke="#1c1a14" stroke-width="1.6"/>' +
               '<text x="' + (n.x + w - 14) + '" y="' + (n.y + 19) +
               '" text-anchor="middle" font-family="sans-serif" font-size="11" ' +
               'font-weight="800" fill="#1c1a14">Q</text>');
      }
    });
    s.push('</g>');
    // rodape com a marca
    s.push('<rect y="' + (H - rodape) + '" width="' + W + '" height="' + rodape +
           '" fill="#ffd60a"/>');
    s.push('<text x="' + (W / 2) + '" y="' + (H - 20) + '" text-anchor="middle" ' +
           'font-family="sans-serif" font-size="17" font-weight="800" fill="#1c1a14">' +
           esc('💀 bizumilitar.com' + (marca && marca.nome ? ' · ' + marca.nome : '') +
           (marca && marca.cpf ? ' · CPF ' + marca.cpf : '') +
           ' · ' + ((marca && marca.data) ||
             new Date().toLocaleDateString('pt-BR')) +
           ' — monte o seu mapa grátis') + '</text>');
    s.push('</svg>');
    return { svg: s.join(''), w: W, h: H };
  }

  function jpegParaPdf(jpeg, imgW, imgH) {
    // PDF minimo de 1 pagina (A4 paisagem) com a imagem embutida
    var PW = 842, PH = 595, m = 20;
    var escala = Math.min((PW - m * 2) / imgW, (PH - m * 2) / imgH);
    var w = Math.round(imgW * escala), h = Math.round(imgH * escala);
    var x = Math.round((PW - w) / 2), y = Math.round((PH - h) / 2);
    var enc = new TextEncoder();
    var partes = [], pos = 0, offsets = [0];
    function por(dados) {
      var b = typeof dados === 'string' ? enc.encode(dados) : dados;
      partes.push(b); pos += b.length;
    }
    function objeto(n, corpo) {
      offsets[n] = pos;
      por(n + ' 0 obj\n'); por(corpo); por('\nendobj\n');
    }
    por('%PDF-1.4\n');
    objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
    objeto(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    objeto(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH +
           '] /Resources << /XObject << /Img 4 0 R >> >> /Contents 5 0 R >>');
    offsets[4] = pos;
    por('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + imgW +
        ' /Height ' + imgH + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 ' +
        '/Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n');
    por(jpeg); por('\nendstream\nendobj\n');
    var conteudo = 'q ' + w + ' 0 0 ' + h + ' ' + x + ' ' + y + ' cm /Img Do Q';
    objeto(5, '<< /Length ' + conteudo.length + ' >>\nstream\n' + conteudo +
           '\nendstream');
    var xref = pos;
    por('xref\n0 6\n0000000000 65535 f \n');
    for (var i = 1; i <= 5; i++) {
      por(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    por('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(partes, { type: 'application/pdf' });
  }

  function carregarLogo() {
    return fetch('img/logo-128.png').then(function (r) {
      if (!r.ok) throw new Error('logo');
      return r.blob();
    }).then(function (b) {
      return new Promise(function (ok) {
        var fr = new FileReader();
        fr.onload = function () { ok(fr.result); };
        fr.onerror = function () { ok(null); };
        fr.readAsDataURL(b);
      });
    }).catch(function () { return null; });
  }

  // CPF na 1a vez (modal), marca nome+CPF+data vinda do servidor,
  // monta o PDF, pede autorizacao e so entao entrega o arquivo.
  // Gratis no 2o download cai no paywall. Sem CPF, nao baixa.
  function baixarPDF(mapa) {
    var garantir = ctx.garantirCpf
      ? ctx.garantirCpf('baixar') : Promise.resolve(true);
    return garantir.then(function (ok) {
      if (!ok) throw Object.assign(
        new Error('Informe seu CPF para baixar o PDF.'), { codigo: 'cpf' });
      return ctx.api('cpfParaMarca', {}).catch(function (e) {
        if (e.codigo === 'cpf') throw e;
        return null; // admin sem CPF / recurso antigo: marca so do site
      });
    }).then(function (marca) {
    return carregarLogo().then(function (logo) {
      var desenho = svgDoMapa(mapa, logo, marca);
      var url = URL.createObjectURL(
        new Blob([desenho.svg], { type: 'image/svg+xml;charset=utf-8' }));
      return new Promise(function (ok, falha) {
        var img = new Image();
        img.onload = function () { ok(img); };
        img.onerror = function () { falha(new Error('Não deu para montar o PDF. Tente de novo.')); };
        img.src = url;
      }).then(function (img) {
        var escala = Math.min(2, 2600 / desenho.w);
        var tela = document.createElement('canvas');
        tela.width = Math.round(desenho.w * escala);
        tela.height = Math.round(desenho.h * escala);
        var g = tela.getContext('2d');
        g.fillStyle = '#faf8f1'; g.fillRect(0, 0, tela.width, tela.height);
        g.drawImage(img, 0, 0, tela.width, tela.height);
        URL.revokeObjectURL(url);
        return new Promise(function (ok) {
          tela.toBlob(function (b) { ok({ blob: b, w: tela.width, h: tela.height }); },
                      'image/jpeg', 0.92);
        });
      });
    }).then(function (r) {
      if (!r.blob) throw new Error('Não deu para montar o PDF. Tente de novo.');
      return r.blob.arrayBuffer().then(function (buf) {
        var pdf = jpegParaPdf(new Uint8Array(buf), r.w, r.h);
        // servidor autoriza e registra ANTES de entregar o arquivo
        return ctx.api('mapaBaixarPdf', { id: mapa.id }).then(function (resp) {
          var nome = String(mapa.titulo || 'meu-mapa').normalize('NFD')
            .replace(/[̀-ͯ]/g, '').toLowerCase()
            .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'meu-mapa';
          var a = document.createElement('a');
          a.href = URL.createObjectURL(pdf);
          a.download = nome + '-bizumilitar.pdf';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
          return resp;
        });
      });
    });
    });
  }

  /* ---------- telas ---------- */
  var E = null; // estado do editor aberto
  var lista = null; // {resumo, mapas} da tela de lista

  function cabecaHTML(sub) {
    return '<section class="faixa amarela"><div class="pilha">' +
      '<h1>🗺️ Meu Mapa</h1><p>' + sub + '</p></div></section>';
  }
  function avisoUsoHTML(resumo) {
    if (!resumo || resumo.pro) {
      return '<p class="peq cinza">Mapas e PDFs ilimitados no seu plano Pro. ' +
        'O PDF sai sempre com a marca do Bizu Militar.</p>';
    }
    var semMapa = resumo.mapas >= 1, semPdf = resumo.downloads >= 1;
    return '<div class="aviso-plano"><span>' +
      (semMapa && semPdf
        ? 'Você já usou seu mapa e seu download grátis. No <b>Pro</b>, monte quantos mapas quiser e baixe todos os PDFs.'
        : semMapa
          ? 'Seu mapa grátis já está criado' + (semPdf ? '' : ' — e você ainda tem <b>1 download de PDF</b> grátis') + '. No <b>Pro</b>, mapas ilimitados.'
          : 'No grátis: <b>1 mapa</b> e <b>1 download de PDF</b> pra provar. No <b>Pro</b>, ilimitado.') +
      '</span><a class="bt forte mini" href="#planos">Ver plano Pro</a></div>';
  }

  function listaHTML() {
    var resumo = lista.resumo, mapas = lista.mapas || [];
    var podeCriar = resumo.pro || resumo.mapas < 1;
    var modelos = MODELOS.map(function (m) {
      return '<article class="cartao mapa-modelo"><div class="miolo">' +
        '<span class="selo">' + (m.tipo === 'conteudo' ? 'Mapa de conteúdo' : 'Mapa de estudos') + '</span>' +
        '<h3>' + esc(m.titulo) + '</h3><p class="cinza peq">' + esc(m.descricao) + '</p>' +
        (podeCriar
          ? '<button class="sol" data-mapa="modelo" data-id="' + m.id + '">Usar este modelo</button>'
          : '<a class="bt sol" href="#planos">Desbloquear no Pro</a>') +
        '</div></article>';
    }).join('');
    var meus = mapas.length
      ? buscaLista(mapas.length > 6, { alvo: '#meus-mapas', rotulo: 'Pesquisar mapa salvo', placeholder: 'Ex.: cronograma, português', singular: 'mapa', plural: 'mapas', item: '.cartao' }) +
        '<div class="cartoes" id="meus-mapas">' + mapas.map(function (m) {
          return '<article class="cartao" data-busca-texto="' +
            esc(m.titulo + ' ' + (m.tipo === 'conteudo' ? 'conteúdo' : 'estudos')) +
            '"><div class="miolo">' +
            '<span class="selo">' + (m.tipo === 'conteudo' ? 'Conteúdo' : 'Estudos') + '</span>' +
            '<h3>' + esc(m.titulo) + '</h3>' +
            '<span class="peq cinza">' + m.caixas + (m.caixas === 1 ? ' nó' : ' nós') +
            ' · editado em ' + new Date(m.atualizadoEm).toLocaleDateString('pt-BR') + '</span>' +
            '<div class="linha"><a class="bt sol mini" href="#mapa-' + m.id + '">Abrir e editar</a>' +
            '<button class="mini" data-mapa="baixarLista" data-id="' + m.id + '">Baixar PDF</button>' +
            '<button class="liso mini" data-mapa="excluirLista" data-id="' + m.id + '">Excluir</button></div>' +
            '</div></article>';
        }).join('') + '</div>'
      : '<div class="vazio"><h3>Você ainda não tem mapa</h3>' +
        '<p class="cinza">Escolha um modelo abaixo e ajuste do seu jeito — arraste as caixas, ligue com setas e baixe o PDF.</p></div>';
    return cabecaHTML('Monte seu cronograma e a ordem das matérias num mapa só: ' +
        'nó central, ramos coloridos, formas, imagens e stickers — salvo na sua conta, com PDF pra baixar.') +
      '<section class="faixa"><div class="pilha" style="gap:22px">' +
      avisoUsoHTML(resumo) +
      '<div><h2 style="margin-bottom:14px">Meus mapas</h2>' + meus + '</div>' +
      '<div><h2 style="margin-bottom:6px">Começar de um modelo</h2>' +
      '<p class="cinza peq" style="margin-bottom:14px">Modelo pronto e editável: mude textos, cores e setas. ' +
      'Caixa com <b>Q</b> abre as questões da matéria.</p>' +
      '<div class="cartoes">' + modelos + '</div>' +
      '<div class="linha" style="margin-top:16px">' +
      (podeCriar
        ? '<button data-mapa="branco" data-id="estudos">+ Mapa de estudos em branco</button>' +
          '<button data-mapa="branco" data-id="conteudo">+ Mapa de conteúdo em branco</button>'
        : '<span class="cinza peq">Pra criar outro mapa, assine o Pro ou exclua o atual.</span>') +
      '</div></div></div></section>';
  }

  function vitrineHTML() {
    return cabecaHTML('Monte seu cronograma e a ordem das matérias num mapa só: ' +
        'nó central, ramos coloridos, formas, imagens e stickers — salvo na sua conta, com PDF pra baixar.') +
      '<section class="faixa"><div class="pilha" style="gap:22px">' +
      '<div class="cartoes">' + MODELOS.map(function (m) {
        return '<article class="cartao mapa-modelo"><div class="miolo">' +
          '<span class="selo">' + (m.tipo === 'conteudo' ? 'Mapa de conteúdo' : 'Mapa de estudos') + '</span>' +
          '<h3>' + esc(m.titulo) + '</h3><p class="cinza peq">' + esc(m.descricao) + '</p>' +
          '<a class="bt sol" href="#cadastro">Criar conta grátis e montar</a></div></article>';
      }).join('') + '</div>' +
      '<p class="cinza">Com a conta grátis você monta <b>1 mapa</b> e baixa <b>1 PDF</b>. ' +
      'No plano Pro, mapas e PDFs ilimitados. O PDF sai sempre com a marca do Bizu Militar.</p>' +
      '</div></section>';
  }

  /* ---------- editor ---------- */
  function painelFerramentasHTML() {
    var aba = (E && E.aba) || 'formas';
    function guia(id, rotulo) {
      return '<button class="mapa-guia' + (aba === id ? ' sel' : '') +
        '" data-mapa="aba" data-id="' + id + '" aria-selected="' +
        (aba === id) + '">' + rotulo + '</button>';
    }
    var corpo = '';
    if (aba === 'formas') {
      var icones = { arredondado: '▭', retangulo: '▬', circulo: '◯',
                     triangulo: '△', seta: '➔', balao: '💬' };
      corpo = '<p class="peq cinza">Toque pra adicionar no quadro:</p>' +
        '<div class="mapa-grade">' + Object.keys(FORMAS).map(function (f) {
          return '<button class="mapa-ferramenta" data-mapa="novaForma" data-id="' +
            f + '"><span>' + icones[f] + '</span>' + FORMAS[f] + '</button>';
        }).join('') + '</div>' +
        '<button class="sol mapa-largo" data-mapa="novoRamo">🌿 Novo ramo</button>' +
        '<button class="mapa-largo" data-mapa="novaNota">🗒️ Nota adesiva</button>';
    } else if (aba === 'imagens') {
      corpo = '<p class="peq cinza">Imagem no nó selecionado — ou solta no quadro ' +
        'se nenhum estiver selecionado.</p>' +
        '<label class="bt sol mapa-largo">🖼️ Enviar imagem' +
        '<input type="file" id="mapa-img-arquivo-lateral" accept="image/*" hidden></label>' +
        '<label>Ou cole o link (https)<input id="mapa-img-link" ' +
        'placeholder="https://…" inputmode="url"></label>' +
        '<button class="mapa-largo" data-mapa="imagemLink">Adicionar pelo link</button>';
    } else if (aba === 'stickers') {
      corpo = '<p class="peq cinza">Toque num sticker: gruda no nó selecionado ' +
        'ou fica solto no quadro.</p><div class="mapa-stickers">' +
        STICKERS.map(function (e) {
          return '<button data-mapa="sticker" data-id="' + e +
            '" aria-label="Sticker ' + e + '">' + e + '</button>';
        }).join('') + '</div>';
    } else {
      corpo = '<p class="peq cinza">Notas adesivas soltas no quadro, ' +
        'pra bizu rápido:</p><div class="mapa-grade">' +
        [['amarelo', 'Amarela'], ['rosa', 'Rosa'], ['teal', 'Verde-água'],
         ['azul', 'Azul']].map(function (par) {
          return '<button class="mapa-ferramenta" data-mapa="novaNota" data-id="' +
            par[0] + '"><span>🗒️</span>' + par[1] + '</button>';
        }).join('') + '</div>';
    }
    var aberta = E && E.lateralAberta != null ? E.lateralAberta
      : (typeof window === 'undefined' || window.innerWidth > 820);
    return '<aside class="mapa-ui mapa-lateral' + (aberta ? ' aberta' : '') +
      '" aria-label="Ferramentas do mapa">' +
      '<div class="mapa-guias" role="tablist">' +
      guia('formas', 'Formas') + guia('imagens', 'Imagens') +
      guia('stickers', 'Stickers') + guia('notas', 'Notas') + '</div>' +
      '<div class="mapa-lateral-corpo">' + corpo + '</div></aside>';
  }
  function editorHTML() {
    return '<section class="faixa mapa-tela">' +
      '<div class="linha mapa-topo"><a class="bt mini" href="#mapa">← Meus mapas</a>' +
      '<span class="selo">' + (E.tipo === 'conteudo' ? 'Mapa de conteúdo' : 'Mapa de estudos') + '</span>' +
      '<span id="mapa-status" class="peq cinza" role="status"></span>' +
      '<span class="mapa-topo-acoes">' +
      '<button class="mini" data-mapa="salvar">Salvar</button>' +
      '<button class="forte mini" data-mapa="baixar">⬇ PDF</button></span></div>' +
      '<label class="mapa-titulo">Título do mapa' +
      '<input id="mapa-nome" maxlength="80" value="' + esc(E.titulo) + '"></label>' +
      '<div id="mapa-erro"></div>' +
      '<div class="mapa-palco" id="mapa-palco">' +
      '<div class="mapa-mundo" id="mapa-mundo"></div>' +
      painelFerramentasHTML() +
      // barra inferior de ferramentas (estilo referência)
      '<div class="mapa-ui mapa-inferior" role="toolbar" aria-label="Ferramentas rápidas">' +
      '<button class="mapa-mais" data-mapa="alternarLateral" ' +
      'aria-label="Abrir ferramentas">+</button>' +
      '<button data-mapa="novoRamo" title="Novo ramo">🌿 Ramo</button>' +
      '<button data-mapa="novaNota" title="Nota adesiva">🗒️</button>' +
      '<button data-mapa="ligar" id="mapa-ligar" title="Ligar dois nós">↗ Ligar</button>' +
      '<span class="mapa-sep"></span>' +
      '<button data-mapa="desfazer" id="mapa-desfazer" title="Desfazer (Ctrl+Z)" aria-label="Desfazer">↩</button>' +
      '<button data-mapa="refazer" id="mapa-refazer" title="Refazer (Ctrl+Shift+Z)" aria-label="Refazer">↪</button>' +
      '<button data-mapa="centralizar" title="Centralizar">◎</button>' +
      '<button data-mapa="neon" id="mapa-neon" title="Energia neon nos ramos" ' +
      'aria-pressed="' + !!(E.dados && E.dados.neon) + '">⚡</button>' +
      '<span class="mapa-sep"></span>' +
      '<button data-mapa="zoomMenos" aria-label="Diminuir zoom">−</button>' +
      '<span id="mapa-zoom-pct" class="mapa-pct">100%</span>' +
      '<button data-mapa="zoomMais" aria-label="Aumentar zoom">+</button>' +
      '<button data-mapa="telaCheia" id="mapa-cheia" title="Tela cheia" aria-label="Tela cheia">⛶</button>' +
      '</div>' +
      '<div class="mapa-ui" id="mapa-painel"></div>' +
      '</div>' +
      '<p class="peq cinza">Arraste os nós · toque num nó pra editar · ' +
      'arraste o fundo pra mover · pinça ou roda pra zoom · ' +
      'nó com <b>Q</b> abre as questões da matéria.</p></section>';
  }
  function noHTML(n, info) {
    var cor = CORES[n.cor] || CORES.branco;
    var t = tipoNo(n);
    var corGalho = RAMOS[((info || {})[n.id] || {}).cor] || RAMOS.amarelo;
    var partes = String(n.texto || '').split('\n');
    var titulo = partes[0] || '';
    var resto = partes.slice(1).join('\n');
    var texto = '<span class="mapa-no-txt"><b>' + esc(titulo) + '</b>' +
      (resto ? '<small>' + esc(resto).replace(/\n/g, '<br>') + '</small>' : '') +
      '</span>';
    var selos = (n.sticker && t !== 'sticker'
        ? '<i class="mapa-sticker-selo">' + esc(n.sticker) + '</i>' : '') +
      (n.materia ? '<i class="mapa-q" title="Abre questões de ' +
        esc(n.assunto || n.materia) + '">Q</i>' : '');
    var estilo = 'left:' + n.x + 'px;top:' + n.y + 'px;width:' + largNo(n) +
      'px;min-height:' + alturaNo(n) + 'px;font-size:' + fonteNo(n) + 'px;';
    var miolo = '';
    if (t === 'central') {
      miolo = (n.imagem ? '<img class="mapa-no-img" src="' + esc(n.imagem) +
        '" alt="" draggable="false">' : '') + texto;
    } else if (t === 'ramo') {
      estilo += '--galho:' + corGalho + ';';
      miolo = (n.imagem ? '<img class="mapa-no-img" src="' + esc(n.imagem) +
        '" alt="" draggable="false">' : '') + texto;
    } else if (t === 'nota') {
      estilo += 'background:linear-gradient(170deg,' + cor.fundo2 + ',' +
        cor.fundo + ');color:' + cor.texto + ';';
      miolo = (n.imagem ? '<img class="mapa-no-img" src="' + esc(n.imagem) +
        '" alt="" draggable="false">' : '') + texto;
    } else if (t === 'sticker') {
      miolo = '<span class="mapa-sticker-grande">' + esc(n.sticker || '⭐') + '</span>';
    } else if (t === 'imagem') {
      miolo = (n.imagem ? '<img class="mapa-no-img grande" src="' + esc(n.imagem) +
        '" alt="" draggable="false">' : '') + (n.texto ? texto : '');
    } else {
      estilo += 'background:linear-gradient(160deg,' + cor.fundo2 + ',' +
        cor.fundo + ');border-color:' + (cor.borda || '#1c1a14') +
        ';color:' + cor.texto + ';';
      miolo = (n.imagem ? '<img class="mapa-no-img" src="' + esc(n.imagem) +
        '" alt="" draggable="false">' : '') + texto;
    }
    return '<div class="mapa-no mapa-' + t +
      (t === 'forma' ? ' forma-' + (n.forma || 'arredondado') : '') +
      (E.sel === n.id ? ' sel' : '') +
      (E.ligando === n.id ? ' ligando' : '') + '" data-no="' + n.id +
      '" style="' + estilo + '">' + miolo + selos + '</div>';
  }
  function setasHTML() {
    var porId = {};
    E.dados.nos.forEach(function (n) { porId[n.id] = n; });
    var info = galhos(E.dados);
    return '<svg class="mapa-setas" width="3000" height="2200" viewBox="0 0 3000 2200">' +
      E.dados.setas.map(function (st) {
        var a = porId[st.de], b = porId[st.para];
        if (!a || !b) return '';
        var cor = RAMOS[(info[b.id] || {}).cor] || RAMOS.amarelo;
        if (st.corPropria && RAMOS[st.cor]) cor = RAMOS[st.cor];
        var prof = (info[b.id] || {}).prof || 1;
        var d = caminhoSeta(a, b);
        var sel = E.selSeta === st.id;
        return '<g class="mapa-fio' + (sel ? ' sel' : '') + '" data-seta="' + st.id + '">' +
          '<path class="mapa-fio-toque" d="' + d + '"/>' +
          (sel ? '<path class="mapa-fio-halo" d="' + d + '" stroke="' + cor + '"/>' : '') +
          '<path class="mapa-fio-cabo" d="' + d + '" stroke="' + cor +
          '" stroke-width="' + (prof <= 1 ? 5 : prof === 2 ? 3.4 : 2.6) + '"/>' +
          (E.dados.neon
            ? '<path class="mapa-fio-pulso" d="' + d + '" stroke="' + cor + '"/>'
            : '') +
          '</g>';
      }).join('') + '</svg>';
  }
  function pintar() {
    var mundo = document.getElementById('mapa-mundo');
    if (!mundo || !E) return;
    mundo.style.transform = 'translate(' + E.view.x + 'px,' + E.view.y +
      'px) scale(' + E.view.k + ')';
    var info = galhos(E.dados);
    mundo.innerHTML = setasHTML() + E.dados.nos.map(function (n) {
      return noHTML(n, info);
    }).join('');
    var pct = document.getElementById('mapa-zoom-pct');
    if (pct) pct.textContent = Math.round(E.view.k * 100) + '%';
    var neon = document.getElementById('mapa-neon');
    if (neon) { neon.classList.toggle('sol', !!E.dados.neon);
      neon.setAttribute('aria-pressed', !!E.dados.neon); }
    var bd = document.getElementById('mapa-desfazer');
    var br = document.getElementById('mapa-refazer');
    if (bd) bd.disabled = !E.passado.length;
    if (br) br.disabled = !E.futuro.length;
    pintarPainel();
  }
  function pintarSoSetas() {
    var mundo = document.getElementById('mapa-mundo');
    if (!mundo) return;
    var svg = mundo.querySelector('.mapa-setas');
    if (svg) svg.outerHTML = setasHTML();
  }
  function registrar() {
    if (!E) return;
    E.passado.push(JSON.stringify(E.dados));
    if (E.passado.length > 60) E.passado.shift();
    E.futuro = [];
  }
  function desfazer() {
    if (!E || !E.passado.length) return;
    E.futuro.push(JSON.stringify(E.dados));
    E.dados = JSON.parse(E.passado.pop());
    E.sel = null; E.selSeta = null; E.ligando = null;
    pintar(); agendarSalvar();
  }
  function refazer() {
    if (!E || !E.futuro.length) return;
    E.passado.push(JSON.stringify(E.dados));
    E.dados = JSON.parse(E.futuro.pop());
    E.sel = null; E.selSeta = null; E.ligando = null;
    pintar(); agendarSalvar();
  }
  function noSel() {
    return E && E.dados.nos.find(function (n) { return n.id === E.sel; });
  }
  function pintarPainel() {
    var painel = document.getElementById('mapa-painel');
    if (!painel || !E) return;
    var n = noSel();
    var ligar = document.getElementById('mapa-ligar');
    if (ligar) {
      ligar.classList.toggle('sol', !!E.ligando);
      ligar.textContent = E.ligando ? 'Toque no nó de destino…' : '↗ Ligar';
    }
    if (!n) {
      var st = E.dados.setas.find(function (x) { return x.id === E.selSeta; });
      if (!st) { painel.innerHTML = ''; return; }
      painel.innerHTML = '<div class="mapa-editar"><div class="linha entre">' +
        '<b>Ligação</b><button class="liso mini" data-mapa="fecharPainel" aria-label="Fechar">✕</button></div>' +
        '<div><span class="peq" style="font-weight:650">Cor do cabo</span>' +
        '<div class="linha" style="margin-top:6px">' +
        Object.keys(CORES_LINHA).map(function (k) {
          var destino = E.dados.nos.find(function (x) { return x.id === st.para; });
          var atual = st.corPropria ? st.cor
            : (destino && tipoNo(destino) === 'ramo'
               ? (galhos(E.dados)[destino.id] || {}).cor : st.cor);
          return '<button class="mapa-cor' + (atual === k ? ' sel' : '') +
            '" data-mapa="corLinha" data-id="' + k + '" aria-label="Cabo ' + k +
            '" style="background:radial-gradient(circle at 35% 35%,#fff,' +
            CORES_LINHA[k][1] + ' 55%,' + CORES_LINHA[k][0] + ')"></button>';
        }).join('') + '</div></div>' +
        '<div class="linha"><button class="liso mini" data-mapa="excluirSeta">' +
        'Excluir ligação</button></div></div>';
      return;
    }
    var materias = (ctx && ctx.materias) || [];
    var assuntos = n.materia ? assuntosDe(n.materia) : [];
    var rotulos = { central: 'Nó central', ramo: 'Ramo', forma: 'Forma',
                    nota: 'Nota adesiva', sticker: 'Sticker', imagem: 'Imagem' };
    painel.innerHTML = '<div class="mapa-editar">' +
      '<div class="linha entre"><b>' + (rotulos[tipoNo(n)] || 'Nó') + '</b>' +
      '<button class="liso mini" data-mapa="fecharPainel" aria-label="Fechar">✕</button></div>' +
      (tipoNo(n) === 'sticker' ? '' :
        '<label>Texto<textarea id="mapa-texto" rows="3" maxlength="240">' +
        esc(n.texto) + '</textarea></label>') +
      (tipoNo(n) === 'forma'
        ? '<div><span class="peq" style="font-weight:650">Forma</span>' +
          '<div class="linha" style="margin-top:6px">' +
          Object.keys(FORMAS).map(function (f) {
            return '<button class="mini' + ((n.forma || 'arredondado') === f ? ' sol' : '') +
              '" data-mapa="forma" data-id="' + f + '">' + FORMAS[f] + '</button>';
          }).join('') + '</div></div>' : '') +
      (tipoNo(n) === 'ramo' || tipoNo(n) === 'central'
        ? '<div><span class="peq" style="font-weight:650">Cor do galho</span>' +
          '<div class="linha" style="margin-top:6px">' +
          ORDEM_RAMOS.map(function (k) {
            return '<button class="mapa-cor' + (n.corRamo === k ? ' sel' : '') +
              '" data-mapa="corRamo" data-id="' + k + '" aria-label="Galho ' + k +
              '" style="background:' + RAMOS[k] + '"></button>';
          }).join('') + '</div></div>' : '') +
      '<div><span class="peq" style="font-weight:650">Cor</span><div class="linha" style="margin-top:6px">' +
      Object.keys(CORES).map(function (k) {
        return '<button class="mapa-cor' + (n.cor === k ? ' sel' : '') +
          '" data-mapa="cor" data-id="' + k + '" title="' + CORES[k].nome +
          '" aria-label="Cor ' + CORES[k].nome + '" style="background:' +
          CORES[k].fundo + '"></button>';
      }).join('') + '</div></div>' +
      '<div class="linha mapa-ajustes"><span class="peq" style="font-weight:650">Tamanho</span>' +
      Object.keys(TAMANHOS).map(function (k) {
        return '<button class="mini' + ((n.tam || 'm') === k ? ' sol' : '') +
          '" data-mapa="tamanho" data-id="' + k + '">' + TAMANHOS[k].nome + '</button>';
      }).join('') +
      '<span class="peq" style="font-weight:650">Fonte</span>' +
      '<button class="mini" data-mapa="fonteMenos" aria-label="Diminuir fonte">A−</button>' +
      '<button class="mini" data-mapa="fonteMais" aria-label="Aumentar fonte">A+</button></div>' +
      '<div>' + buscaLista(materias.length > 8, { alvo: '#mapa-materia', rotulo: 'Pesquisar matéria', placeholder: 'Ex.: português, penal', singular: 'matéria', plural: 'matérias', item: 'option' }) +
      '<label>Matéria ligada (abre as questões)<select id="mapa-materia">' +
      '<option value="">Nenhuma</option>' +
      materias.map(function (m) {
        return '<option value="' + esc(m) + '"' +
          (n.materia === m ? ' selected' : '') + '>' + esc(m) + '</option>';
      }).join('') + '</select></label></div>' +
      (n.materia
        ? '<div>' + buscaLista(assuntos.length > 8, { alvo: '#mapa-assunto', rotulo: 'Pesquisar assunto', placeholder: 'Ex.: crase, verbos', singular: 'assunto', plural: 'assuntos', item: 'option' }) +
          '<label>Assunto ligado (opcional)<select id="mapa-assunto">' +
          '<option value="">Matéria toda</option>' +
          assuntos.map(function (par) {
            return '<option value="' + esc(par[0]) + '"' +
              (n.assunto === par[0] ? ' selected' : '') + '>' +
              esc(par[0]) + ' (' + par[1] + ')</option>';
          }).join('') +
          (n.assunto && !assuntos.some(function (par) {
              return par[0] === n.assunto; })
            ? '<option value="' + esc(n.assunto) + '" selected>' +
              esc(n.assunto) + '</option>' : '') +
          '</select></label></div>'
        : '') +
      '<div class="linha mapa-ajustes">' +
      '<label class="bt mini">🖼️ ' + (n.imagem ? 'Trocar imagem' : 'Imagem no nó') +
      '<input type="file" id="mapa-img-arquivo" accept="image/*" hidden></label>' +
      (n.imagem ? '<button class="liso mini" data-mapa="removerImagem">Remover imagem</button>' : '') +
      (n.sticker && tipoNo(n) !== 'sticker'
        ? '<button class="liso mini" data-mapa="removerSticker">Remover sticker ' +
          esc(n.sticker) + '</button>' : '') +
      '</div>' +
      '<div class="linha">' +
      (n.materia ? '<button class="sol mini" data-mapa="treinar">Resolver questões de ' +
        esc(n.assunto || n.materia) + '</button>' : '') +
      '<button class="mini" data-mapa="ligar">↗ Ligar a partir daqui</button>' +
      '<button class="mini" data-mapa="caixaLigada">🌿 + Sub-ramo</button>' +
      '<button class="mini" data-mapa="duplicar">Duplicar</button>' +
      '<button class="liso mini" data-mapa="excluirCaixa">Excluir</button>' +
      '</div></div>';
    var texto = document.getElementById('mapa-texto');
    var registrouTexto = false;
    if (texto) texto.addEventListener('input', function () {
      if (!registrouTexto) { registrar(); registrouTexto = true; }
      n.texto = texto.value;
      var el = document.querySelector('[data-no="' + n.id + '"] .mapa-no-txt');
      if (el) {
        var partes = String(n.texto || '').split('\n');
        el.innerHTML = '<b>' + esc(partes[0] || '') + '</b>' +
          (partes.length > 1 ? '<small>' +
            esc(partes.slice(1).join('\n')).replace(/\n/g, '<br>') + '</small>' : '');
      }
      var caixaEl = document.querySelector('[data-no="' + n.id + '"]');
      if (caixaEl) caixaEl.style.minHeight = alturaNo(n) + 'px';
      pintarSoSetas(); agendarSalvar();
    });
    document.getElementById('mapa-materia').addEventListener('change', function (ev) {
      registrar();
      n.materia = ev.target.value; n.assunto = ''; pintar(); agendarSalvar();
    });
    var selAssunto = document.getElementById('mapa-assunto');
    if (selAssunto) selAssunto.addEventListener('change', function (ev) {
      registrar();
      n.assunto = ev.target.value; pintar(); agendarSalvar();
    });
  }
  function status(txt) {
    var el = document.getElementById('mapa-status');
    if (el) el.textContent = txt;
  }
  function erroEditor(e) {
    var el = document.getElementById('mapa-erro');
    if (el && e && e.codigo === 'plano') {
      el.innerHTML = '<div class="aviso-plano"><span>' + esc(e.message) +
        '</span><a class="bt forte mini" href="#planos">Ver plano Pro</a></div>';
    } else if (el) {
      el.innerHTML = '<p class="erro" role="alert">' + esc(e.message || e) + '</p>';
    }
    avisar(e.message || String(e));
  }

  var salvarTimer = null;
  function agendarSalvar() {
    status('Alterações não salvas…');
    clearTimeout(salvarTimer);
    salvarTimer = setTimeout(function () { salvar(true); }, 1200);
  }
  function salvar(silencioso) {
    if (!E) return Promise.resolve();
    status('Salvando…');
    return ctx.api('mapaSalvar', { id: E.id, tipo: E.tipo,
      titulo: E.titulo, dados: E.dados }).then(function (r) {
      E.id = r.mapa.id; E.resumo = r.resumo;
      status('Salvo ✓ ' + new Date().toLocaleTimeString('pt-BR',
        { hour: '2-digit', minute: '2-digit' }));
      if (!silencioso) avisar('Mapa salvo na sua conta.');
      return r;
    }).catch(function (e) {
      status('Não salvou');
      if (!silencioso || e.codigo === 'plano') erroEditor(e);
      throw e;
    });
  }

  function centralizar() {
    var palco = document.getElementById('mapa-palco');
    if (!palco || !E) return;
    var lim = limites(E.dados.nos);
    var k = Math.min(1, (palco.clientWidth - 32) / Math.max(lim.w, 1),
                     (palco.clientHeight - 32) / Math.max(lim.h, 1));
    E.view.k = Math.max(0.32, k);
    var recuo = palco.clientWidth > 820 ? 118 : 0; // painel lateral
    E.view.x = recuo + (palco.clientWidth - recuo - lim.w * E.view.k) / 2 - lim.x * E.view.k;
    E.view.y = (palco.clientHeight - lim.h * E.view.k) / 2 - lim.y * E.view.k + 26;
    pintar();
  }
  function zoom(fator, cx, cy) {
    var palco = document.getElementById('mapa-palco');
    if (!palco || !E) return;
    cx = cx == null ? palco.clientWidth / 2 : cx;
    cy = cy == null ? palco.clientHeight / 2 : cy;
    var k2 = Math.min(2.2, Math.max(0.25, E.view.k * fator));
    E.view.x = cx - (cx - E.view.x) * (k2 / E.view.k);
    E.view.y = cy - (cy - E.view.y) * (k2 / E.view.k);
    E.view.k = k2;
    var mundo = document.getElementById('mapa-mundo');
    if (mundo) mundo.style.transform = 'translate(' + E.view.x + 'px,' +
      E.view.y + 'px) scale(' + E.view.k + ')';
    var pct = document.getElementById('mapa-zoom-pct');
    if (pct) pct.textContent = Math.round(E.view.k * 100) + '%';
  }

  function montarEditor() {
    var palco = document.getElementById('mapa-palco');
    if (!palco || !E) return;
    var nome = document.getElementById('mapa-nome');
    nome.addEventListener('input', function () {
      E.titulo = nome.value; agendarSalvar();
    });
    centralizar();

    var ponteiros = new Map();
    var gesto = null; // {tipo:'no'|'fundo'|'pinca', ...}
    palco.addEventListener('pointerdown', function (ev) {
      if (ev.target.closest('.mapa-ui')) return;
      palco.setPointerCapture(ev.pointerId);
      ponteiros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (ponteiros.size === 2) {
        var p = [...ponteiros.values()];
        gesto = { tipo: 'pinca', d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y),
                  k: E.view.k };
        return;
      }
      var fio = ev.target.closest('.mapa-fio');
      if (fio && !E.ligando) {
        E.selSeta = fio.dataset.seta; E.sel = null;
        gesto = null; pintar(); return;
      }
      var el = ev.target.closest('.mapa-no');
      if (el) {
        var n = E.dados.nos.find(function (x) { return x.id === el.dataset.no; });
        if (E.ligando && E.ligando !== n.id) {
          var jaTem = E.dados.setas.some(function (s) {
            return s.de === E.ligando && s.para === n.id;
          });
          if (!jaTem) { registrar();
            E.dados.setas.push({ id: uid(), de: E.ligando, para: n.id, cor: 'amarelo' }); }
          E.ligando = null; E.sel = n.id;
          pintar(); agendarSalvar();
          gesto = null; return;
        }
        E.sel = n.id; E.selSeta = null;
        gesto = { tipo: 'no', n: n, sx: ev.clientX, sy: ev.clientY,
                  ox: n.x, oy: n.y, moveu: false };
        pintar();
      } else {
        gesto = { tipo: 'fundo', sx: ev.clientX, sy: ev.clientY,
                  ox: E.view.x, oy: E.view.y, moveu: false };
      }
    });
    palco.addEventListener('pointermove', function (ev) {
      if (!ponteiros.has(ev.pointerId)) return;
      ponteiros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (!gesto) return;
      if (gesto.tipo === 'pinca' && ponteiros.size >= 2) {
        var p = [...ponteiros.values()];
        var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        var r = palco.getBoundingClientRect();
        var cx = (p[0].x + p[1].x) / 2 - r.left;
        var cy = (p[0].y + p[1].y) / 2 - r.top;
        zoom((gesto.k * d / Math.max(gesto.d, 1)) / E.view.k, cx, cy);
        return;
      }
      var dx = ev.clientX - gesto.sx, dy = ev.clientY - gesto.sy;
      if (Math.hypot(dx, dy) > 4) gesto.moveu = true;
      if (gesto.tipo === 'no' && gesto.moveu) {
        if (!gesto.registrou) { registrar(); gesto.registrou = true; }
        gesto.n.x = Math.round(gesto.ox + dx / E.view.k);
        gesto.n.y = Math.round(gesto.oy + dy / E.view.k);
        var el = palco.querySelector('[data-no="' + gesto.n.id + '"]');
        if (el) { el.style.left = gesto.n.x + 'px'; el.style.top = gesto.n.y + 'px'; }
        pintarSoSetas();
      } else if (gesto.tipo === 'fundo' && gesto.moveu) {
        E.view.x = gesto.ox + dx; E.view.y = gesto.oy + dy;
        var mundo = document.getElementById('mapa-mundo');
        if (mundo) mundo.style.transform = 'translate(' + E.view.x + 'px,' +
          E.view.y + 'px) scale(' + E.view.k + ')';
      }
    });
    function soltar(ev) {
      ponteiros.delete(ev.pointerId);
      if (!gesto) return;
      if (gesto.tipo === 'no' && gesto.moveu) agendarSalvar();
      if (gesto.tipo === 'fundo' && !gesto.moveu) {
        E.sel = null; E.selSeta = null; E.ligando = null; pintar();
      }
      if (ponteiros.size < 2 && gesto.tipo === 'pinca') gesto = null;
      else if (!ponteiros.size) gesto = null;
    }
    palco.addEventListener('pointerup', soltar);
    palco.addEventListener('pointercancel', soltar);
    palco.addEventListener('wheel', function (ev) {
      if (ev.target.closest('.mapa-ui')) return;
      ev.preventDefault();
      var r = palco.getBoundingClientRect();
      zoom(ev.deltaY < 0 ? 1.12 : 0.89, ev.clientX - r.left, ev.clientY - r.top);
    }, { passive: false });
    palco.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        if (ev.shiftKey) refazer(); else desfazer();
      }
    });
    document.addEventListener('fullscreenchange', function () {
      var b = document.getElementById('mapa-cheia');
      if (b) b.textContent = document.fullscreenElement ? '✕' : '⛶';
      setTimeout(function () { if (E) pintar(); }, 60);
    });
  }

  /* ---------- imagem no nó (upload reduzido ou link https) ---------- */
  function aplicarImagem(url) {
    if (!E) return;
    registrar();
    var n = noSel();
    if (n && tipoNo(n) !== 'sticker') {
      n.imagem = url;
    } else {
      var palco = document.getElementById('mapa-palco');
      var cx = palco ? (palco.clientWidth / 2 - E.view.x) / E.view.k - 108 : 500;
      var cy = palco ? (palco.clientHeight / 2 - E.view.y) / E.view.k - 80 : 300;
      n = caixa('Legenda da imagem', Math.round(cx), Math.round(cy), 'branco');
      n.tipoNo = 'imagem'; n.imagem = url;
      E.dados.nos.push(n);
    }
    E.sel = n.id; E.selSeta = null;
    pintar(); agendarSalvar();
    avisar('Imagem adicionada ao mapa. 🖼️');
  }
  function imagemDeArquivo(arquivo) {
    if (!arquivo) return;
    var url = URL.createObjectURL(arquivo);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      var escala = Math.min(1, 480 / Math.max(img.width, img.height));
      var tela = document.createElement('canvas');
      tela.width = Math.max(1, Math.round(img.width * escala));
      tela.height = Math.max(1, Math.round(img.height * escala));
      tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
      var dados = tela.toDataURL('image/jpeg', 0.78);
      // servidor guarda o mapa inteiro em 256 KB: imagem pesada demais barra
      var atual = JSON.stringify(E.dados).length;
      if (dados.length > 90000 || atual + dados.length > 230000) {
        avisar('Imagem grande demais pro mapa. Tente uma menor ou cole o link dela.');
        return;
      }
      aplicarImagem(dados);
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      avisar('Não deu pra ler essa imagem. Tente outra.');
    };
    img.src = url;
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('change', function (ev) {
      if (ev.target && /^mapa-img-arquivo/.test(ev.target.id || '')) {
        imagemDeArquivo(ev.target.files && ev.target.files[0]);
        ev.target.value = '';
      }
    });
  }

  /* ---------- acoes (data-mapa) ---------- */
  function criarMapa(tipo, titulo, dados) {
    return ctx.api('mapaSalvar', { id: null, tipo: tipo,
      titulo: titulo, dados: dados }).then(function (r) {
      ctx.ir('mapa-' + r.mapa.id);
    }).catch(function (e) {
      avisar(e.message);
      if (e.codigo === 'plano') ctx.ir('planos');
    });
  }
  var acoes = {
    modelo: function (b) {
      var m = MODELOS.find(function (x) { return x.id === b.dataset.id; });
      if (m) criarMapa(m.tipo, m.titulo, m.dados());
    },
    branco: function (b) {
      var tipo = b.dataset.id === 'conteudo' ? 'conteudo' : 'estudos';
      criarMapa(tipo, tipo === 'conteudo' ? 'Minha trilha' : 'Meu cronograma',
                emBranco(tipo));
    },
    excluirLista: function (b) {
      if (!b.dataset.sim) {
        b.dataset.sim = '1'; b.textContent = 'Toque de novo pra excluir';
        setTimeout(function () {
          if (b.isConnected) { delete b.dataset.sim; b.textContent = 'Excluir'; }
        }, 3500);
        return;
      }
      ctx.api('mapaExcluir', { id: b.dataset.id }).then(function () {
        avisar('Mapa excluído.'); ctx.ir('mapa');
      }).catch(function (e) { avisar(e.message); });
    },
    baixarLista: function (b) {
      b.disabled = true; b.textContent = 'Montando PDF…';
      ctx.api('mapaObter', { id: b.dataset.id }).then(function (r) {
        return baixarPDF(r.mapa);
      }).then(function () {
        avisar('PDF baixado, com a marca do Bizu Militar. 💀');
        ctx.ir('mapa');
      }).catch(function (e) {
        b.disabled = false; b.textContent = 'Baixar PDF';
        avisar(e.message);
        if (e.codigo === 'plano') ctx.ir('planos');
      });
    },
    aba: function (b) {
      E.aba = b.dataset.id; E.lateralAberta = true;
      var palco = document.getElementById('mapa-palco');
      var antiga = palco && palco.querySelector('.mapa-lateral');
      if (antiga) antiga.outerHTML = painelFerramentasHTML();
    },
    alternarLateral: function () {
      var lat0 = document.querySelector('.mapa-lateral');
      E.lateralAberta = !(lat0 && lat0.classList.contains('aberta'));
      var lat = document.querySelector('.mapa-lateral');
      if (lat) lat.classList.toggle('aberta', E.lateralAberta);
    },
    neon: function () {
      registrar();
      E.dados.neon = !E.dados.neon;
      pintar(); agendarSalvar();
      avisar(E.dados.neon ? 'Energia neon ligada ⚡' : 'Neon desligado.');
    },
    centroDoPalco: function () {
      var palco = document.getElementById('mapa-palco');
      return {
        x: palco ? (palco.clientWidth / 2 - E.view.x) / E.view.k : 500,
        y: palco ? (palco.clientHeight / 2 - E.view.y) / E.view.k : 320
      };
    },
    novaForma: function (b) {
      var c = acoes.centroDoPalco();
      var n = caixa('Nova forma', Math.round(c.x - 95), Math.round(c.y - 34),
                    'amarelo');
      n.forma = b.dataset.id;
      registrar();
      E.dados.nos.push(n); E.sel = n.id; E.selSeta = null;
      pintar(); agendarSalvar();
    },
    novoRamo: function () {
      var pai = noSel();
      registrar();
      var n;
      if (pai) {
        var filhos = E.dados.setas.filter(function (s) {
          return s.de === pai.id;
        }).length;
        n = noRamo('Novo ramo', pai.x + largNo(pai) + 120,
                   pai.y + filhos * 64 - 20,
                   tipoNo(pai) === 'central'
                     ? ORDEM_RAMOS[filhos % ORDEM_RAMOS.length] : pai.corRamo);
        E.dados.setas.push(seta(pai, n));
      } else {
        var c = acoes.centroDoPalco();
        n = noRamo('Novo ramo', Math.round(c.x - 100), Math.round(c.y - 20),
                   ORDEM_RAMOS[E.dados.nos.length % ORDEM_RAMOS.length]);
      }
      E.dados.nos.push(n); E.sel = n.id; E.selSeta = null;
      pintar(); agendarSalvar();
      var texto = document.getElementById('mapa-texto');
      if (texto) { texto.focus(); texto.select(); }
    },
    novaNota: function (b) {
      var c = acoes.centroDoPalco();
      var n = noNota('Anote aqui…', Math.round(c.x - 88), Math.round(c.y - 60),
                     b.dataset.id || 'amarelo');
      registrar();
      E.dados.nos.push(n); E.sel = n.id; E.selSeta = null;
      pintar(); agendarSalvar();
      var texto = document.getElementById('mapa-texto');
      if (texto) { texto.focus(); texto.select(); }
    },
    sticker: function (b) {
      registrar();
      var n = noSel();
      if (n && tipoNo(n) !== 'sticker') {
        n.sticker = b.dataset.id;
      } else {
        var c = acoes.centroDoPalco();
        n = noSticker(b.dataset.id, Math.round(c.x - 38), Math.round(c.y - 38));
        E.dados.nos.push(n);
      }
      E.sel = n.id; E.selSeta = null;
      pintar(); agendarSalvar();
    },
    imagemLink: function () {
      var campo = document.getElementById('mapa-img-link');
      var url = campo ? campo.value.trim() : '';
      if (!/^https:\/\/[^\s]+$/.test(url)) {
        avisar('Cole um link de imagem começando com https://');
        return;
      }
      aplicarImagem(url);
    },
    removerImagem: function () {
      var n = noSel(); if (!n) return;
      registrar(); delete n.imagem; pintar(); agendarSalvar();
    },
    removerSticker: function () {
      var n = noSel(); if (!n) return;
      registrar(); delete n.sticker; pintar(); agendarSalvar();
    },
    forma: function (b) {
      var n = noSel(); if (!n) return;
      registrar(); n.forma = b.dataset.id; pintar(); agendarSalvar();
    },
    corRamo: function (b) {
      var n = noSel(); if (!n) return;
      registrar();
      n.corRamo = b.dataset.id; n.corRamoPropria = true;
      pintar(); agendarSalvar();
    },
    novaCaixa: function () {
      var palco = document.getElementById('mapa-palco');
      var cx = palco ? (palco.clientWidth / 2 - E.view.x) / E.view.k - LARG / 2 : 420;
      var cy = palco ? (palco.clientHeight / 2 - E.view.y) / E.view.k - 30 : 300;
      var n = caixa('Nova caixa', Math.round(cx), Math.round(cy), 'amarelo');
      registrar();
      E.dados.nos.push(n); E.sel = n.id; E.selSeta = null;
      pintar(); agendarSalvar();
      var texto = document.getElementById('mapa-texto');
      if (texto) { texto.focus(); texto.select(); }
    },
    ligar: function () {
      if (E.ligando) { E.ligando = null; pintar(); return; }
      if (!E.sel) { avisar('Toque primeiro no nó de onde o ramo sai.'); return; }
      E.ligando = E.sel; pintar();
      avisar('Agora toque no nó que recebe o ramo.');
    },
    cor: function (b) {
      var n = noSel(); if (!n || n.cor === b.dataset.id) return;
      registrar();
      n.cor = b.dataset.id; pintar(); agendarSalvar();
    },
    tamanho: function (b) {
      var n = noSel(); if (!n || (n.tam || 'm') === b.dataset.id) return;
      registrar();
      n.tam = b.dataset.id; pintar(); agendarSalvar();
    },
    fonteMais: function () {
      var n = noSel(); if (!n || (n.fonte || 0) >= 5) return;
      registrar(); n.fonte = (n.fonte || 0) + 1; pintar(); agendarSalvar();
    },
    fonteMenos: function () {
      var n = noSel(); if (!n || (n.fonte || 0) <= -3) return;
      registrar(); n.fonte = (n.fonte || 0) - 1; pintar(); agendarSalvar();
    },
    caixaLigada: function () { acoes.novoRamo(); },
    corLinha: function (b) {
      var st = E.dados.setas.find(function (x) { return x.id === E.selSeta; });
      if (!st || !RAMOS[b.dataset.id]) return;
      var destino = E.dados.nos.find(function (x) { return x.id === st.para; });
      var atual = st.corPropria ? st.cor
        : (destino && tipoNo(destino) === 'ramo'
           ? (galhos(E.dados)[destino.id] || {}).cor : st.cor);
      if (atual === b.dataset.id && st.corPropria) return;
      registrar();
      st.cor = b.dataset.id; st.corPropria = true;
      if (destino && tipoNo(destino) === 'ramo') {
        // galho inteiro troca junto: ramo + sub-ramos herdam
        destino.corRamo = b.dataset.id; destino.corRamoPropria = true;
      }
      pintar(); agendarSalvar();
    },
    excluirSeta: function () {
      if (!E.selSeta) return;
      registrar();
      E.dados.setas = E.dados.setas.filter(function (x) { return x.id !== E.selSeta; });
      E.selSeta = null; pintar(); agendarSalvar();
    },
    fecharPainel: function () { E.sel = null; E.selSeta = null; pintar(); },
    desfazer: function () { desfazer(); },
    refazer: function () { refazer(); },
    telaCheia: function () {
      var palco = document.getElementById('mapa-palco');
      if (!palco) return;
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (palco.classList.contains('mapa-cheia')) {
        palco.classList.remove('mapa-cheia');
        document.body.style.overflow = '';
        setTimeout(function () { pintar(); }, 60);
        return;
      }
      var pedido = palco.requestFullscreen
        ? palco.requestFullscreen().catch(function () { return null; })
        : Promise.resolve(null);
      pedido.then(function () {
        if (!document.fullscreenElement) {
          // iPhone/sem fullscreen de elemento: tela cheia via CSS
          palco.classList.add('mapa-cheia');
          document.body.style.overflow = 'hidden';
        }
        setTimeout(function () { pintar(); }, 60);
      });
    },
    duplicar: function () {
      var n = noSel(); if (!n) return;
      registrar();
      var copia = JSON.parse(JSON.stringify(n));
      copia.id = uid(); copia.x += 36; copia.y += 36;
      E.dados.nos.push(copia); E.sel = copia.id;
      pintar(); agendarSalvar();
    },
    excluirCaixa: function (b) {
      var n = noSel(); if (!n) return;
      if (!b.dataset.sim) {
        b.dataset.sim = '1'; b.textContent = 'Toque de novo pra excluir';
        setTimeout(function () { if (b.isConnected) pintarPainel(); }, 3500);
        return;
      }
      registrar();
      E.dados.nos = E.dados.nos.filter(function (x) { return x.id !== n.id; });
      E.dados.setas = E.dados.setas.filter(function (s) {
        return s.de !== n.id && s.para !== n.id;
      });
      E.sel = null; pintar(); agendarSalvar();
    },
    treinar: function () {
      var n = noSel(); if (!n || !n.materia) return;
      salvar(true).catch(function () {}).then(function () {
        ctx.estudar({ materia: n.materia,
          assunto: n.assunto || undefined,
          voltar: { href: '#mapa-' + E.id, rotulo: 'Voltar para o meu mapa' } });
      });
    },
    zoomMais: function () { zoom(1.25); },
    zoomMenos: function () { zoom(0.8); },
    centralizar: function () { centralizar(); },
    salvar: function () { salvar(false).catch(function () {}); },
    baixar: function (b) {
      b.disabled = true; b.textContent = 'Montando PDF…';
      salvar(true).then(function () {
        return baixarPDF({ id: E.id, tipo: E.tipo, titulo: E.titulo,
                           dados: E.dados });
      }).then(function (r) {
        E.resumo = r.resumo;
        avisar('PDF baixado, com a marca do Bizu Militar. 💀');
        var erro = document.getElementById('mapa-erro');
        if (erro) erro.innerHTML = avisoUsoHTML(r.resumo);
      }).catch(function (e) { erroEditor(e); })
        .finally(function () {
          b.disabled = false; b.textContent = '⬇ PDF';
        });
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-mapa]');
      if (b && acoes[b.dataset.mapa]) acoes[b.dataset.mapa](b);
    });
  }

  /* ---------- entrada ---------- */
  function tela(c, id) {
    ctx = c;
    if (!c.S || !c.S.eu) { E = null; return Promise.resolve(vitrineHTML()); }
    if (id) {
      return c.api('mapaObter', { id: id }).then(function (r) {
        E = { id: r.mapa.id, tipo: r.mapa.tipo, titulo: r.mapa.titulo,
              dados: converterDados(r.mapa.dados || {}),
              resumo: r.resumo, sel: null, selSeta: null, ligando: null,
              passado: [], futuro: [], aba: 'formas', lateralAberta: null,
              view: { x: 0, y: 0, k: 1 } };
        setTimeout(montarEditor, 0);
        return editorHTML();
      }).catch(function (e) {
        return cabecaHTML('Meu Mapa') + '<section class="faixa"><div class="vazio">' +
          '<h3>' + esc(e.message) + '</h3>' +
          '<a class="bt sol" href="#mapa">Ver meus mapas</a></div></section>';
      });
    }
    E = null;
    return c.api('mapasListar').then(function (r) {
      lista = r;
      return listaHTML();
    });
  }

  var apiPublica = { tela: tela,
    _teste: { MODELOS: MODELOS, emBranco: emBranco, svgDoMapa: svgDoMapa,
              jpegParaPdf: jpegParaPdf, linhasDe: linhasDe,
              alturaNo: alturaNo, limites: limites, assuntosDe: assuntosDe,
              editorHTML: function () { return editorHTML(); },
              converterDados: converterDados, galhos: galhos,
              painelFerramentasHTML: painelFerramentasHTML, acoes: acoes,
              setE: function (e) { E = e; }, noHTML: noHTML, setasHTML: setasHTML } };
  if (typeof window !== 'undefined') window.BizuMapa = apiPublica;
  if (typeof module !== 'undefined' && module.exports) module.exports = apiPublica;
})();
