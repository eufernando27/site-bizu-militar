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
    amarelo: { fundo: '#ffd60a', texto: '#1c1a14', nome: 'Amarelo' },
    preto:   { fundo: '#1c1a14', texto: '#ffffff', nome: 'Preto' },
    branco:  { fundo: '#ffffff', texto: '#1c1a14', nome: 'Branco' },
    verde:   { fundo: '#dff3e6', texto: '#14532d', nome: 'Verde' },
    vermelho:{ fundo: '#fbe3df', texto: '#7c1d10', nome: 'Vermelho' },
    azul:    { fundo: '#dbeafe', texto: '#1e3a5f', nome: 'Azul' },
    roxo:    { fundo: '#ede9fe', texto: '#3b2a6b', nome: 'Roxo' },
    laranja: { fundo: '#ffedd5', texto: '#6b3410', nome: 'Laranja' }
  };
  var LARG = 190; // largura da caixa (mundo)
  var seq = 0;
  function uid() {
    return 'n' + Date.now().toString(36) + (seq++).toString(36) +
      Math.random().toString(36).slice(2, 6);
  }
  function caixa(texto, x, y, cor, materia, assunto) {
    return { id: uid(), texto: texto, x: x, y: y,
             cor: cor || 'branco', materia: materia || '',
             assunto: assunto || '' };
  }
  // assuntos reais da materia no banco: [[nome, quantidade], ...]
  function assuntosDe(materia) {
    var m = ctx && ctx.S && ctx.S.materias && ctx.S.materias[materia];
    return Object.entries((m && m.assuntos) || {})
      .sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'); });
  }
  function seta(de, para) { return { id: uid(), de: de.id || de, para: para.id || para }; }

  /* ---------- modelos prontos (editaveis) ---------- */
  function modeloCronograma() {
    var centro = caixa('MINHA SEMANA\nde estudos', 520, 330, 'preto');
    var dias = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
    var nos = [centro], setas = [];
    dias.forEach(function (d, i) {
      var ang = (i / dias.length) * Math.PI * 2 - Math.PI / 2;
      var n = caixa(d + '\n07h–09h: matéria\n19h–21h: questões',
        Math.round(520 + Math.cos(ang) * 430),
        Math.round(330 + Math.sin(ang) * 300),
        i % 2 ? 'branco' : 'amarelo');
      nos.push(n); setas.push(seta(centro, n));
    });
    return { nos: nos, setas: setas };
  }
  function modeloTrilha() {
    var passos = [
      ['COMECE AQUI\numa matéria por vez', 'preto', ''],
      ['1. Língua Portuguesa', 'amarelo', 'Língua Portuguesa'],
      ['2. Raciocínio Lógico\ne Matemática', 'branco', 'Raciocínio Lógico e Matemática'],
      ['3. Direito Constitucional', 'amarelo', 'Direito Constitucional'],
      ['4. Direito Administrativo', 'branco', 'Direito Administrativo'],
      ['5. Informática', 'amarelo', 'Informática'],
      ['6. História e Geografia\ndo Brasil', 'branco', 'História do Brasil'],
      ['REVISÃO GERAL\n+ simulado cronometrado', 'preto', '']
    ];
    var nos = [], setas = [];
    passos.forEach(function (p, i) {
      var n = caixa(p[0], 140 + (i % 2) * 460, 60 + i * 150, p[1], p[2]);
      nos.push(n);
      if (i) setas.push(seta(nos[i - 1], n));
    });
    return { nos: nos, setas: setas };
  }
  function modeloRevisao() {
    var a = caixa('ERREI a questão', 80, 300, 'vermelho');
    var b = caixa('Revisar em 1 dia\nentender o erro', 400, 160, 'laranja');
    var c = caixa('Revisar em 3 dias\nrefazer parecidas', 720, 300, 'amarelo');
    var d = caixa('Revisar em 7 dias', 400, 470, 'azul');
    var e = caixa('DOMINEI 💀\nsai da fila', 760, 560, 'verde');
    var f = caixa('Errei de novo?\nvolta pro começo', 80, 560, 'branco');
    return { nos: [a, b, c, d, e, f],
             setas: [seta(a, b), seta(b, c), seta(c, d), seta(d, e), seta(d, f), seta(f, a)] };
  }
  function emBranco(tipo) {
    var centro = tipo === 'conteudo'
      ? caixa('Minha trilha\ncomece por aqui', 420, 300, 'preto')
      : caixa('Meu cronograma\nmonte do seu jeito', 420, 300, 'preto');
    var outra = caixa('Toque pra editar', 420, 480, 'amarelo');
    return { nos: [centro, outra], setas: [seta(centro, outra)] };
  }
  var MODELOS = [
    { id: 'cronograma', tipo: 'estudos', titulo: 'Cronograma semanal',
      descricao: 'Sua semana num mapa: dias, horários e o que estudar em cada um.',
      dados: modeloCronograma },
    { id: 'trilha', tipo: 'conteudo', titulo: 'Trilha por matéria',
      descricao: 'A ordem dos estudos, matéria por matéria, com setas — cada caixa abre as questões dela.',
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
    return Math.max(58, linhasDe(n.texto, 23).length * 20 + 26);
  }
  function limites(nos) {
    if (!nos.length) return { x: 0, y: 0, w: 800, h: 600 };
    var x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
    nos.forEach(function (n) {
      x1 = Math.min(x1, n.x); y1 = Math.min(y1, n.y);
      x2 = Math.max(x2, n.x + LARG); y2 = Math.max(y2, n.y + alturaNo(n));
    });
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function caminhoSeta(a, b) {
    var x1 = a.x + LARG / 2, y1 = a.y + alturaNo(a) / 2;
    var x2 = b.x + LARG / 2, y2 = b.y + alturaNo(b) / 2;
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    var dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1;
    var curva = Math.min(46, d * 0.16);
    var cx = mx - dy / d * curva, cy = my + dx / d * curva;
    return 'M' + x1 + ' ' + y1 + ' Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) +
           ' ' + x2 + ' ' + y2;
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
    // setas
    s.push('<g transform="translate(' + ox + ' ' + oy + ')">');
    setas.forEach(function (st) {
      var a = porId[st.de], b = porId[st.para];
      if (!a || !b) return;
      s.push('<path d="' + caminhoSeta(a, b) + '" fill="none" stroke="#1c1a14" ' +
             'stroke-width="2.6" marker-end="url(#ponta)"/>');
    });
    // caixas
    nos.forEach(function (n) {
      var cor = CORES[n.cor] || CORES.branco, h = alturaNo(n);
      s.push('<rect x="' + n.x + '" y="' + n.y + '" width="' + LARG + '" height="' + h +
             '" rx="14" fill="' + cor.fundo + '" stroke="#1c1a14" stroke-width="2"/>');
      var linhas = linhasDe(n.texto, 23);
      var y0 = n.y + h / 2 - (linhas.length - 1) * 10 + 6;
      linhas.forEach(function (l, i) {
        s.push('<text x="' + (n.x + LARG / 2) + '" y="' + (y0 + i * 20) +
               '" text-anchor="middle" font-family="sans-serif" font-size="15" ' +
               'font-weight="650" fill="' + cor.texto + '">' + esc(l) + '</text>');
      });
      if (n.materia) {
        s.push('<circle cx="' + (n.x + LARG - 14) + '" cy="' + (n.y + 14) +
               '" r="9" fill="#ffd60a" stroke="#1c1a14" stroke-width="1.6"/>' +
               '<text x="' + (n.x + LARG - 14) + '" y="' + (n.y + 19) +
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
            '<span class="peq cinza">' + m.caixas + (m.caixas === 1 ? ' caixa' : ' caixas') +
            ' · editado em ' + new Date(m.atualizadoEm).toLocaleDateString('pt-BR') + '</span>' +
            '<div class="linha"><a class="bt sol mini" href="#mapa-' + m.id + '">Abrir e editar</a>' +
            '<button class="mini" data-mapa="baixarLista" data-id="' + m.id + '">Baixar PDF</button>' +
            '<button class="liso mini" data-mapa="excluirLista" data-id="' + m.id + '">Excluir</button></div>' +
            '</div></article>';
        }).join('') + '</div>'
      : '<div class="vazio"><h3>Você ainda não tem mapa</h3>' +
        '<p class="cinza">Escolha um modelo abaixo e ajuste do seu jeito — arraste as caixas, ligue com setas e baixe o PDF.</p></div>';
    return cabecaHTML('Monte seu cronograma e a ordem das matérias num mapa só: ' +
        'caixas, setas e cores, salvo na sua conta e com PDF pra baixar.') +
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
        'caixas, setas e cores, salvo na sua conta e com PDF pra baixar.') +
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
  function editorHTML() {
    return '<section class="faixa mapa-tela">' +
      '<div class="linha mapa-topo"><a class="bt mini" href="#mapa">← Meus mapas</a>' +
      '<span class="selo">' + (E.tipo === 'conteudo' ? 'Mapa de conteúdo' : 'Mapa de estudos') + '</span>' +
      '<span id="mapa-status" class="peq cinza" role="status"></span></div>' +
      '<label class="mapa-titulo">Título do mapa' +
      '<input id="mapa-nome" maxlength="80" value="' + esc(E.titulo) + '"></label>' +
      '<div id="mapa-erro"></div>' +
      '<div class="mapa-ferramentas" role="toolbar" aria-label="Ferramentas do mapa">' +
      '<button class="sol mini" data-mapa="novaCaixa">+ Caixa</button>' +
      '<button class="mini" data-mapa="ligar" id="mapa-ligar">↗ Ligar caixas</button>' +
      '<button class="mini" data-mapa="zoomMenos" aria-label="Diminuir zoom">−</button>' +
      '<button class="mini" data-mapa="zoomMais" aria-label="Aumentar zoom">+</button>' +
      '<button class="mini" data-mapa="centralizar">Centralizar</button>' +
      '<span class="mapa-espaco"></span>' +
      '<button class="mini" data-mapa="salvar">Salvar</button>' +
      '<button class="forte mini" data-mapa="baixar">⬇ Baixar PDF</button></div>' +
      '<p class="peq cinza mapa-dica">Arraste as caixas com o dedo. Toque numa caixa pra editar o texto, ' +
      'a cor e ligar a matéria e o assunto. Arraste o fundo pra mover o mapa; pinça pra dar zoom.</p>' +
      '<div class="mapa-palco" id="mapa-palco"><div class="mapa-mundo" id="mapa-mundo"></div></div>' +
      '<div id="mapa-painel"></div></section>';
  }

  function noHTML(n) {
    var cor = CORES[n.cor] || CORES.branco;
    return '<div class="mapa-no' + (E.sel === n.id ? ' sel' : '') +
      (E.ligando === n.id ? ' ligando' : '') + '" data-no="' + n.id + '" ' +
      'style="left:' + n.x + 'px;top:' + n.y + 'px;width:' + LARG + 'px;' +
      'min-height:' + alturaNo(n) + 'px;background:' + cor.fundo +
      ';color:' + cor.texto + '">' +
      '<span>' + esc(n.texto).replace(/\n/g, '<br>') + '</span>' +
      (n.materia ? '<i class="mapa-q" title="Abre questões de ' +
        esc(n.assunto || n.materia) + '">Q</i>' : '') +
      '</div>';
  }
  function setasHTML() {
    var porId = {};
    E.dados.nos.forEach(function (n) { porId[n.id] = n; });
    return '<svg class="mapa-setas" width="3000" height="2200" viewBox="0 0 3000 2200">' +
      '<defs><marker id="mapa-ponta" viewBox="0 0 10 10" refX="8" refY="5" ' +
      'markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
      '<path d="M0 0L10 5L0 10z" fill="#1c1a14"/></marker></defs>' +
      E.dados.setas.map(function (st) {
        var a = porId[st.de], b = porId[st.para];
        return a && b ? '<path d="' + caminhoSeta(a, b) + '" fill="none" ' +
          'stroke="#1c1a14" stroke-width="2.6" marker-end="url(#mapa-ponta)"/>' : '';
      }).join('') + '</svg>';
  }
  function pintar() {
    var mundo = document.getElementById('mapa-mundo');
    if (!mundo || !E) return;
    mundo.style.transform = 'translate(' + E.view.x + 'px,' + E.view.y +
      'px) scale(' + E.view.k + ')';
    mundo.innerHTML = setasHTML() + E.dados.nos.map(noHTML).join('');
    pintarPainel();
  }
  function pintarSoSetas() {
    var mundo = document.getElementById('mapa-mundo');
    if (!mundo) return;
    var svg = mundo.querySelector('.mapa-setas');
    if (svg) svg.outerHTML = setasHTML();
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
      ligar.textContent = E.ligando ? 'Toque na caixa de destino…' : '↗ Ligar caixas';
    }
    if (!n) {
      painel.innerHTML = '<p class="peq cinza" style="margin-top:12px">' +
        (E.ligando ? 'Agora toque na caixa que recebe a seta.'
                   : 'Toque numa caixa pra editar. Pra ligar duas, selecione a primeira e toque em “Ligar caixas”.') +
        '</p>';
      return;
    }
    var materias = (ctx && ctx.materias) || [];
    var assuntos = n.materia ? assuntosDe(n.materia) : [];
    painel.innerHTML = '<div class="caixa mapa-editar">' +
      '<label>Texto da caixa<textarea id="mapa-texto" rows="3" maxlength="240">' +
      esc(n.texto) + '</textarea></label>' +
      '<div><span class="peq" style="font-weight:650">Cor</span><div class="linha" style="margin-top:6px">' +
      Object.keys(CORES).map(function (k) {
        return '<button class="mapa-cor' + (n.cor === k ? ' sel' : '') +
          '" data-mapa="cor" data-id="' + k + '" title="' + CORES[k].nome +
          '" aria-label="Cor ' + CORES[k].nome + '" style="background:' +
          CORES[k].fundo + '"></button>';
      }).join('') + '</div></div>' +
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
      '<div class="linha">' +
      (n.materia ? '<button class="sol mini" data-mapa="treinar">Resolver questões de ' +
        esc(n.assunto || n.materia) + '</button>' : '') +
      '<button class="mini" data-mapa="ligar">↗ Ligar a partir daqui</button>' +
      '<button class="mini" data-mapa="duplicar">Duplicar caixa</button>' +
      '<button class="liso mini" data-mapa="excluirCaixa">Excluir caixa</button>' +
      '</div></div>';
    var texto = document.getElementById('mapa-texto');
    texto.addEventListener('input', function () {
      n.texto = texto.value;
      var el = document.querySelector('[data-no="' + n.id + '"] span');
      if (el) el.innerHTML = esc(n.texto).replace(/\n/g, '<br>');
      var caixaEl = document.querySelector('[data-no="' + n.id + '"]');
      if (caixaEl) caixaEl.style.minHeight = alturaNo(n) + 'px';
      pintarSoSetas(); agendarSalvar();
    });
    document.getElementById('mapa-materia').addEventListener('change', function (ev) {
      n.materia = ev.target.value; n.assunto = ''; pintar(); agendarSalvar();
    });
    var selAssunto = document.getElementById('mapa-assunto');
    if (selAssunto) selAssunto.addEventListener('change', function (ev) {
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
    E.view.x = (palco.clientWidth - lim.w * E.view.k) / 2 - lim.x * E.view.k;
    E.view.y = (palco.clientHeight - lim.h * E.view.k) / 2 - lim.y * E.view.k;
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
      palco.setPointerCapture(ev.pointerId);
      ponteiros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (ponteiros.size === 2) {
        var p = [...ponteiros.values()];
        gesto = { tipo: 'pinca', d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y),
                  k: E.view.k };
        return;
      }
      var el = ev.target.closest('.mapa-no');
      if (el) {
        var n = E.dados.nos.find(function (x) { return x.id === el.dataset.no; });
        if (E.ligando && E.ligando !== n.id) {
          var jaTem = E.dados.setas.some(function (s) {
            return s.de === E.ligando && s.para === n.id;
          });
          if (!jaTem) E.dados.setas.push({ id: uid(), de: E.ligando, para: n.id });
          E.ligando = null; E.sel = n.id;
          pintar(); agendarSalvar();
          gesto = null; return;
        }
        E.sel = n.id;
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
        E.sel = null; E.ligando = null; pintar();
      }
      if (ponteiros.size < 2 && gesto.tipo === 'pinca') gesto = null;
      else if (!ponteiros.size) gesto = null;
    }
    palco.addEventListener('pointerup', soltar);
    palco.addEventListener('pointercancel', soltar);
    palco.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var r = palco.getBoundingClientRect();
      zoom(ev.deltaY < 0 ? 1.12 : 0.89, ev.clientX - r.left, ev.clientY - r.top);
    }, { passive: false });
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
    novaCaixa: function () {
      var palco = document.getElementById('mapa-palco');
      var cx = palco ? (palco.clientWidth / 2 - E.view.x) / E.view.k - LARG / 2 : 420;
      var cy = palco ? (palco.clientHeight / 2 - E.view.y) / E.view.k - 30 : 300;
      var n = caixa('Nova caixa', Math.round(cx), Math.round(cy), 'amarelo');
      E.dados.nos.push(n); E.sel = n.id;
      pintar(); agendarSalvar();
      var texto = document.getElementById('mapa-texto');
      if (texto) { texto.focus(); texto.select(); }
    },
    ligar: function () {
      if (E.ligando) { E.ligando = null; pintar(); return; }
      if (!E.sel) { avisar('Toque primeiro na caixa de onde a seta sai.'); return; }
      E.ligando = E.sel; pintar();
      avisar('Agora toque na caixa que recebe a seta.');
    },
    cor: function (b) {
      var n = noSel(); if (!n) return;
      n.cor = b.dataset.id; pintar(); agendarSalvar();
    },
    duplicar: function () {
      var n = noSel(); if (!n) return;
      var copia = caixa(n.texto, n.x + 36, n.y + 36, n.cor, n.materia, n.assunto);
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
          b.disabled = false; b.textContent = '⬇ Baixar PDF';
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
              dados: { nos: r.mapa.dados.nos || [],
                       setas: r.mapa.dados.setas || [] },
              resumo: r.resumo, sel: null, ligando: null,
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
              alturaNo: alturaNo, limites: limites, assuntosDe: assuntosDe } };
  if (typeof window !== 'undefined') window.BizuMapa = apiPublica;
  if (typeof module !== 'undefined' && module.exports) module.exports = apiPublica;
})();
