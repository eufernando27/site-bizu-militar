/* TRILHA BIZURADA (Pro) + FÓRUM (front).
   Trilha: estudo ordenado dia a dia do curso escolhido (Dia 1, Dia 2...),
   cada dia com blocos matéria+assunto que abrem as questões filtradas
   (ctx.estudar, voltando pra #trilha), marcar dia feito e o edital
   verticalizado ao lado com assunto feito riscado. Quem manda é o
   servidor (RPCs trilha_*): free/visitante nem chama a RPC de dados —
   vê só a vitrine com cadeado e CTA pro plano Pro.
   Fórum: categorias em chips, tópicos, respostas, melhor resposta,
   denúncia e remoção (autor/admin), denúncias pro admin. Busca ao vivo
   (busca-lista.js) nos tópicos carregados (título/autor/categoria) e,
   só quando há muitas categorias, nos chips. Visitante vê
   convite pra entrar/criar conta, sem chamar RPC. Todo texto de aluno
   passa por esc() — nada de HTML do usuário.
   Integração: app.js passa { S, api, esc, ic, n1, avisar, estudar, ir,
   temPro, reais, quando, avatar } e liga as rotas #trilha, #forum e
   #forum-<id>. Botões próprios usam data-tf="acao", formulários
   data-tf-form="nome" e o seletor de curso data-tf-change="curso"
   (data-c/data-f/data-m são do app.js). As telas devolvem o HTML na
   hora (com estado "carregando") e repintam só a própria raiz
   (#tf-raiz) quando a RPC responde ou depois de cada ação — sem
   depender de hashchange nem recarregar a página. */
(function () {
  'use strict';

  var escPadrao = function (v) {
    return String(v == null ? '' : v).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var ctx = null;
  var geracao = 0; // invalida resposta atrasada de uma tela que já saiu

  function esc(v) { return (ctx && ctx.esc || escPadrao)(v); }
  function textoAlunoHTML(t) {
    return window.BizuTexto ? BizuTexto.html(t, esc) : '<p>' + esc(t) + '</p>';
  }
  function editorTextoHTML(o) {
    o = o || {}; o.esc = esc;
    return window.BizuTexto ? BizuTexto.editor(o)
      : '<textarea name="' + esc(o.name || 'texto') + '" maxlength="' +
        (o.maxlength || 4000) + '" required placeholder="' +
        esc(o.placeholder || '') + '"></textarea>';
  }
  function avisar(m) { if (ctx && ctx.avisar) ctx.avisar(m); }
  function ic(nome, tam) {
    return ctx && ctx.ic ? ctx.ic(nome, tam || 20) : '';
  }
  function n1(n, s, p) {
    n = Number(n) || 0;
    return ctx && ctx.n1 ? ctx.n1(n, s, p) : n + ' ' + (n === 1 ? s : p);
  }
  function semAcentoTf(v) {
    return String(v == null ? '' : v).normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  function logado() { return !!(ctx && ctx.S && ctx.S.eu); }
  function admin() { return !!(logado() && ctx.S.eu.admin); }
  function temPro() {
    if (ctx && typeof ctx.temPro === 'function') return !!ctx.temPro();
    return !!(logado() && (ctx.S.eu.total || ctx.S.eu.admin));
  }
  function avatarHTML(nome, foto) {
    if (ctx && typeof ctx.avatar === 'function') {
      return ctx.avatar(nome, foto, 'pequena');
    }
    if (typeof window !== 'undefined' && window.BizuFoto && window.BizuFoto.avatar) {
      return window.BizuFoto.avatar(nome, foto, 'pequena');
    }
    var inicial = (String(nome || '?').trim() || '?')[0].toUpperCase();
    return '<span class="avatar pequena">' + esc(inicial) + '</span>';
  }
  function precoPro() {
    var precos = ctx && ctx.S && ctx.S.site && ctx.S.site.precos;
    if (!precos || !precos.mensal || !ctx.reais) return '';
    return ctx.reais(precos.mensal);
  }
  // "há 5 min" / "há 2 h" / "há 3 dias"; mais velho vira a data
  function tempo(v) {
    if (!v) return '';
    var t = Date.parse(v);
    if (isNaN(t)) return ctx && ctx.quando ? ctx.quando(v) : '';
    var seg = Math.floor((Date.now() - t) / 1000);
    if (seg < 60) return 'agora mesmo';
    if (seg < 3600) return 'há ' + Math.floor(seg / 60) + ' min';
    if (seg < 86400) return 'há ' + Math.floor(seg / 3600) + ' h';
    var dias = Math.floor(seg / 86400);
    if (dias < 30) return 'há ' + n1(dias, 'dia', 'dias');
    return ctx && ctx.quando ? ctx.quando(v)
      : new Date(t).toLocaleDateString('pt-BR');
  }
  function pintar(html) {
    if (typeof document === 'undefined') return false;
    var raiz = document.getElementById('tf-raiz');
    if (!raiz) return false;
    raiz.innerHTML = html;
    return true;
  }
  function naRota(esperada) {
    return typeof location === 'undefined' ||
      location.hash.slice(1) === esperada;
  }
  function erroMsg(e, padrao) {
    return (e && e.message) || padrao || 'Algo deu errado. Tente de novo.';
  }
  function cabeca(titulo, icone, sub, selo) {
    return '<section class="faixa amarela"><div class="pilha">' +
      '<h1 class="tf-titulo">' + ic(icone, 30) + esc(titulo) +
      (selo ? ' <span class="selo preto">' + esc(selo) + '</span>' : '') +
      '</h1><p>' + sub + '</p></div></section>';
  }
  function carregandoHTML(rotulo) {
    return '<section class="faixa"><div class="vazio" role="status">' +
      '<p class="tf-esperando"><i></i>' + esc(rotulo) + '</p></div></section>';
  }
  function erroHTML(mensagem, acaoRetry, voltaHref, voltaRotulo) {
    return '<section class="faixa"><div class="vazio">' +
      '<h3>Não deu pra carregar</h3><p class="cinza">' + esc(mensagem) + '</p>' +
      '<div class="linha">' +
      '<button class="sol" data-tf="' + acaoRetry + '">Tentar de novo</button>' +
      (voltaHref ? '<a class="bt" href="' + voltaHref + '">' +
        esc(voltaRotulo) + '</a>' : '') +
      '</div></div></section>';
  }

  /* ================= TRILHA BIZURADA ================= */

  var trilha = { dados: null, erro: '', carregando: false, aba: 'dias' };

  function vitrineTrilhaHTML() {
    var preco = precoPro();
    var exemplos = [
      ['Dia 1', 'Português + Raciocínio Lógico'],
      ['Dia 2', 'História + Geografia'],
      ['Dia 3', 'Direito Constitucional + Administrativo'],
    ];
    var cta = logado()
      ? '<a class="bt sol" href="#planos">' + ic('cadeado', 18) +
        'Assinar o Pro e abrir minha trilha</a>' +
        '<a class="bt" href="#questoes">Treinar questões grátis</a>'
      : '<a class="bt sol" href="#cadastro">Criar conta grátis</a>' +
        '<a class="bt" href="#planos">' + ic('cadeado', 18) +
        'Ver o plano Pro</a>';
    return cabeca('Trilha Bizurada', 'trilha',
      'Nada de ficar perdido no edital: a trilha monta <b>o que estudar ' +
      'em cada dia</b>, na ordem certa, em <b>90 dias</b> até fechar o ' +
      'edital do seu concurso. Cada dia traz a <b>apostila completa</b> ' +
      'do assunto, vídeos do banco e questões — terminou, o próximo ' +
      'dia desbloqueia.', 'Pro') +
      '<section class="faixa"><div class="pilha" style="gap:22px">' +
      '<div class="tf-exemplos">' + exemplos.map(function (e) {
        return '<article class="caixa tf-exemplo">' +
          '<span class="selo">' + ic('cadeado', 14) + 'Pro</span>' +
          '<h3>' + esc(e[0]) + '</h3><p class="cinza">' + esc(e[1]) + '</p>' +
          '</article>';
      }).join('') + '</div>' +
      '<div class="caixa"><h2>Como funciona</h2><ul class="tf-lista">' +
      '<li><b>Dia a dia ordenado:</b> cada dia junta as matérias e os ' +
      'assuntos certos, sem você precisar montar cronograma.</li>' +
      '<li><b>Apostila completa do dia:</b> teoria aprofundada em ' +
      'cards, exemplos, bizus, pegadinhas, mini-teste e vídeos do ' +
      'banco — depois, as questões daquele assunto.</li>' +
      '<li><b>90 dias, sem pular etapas:</b> o dia seguinte só ' +
      'desbloqueia quando você termina o atual, e o máximo são ' +
      '<b>2 dias da trilha por dia</b> — quem tem tempo adianta, ' +
      'sem atropelar.</li>' +
      '<li><b>Edital verticalizado:</b> o edital inteiro do curso ao ' +
      'lado, com o assunto feito riscado conforme você avança.</li>' +
      '<li><b>Progresso e sequência:</b> veja quantos dias já fechou e ' +
      'mantenha a sequência de estudos.</li></ul>' +
      '<p class="cinza">A Trilha Bizurada faz parte do <b>plano Pro</b>' +
      (preco ? ', por <b>' + esc(preco) + ' por mês</b>' : '') +
      ', junto com questões sem limite, ponto fraco, revisão completa ' +
      'e simulados.</p>' +
      '<div class="linha">' + cta + '</div></div>' +
      '</div></section>';
  }

  function seletorCursoHTML(dados) {
    var cursos = dados.cursos || [];
    var atual = dados.curso ? String(dados.curso.id) : '';
    var opcoes = '<option value=""' + (atual ? '' : ' selected') +
      '>Escolha seu concurso…</option>' + cursos.map(function (c) {
        var rotulo = [c.nome, c.cargo].filter(Boolean).join(' — ');
        return '<option value="' + esc(c.id) + '"' +
          (String(c.id) === atual ? ' selected' : '') + '>' +
          esc(rotulo) + '</option>';
      }).join('');
    return '<div class="caixa tf-curso"><label>Seu concurso' +
      '<select data-tf-change="curso" aria-label="Escolher o concurso da trilha">' +
      opcoes + '</select></label>' +
      '<p class="peq cinza">A trilha é montada a partir do edital deste ' +
      'curso. Troque quando quiser: os dias e o edital mudam junto.</p></div>';
  }

  var NIVEL = { 1: 'Teoria completa', 2: 'Aprofundamento', 3: 'Revisão' };
  // nome próprio: topicoLinhaHTML é do fórum (mesmo nome sobrescrevia esta)
  function assuntoLinhaHTML(materia, t) {
    var questoes = Number(t.questoes) || 0;
    return '<div class="tf-topico-linha"><span><b>' + esc(t.titulo) +
      '</b><small class="cinza">' +
      (questoes ? n1(questoes, 'questão', 'questões') + ' no banco'
                : 'apostila completa, questões em breve') +
      '</small></span>' +
      (questoes
        ? '<button class="sol mini" data-tf="resolver" data-materia="' +
          esc(materia) + '" data-assunto="' + esc(t.assunto || '') +
          '">Resolver questões</button>' : '') + '</div>';
  }
  function blocoHTML(b) {
    return '<div class="tf-bloco"><div class="tf-bloco-topo">' +
      '<div class="tf-bloco-texto"><b>' + esc(b.materia) + '</b>' +
      '<small class="cinza">' + esc(NIVEL[b.nivel] || NIVEL[1]) +
      ' · apostila + questões</small></div></div>' +
      '<div class="tf-topicos">' +
      (b.topicos || []).map(function (t) {
        return assuntoLinhaHTML(b.materia, t);
      }).join('') + '</div></div>';
  }

  /* Leitura da apostila (TDAH): texto corrido embolado trava a mente.
     Renderiza o MESMO conteúdo quebrado: parágrafos curtos, enumeração
     (a; b; c) virando lista, termo importante grifado e em negrito,
     exemplo destacado. Nada de conteúdo novo nem perdido. */
  var AP_PARA = { para:1, pelo:1, pela:1, como:1, mais:1, entre:1,
    sobre:1, quando:1, porque:1, tambem:1, 'também':1, ainda:1,
    outro:1, outra:1, outros:1, outras:1, cada:1, esse:1, essa:1,
    isso:1, este:1, esta:1, seu:1, sua:1, seus:1, suas:1, dos:1,
    das:1, uma:1, uns:1, que:1, com:1, sem:1, por:1, aos:1 };
  function apTermos(tituloSecao, tituloTopico) {
    var vistos = {}, termos = [];
    [tituloSecao, tituloTopico].forEach(function (t) {
      String(t || '').toLowerCase().split(/[^a-zà-ÿ0-9]+/).forEach(function (w) {
        if (w.length >= 5 && !AP_PARA[w] && !vistos[w]) {
          vistos[w] = 1; termos.push(w);
        }
      });
    });
    return termos.slice(0, 6);
  }
  function apGrifo(texto, termos) {
    var guardados = [];
    function guarda(html) {
      guardados.push(html);
      return '\u0001' + (guardados.length - 1) + '\u0002';
    }
    var t = esc(texto);
    // «exemplo citado» e "termo" viram grifo
    t = t.replace(/«([^»]{1,60})»/g, function (m, g) {
      return guarda('<mark class="tf-grifo">' + g + '</mark>');
    });
    // referência legal: art. 37, § 1º, Lei 13.869/2019, CF/88, Súmula 611
    t = t.replace(/\b(art\.\s*\d+[ºo]?(?:\s*,\s*§\s*\d+[ºo]?)?|§\s*\d+[ºo]?|Lei(?:\s+Complementar)?\s+(?:n[ºo]\s*)?[\d.]+\/\d{2,4}|Decreto-Lei\s+(?:n[ºo]\s*)?[\d.]+\/\d{2,4}|Súmula\s+\d+|CF\/88|CRFB\/88)/g,
      function (m) { return guarda('<b class="tf-ref">' + m + '</b>'); });
    // siglas (LIMPE, ECA, CPM...) em negrito
    t = t.replace(/\b([A-ZÀ-Ú]{2,}(?:\/[A-ZÀ-Ú0-9]{1,})+|[A-ZÀ-Ú]{3,})\b/g, function (m) {
      return guarda('<b>' + m + '</b>');
    });
    // número que decide questão: prazo, percentual, idade, pena
    t = t.replace(/\b(\d+(?:[.,]\d+)?\s*(?:%|anos?|meses|dias?|horas?|questões|alternativas?))\b/g,
      function (m) { return guarda('<b>' + m + '</b>'); });
    // termos do título da seção/assunto: grifa a 1ª vez que aparecem
    (termos || []).forEach(function (termo) {
      var re = new RegExp('\\b(' + termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
        '[a-zà-ÿ]*)\\b', 'i');
      t = t.replace(re, function (m) {
        return guarda('<mark class="tf-grifo">' + m + '</mark>');
      });
    });
    // definição no começo da frase: "Morfologia é..." / "Hardware é..."
    t = t.replace(/^([A-ZÀ-Ú][^,.:;\u0001\u0002]{2,42}?)(\s+(?:é|são|significa|consiste em)\s)/,
      function (m, lead, resto) {
        if (lead.split(/\s+/).length > 5) return m;
        return guarda('<b>' + lead + '</b>') + resto;
      });
    return t.replace(/\u0001(\d+)\u0002/g, function (m, i) {
      return guardados[Number(i)];
    });
  }
  function apFrases(texto) {
    var t = String(texto || '').replace(/\s+/g, ' ').trim()
      .replace(/\b(art|nº|dr|dra|sr|sra|etc|ex|pág|fls)\./gi, '$1\u0003');
    var partes = t.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú0-9«])/);
    return partes.map(function (f) {
      return f.replace(/\u0003/g, '.').trim();
    }).filter(Boolean);
  }
  function apItemLista(item, termos) {
    var limpo = item.trim().replace(/[.;]+$/, '');
    var virgula = limpo.indexOf(',');
    if (virgula > 2 && limpo.slice(0, virgula).split(/\s+/).length <= 6) {
      var lead = limpo.slice(0, virgula);
      var resto = limpo.slice(virgula + 1).trim();
      resto = resto.replace(/\bcomo\s+([^,.;]{1,40})$/i, function (m, ex) {
        return 'como <span class="tf-exemplo-inline">' + esc(ex) + '</span>';
      });
      var restoHTML = resto.indexOf('tf-exemplo-inline') >= 0
        ? resto.split(/(<span class="tf-exemplo-inline">[^<]*<\/span>)/)
            .map(function (parte) {
              return parte.indexOf('<span') === 0 ? parte
                : apGrifo(parte, termos);
            }).join('')
        : apGrifo(resto, termos);
      return '<li><mark class="tf-grifo"><b>' + esc(lead) + '</b></mark>' +
        (restoHTML ? ' — ' + restoHTML : '') + '</li>';
    }
    return '<li>' + apGrifo(limpo, termos) + '</li>';
  }
  // texto corrido -> parágrafos curtos + listas de enumeração
  function textoRicoHTML(texto, termos) {
    var frases = apFrases(texto);
    var blocos = [], pendente = [];
    function fechaPendente() {
      if (pendente.length) {
        blocos.push('<p>' + pendente.map(function (f) {
          return apGrifo(f, termos);
        }).join(' ') + '</p>');
        pendente = [];
      }
    }
    frases.forEach(function (frase) {
      var semis = frase.split(';');
      if (semis.length >= 3) {
        fechaPendente();
        var primeiro = semis[0];
        var doisPontos = primeiro.indexOf(': ');
        var itens = semis.slice();
        if (doisPontos > 0) {
          blocos.push('<p>' + apGrifo(primeiro.slice(0, doisPontos + 1),
            termos) + '</p>');
          itens[0] = primeiro.slice(doisPontos + 2);
        }
        blocos.push('<ul class="tf-ap-enum">' + itens.map(function (i) {
          return apItemLista(i, termos);
        }).join('') + '</ul>');
        return;
      }
      var dp = frase.indexOf(': ');
      if (dp > 10) {
        var resto = frase.slice(dp + 2).replace(/\.$/, '');
        var itens2 = resto.split(/,\s+/);
        if (itens2.length >= 3 &&
            itens2.every(function (i) { return i.length <= 70; }) &&
            resto.length <= 220) {
          fechaPendente();
          blocos.push('<p>' + apGrifo(frase.slice(0, dp + 1), termos) +
            '</p><ul class="tf-ap-enum">' + itens2.map(function (i) {
              return apItemLista(i.replace(/^e\s+/, ''), termos);
            }).join('') + '</ul>');
          return;
        }
      }
      if (pendente.length &&
          pendente.join(' ').length + frase.length > 260) fechaPendente();
      pendente.push(frase);
      if (frase.length > 170) fechaPendente();
    });
    fechaPendente();
    return '<div class="tf-ap-texto">' + blocos.join('') + '</div>';
  }
  function itemRicoHTML(item, termos) {
    var t = String(item || '');
    var dp = t.indexOf(': ');
    if (dp > 2 && dp < 60) {
      return '<b>' + esc(t.slice(0, dp)) + ':</b> ' +
        apGrifo(t.slice(dp + 2), termos);
    }
    return apGrifo(t, termos);
  }
  function listaHTML(itens, classe, termos) {
    if (!itens || !itens.length) return '';
    return '<ul class="' + classe + '">' + itens.map(function (i) {
      return '<li>' + itemRicoHTML(i, termos) + '</li>';
    }).join('') + '</ul>';
  }

  /* Ilustração real do tópico (trilha-imagens.js, licença aberta).
     Carrega sob demanda ao abrir a apostila; sem o arquivo, a
     apostila abre igual, só sem figura. */
  var imagensPromise = null;
  function carregarImagens() {
    if (typeof window === 'undefined') return Promise.resolve();
    if (window.BizuTrilhaImagens) return Promise.resolve();
    if (!imagensPromise) {
      imagensPromise = new Promise(function (resolve) {
        var sc = document.createElement('script');
        sc.src = 'trilha-imagens.js';
        sc.onload = resolve;
        sc.onerror = resolve;
        document.head.appendChild(sc);
      });
    }
    return imagensPromise;
  }
  function figuraHTML(materia, t) {
    var dados = typeof window !== 'undefined' && window.BizuTrilhaImagens;
    if (!dados || !dados.topicos || !dados.imgs) return '';
    var entrada = dados.topicos[materia + '|' + t.titulo];
    if (!entrada) return '';
    var img = dados.imgs[entrada[0]];
    if (!img) return '';
    return '<figure class="tf-ap-figura">' +
      '<img src="' + esc(img[0]) + '" alt="' + esc(entrada[1]) +
      '" loading="lazy" decoding="async">' +
      '<figcaption>' + esc(entrada[1]) +
      ' <span class="tf-ap-credito">Foto: ' + esc(img[1]) +
      (img[2] ? ' · <a href="' + esc(img[2]) +
        '" target="_blank" rel="noopener">fonte</a>' : '') +
      '</span></figcaption></figure>';
  }
  function apostilaTopicoHTML(materia, t) {
    var a = t.apostila;
    var cabecaTopico = '<div class="tf-ap-cabeca"><h4>' + esc(t.titulo) +
      '</h4>' + (Number(t.questoes)
        ? '<button class="sol mini" data-tf="resolver" data-materia="' +
          esc(materia) + '" data-assunto="' + esc(t.assunto || '') +
          '">Resolver questões deste assunto</button>' : '') + '</div>';
    if (!a) {
      return '<article class="tf-apostila">' + cabecaTopico + figuraHTML(materia, t) +
        '<p class="cinza">A apostila deste assunto está sendo preparada. ' +
        'Enquanto isso, resolva as questões e veja as aulas da matéria.</p>' +
        aulasHTML(t) + '</article>';
    }
    var termosTopico = apTermos(t.titulo, '');
    return '<article class="tf-apostila">' + cabecaTopico + figuraHTML(materia, t) +
      '<div class="tf-cards">' +
      '<section class="tf-card tf-card-obj"><h5>🎯 Você vai dominar</h5>' +
      listaHTML(a.objetivos, 'tf-ap-lista tf-ap-check', termosTopico) +
      '</section>' +
      (a.teoria || []).map(function (sec) {
        return '<section class="tf-card tf-card-teoria"><h5>' +
          esc(sec.titulo) + '</h5>' +
          textoRicoHTML(sec.texto, apTermos(sec.titulo, t.titulo)) +
          '</section>';
      }).join('') +
      (a.exemplos && a.exemplos.length
        ? '<section class="tf-card tf-card-ex"><h5>✏️ Exemplos resolvidos</h5>' +
          a.exemplos.map(function (e) {
            return '<div class="tf-exemplo-item">' +
              '<p class="tf-exemplo-frase">' + esc(e.exemplo) + '</p>' +
              textoRicoHTML(e.explicacao, termosTopico) + '</div>';
          }).join('') + '</section>' : '') +
      '<section class="tf-card tf-card-bizu"><h5>💡 Bizus da banca</h5>' +
      listaHTML(a.bizus, 'tf-ap-lista', termosTopico) + '</section>' +
      '<section class="tf-card tf-card-peg"><h5>⚠️ Pegadinhas</h5>' +
      listaHTML(a.pegadinhas, 'tf-ap-lista', termosTopico) + '</section>' +
      (a.aprofundamento
        ? '<section class="tf-card tf-card-teoria"><h5>Aprofundamento</h5>' +
          textoRicoHTML(a.aprofundamento, termosTopico) + '</section>' : '') +
      (a.miniTeste && a.miniTeste.length
        ? '<section class="tf-card tf-card-teste"><h5>🧠 Mini-teste</h5>' +
          a.miniTeste.map(function (q, i) {
            return '<details class="tf-mini"><summary>' + (i + 1) + '. ' +
              esc(q.pergunta) + '</summary>' +
              '<p class="tf-mini-resposta"><b>Resposta:</b> ' +
              apGrifo(q.resposta, termosTopico) + '</p>' +
              textoRicoHTML(q.explicacao, termosTopico) + '</details>';
          }).join('') + '</section>' : '') +
      '</div>' + aulasHTML(t) + '</article>';
  }
  function aulasHTML(t) {
    if (!t.aulas || !t.aulas.length) return '';
    var rotulo = { video: 'Vídeo', pdf: 'PDF', lei: 'Texto da lei' };
    return '<div class="tf-aulas"><h5>Do banco do site</h5>' +
      t.aulas.map(function (au) {
        return '<a class="tf-aula" href="#aula-' + esc(au.id) + '">' +
          ic(au.tipo === 'video' ? 'toca' : 'edital', 18) +
          '<span><b>' + esc(au.titulo) + '</b><small class="cinza">' +
          esc(rotulo[au.tipo] || au.tipo || 'Aula') +
          (au.autor ? ' · ' + esc(au.autor) : '') + '</small></span></a>';
      }).join('') + '</div>';
  }
  function apostilaDiaHTML(dados) {
    return (dados.blocos || []).map(function (b) {
      return '<div class="tf-ap-bloco"><h4 class="tf-ap-materia">' +
        esc(b.materia) + ' <span class="selo">' +
        esc(NIVEL[b.nivel] || NIVEL[1]) + '</span></h4>' +
        (b.topicos || []).map(function (t) {
          return apostilaTopicoHTML(b.materia, t);
        }).join('') + '</div>';
    }).join('');
  }

  function diaHTML(d, proximoDia) {
    var proximo = proximoDia != null && Number(d.dia) === Number(proximoDia);
    var bloqueado = !!d.bloqueado && !d.feito;
    var cabecaDia = '<div class="tf-dia-cabeca"><h3>Dia ' + esc(d.dia) +
      '</h3>' +
      (d.fase ? '<span class="selo">' + esc(d.fase) + '</span>' : '') +
      (proximo ? '<span class="selo preto">Seu dia de hoje</span>' : '') +
      (d.feito ? '<span class="selo tf-selo-feito">' + ic('certo', 14) +
        'Feito</span>' : '') +
      (bloqueado ? '<span class="selo">' + ic('cadeado', 14) +
        'Bloqueado</span>' : '') +
      '</div>';
    if (bloqueado) {
      // servidor nem manda os blocos do dia futuro: só o cadeado
      return '<article class="caixa tf-dia tf-dia-bloqueado" id="tf-dia-' +
        esc(d.dia) + '">' + cabecaDia +
        '<p class="tf-bloqueio">' + ic('cadeado', 18) +
        (d.motivoBloqueio === 'limite-dia'
          ? '<span>Você já fechou <b>2 dias da trilha hoje</b> — o ' +
            'máximo por dia, pra fixar de verdade. Amanhã este dia ' +
            'abre.</span>'
          : '<span>Termine o <b>Dia ' + esc(proximoDia) + '</b> pra ' +
            'desbloquear este dia. Sem pular etapas: apostila e ' +
            'questões abrem na ordem.</span>') +
        '</p></article>';
    }
    return '<article class="caixa tf-dia' + (d.feito ? ' tf-dia-feito' : '') +
      (proximo ? ' tf-dia-proximo' : '') + '" id="tf-dia-' + esc(d.dia) + '">' +
      cabecaDia +
      '<p class="peq cinza tf-dia-dica">Estude a apostila completa ' +
      'do dia, veja os vídeos do banco e resolva as questões de cada ' +
      'assunto. Terminou? Marque o dia como feito pra desbloquear o ' +
      'próximo (máximo de 2 dias da trilha por dia).</p>' +
      '<div class="tf-blocos">' +
      (d.blocos || []).map(blocoHTML).join('') + '</div>' +
      '<div class="tf-apostila-dia" id="tf-apostila-' + esc(d.dia) + '">' +
      '<button class="forte mini" data-tf="apostila" data-dia="' +
      esc(d.dia) + '" aria-expanded="false">' + ic('edital', 16) +
      'Abrir apostila completa do Dia ' + esc(d.dia) + '</button></div>' +
      '<button class="' + (d.feito ? 'mini' : 'forte mini') +
      '" data-tf="marcar-dia" data-dia="' + esc(d.dia) +
      '" aria-pressed="' + !!d.feito + '">' +
      (d.feito ? 'Feito — toque pra desmarcar'
               : 'Terminei — marcar dia como feito') +
      '</button></article>';
  }

  function editalHTML(edital) {
    if (!edital || !edital.length) {
      return '<div class="caixa"><h2>Edital verticalizado</h2>' +
        '<p class="cinza">O edital deste curso ainda está sendo montado.</p></div>';
    }
    return '<div class="caixa tf-edital"><h2>Edital verticalizado</h2>' +
      '<p class="peq cinza">Assunto feito aparece riscado, conforme você ' +
      'fecha os dias da trilha. Toque num assunto pra resolver as ' +
      'questões dele.</p>' +
      '<label class="tf-busca-edital">Pesquisar assunto' +
      '<input type="search" data-tf-busca-edital ' +
      'placeholder="Ex.: crase, licitação" autocomplete="off" ' +
      'aria-label="Pesquisar assunto no edital"></label>' +
      '<p class="peq cinza tf-edital-status" role="status" hidden></p>' +
      edital.map(function (m) {
        var assuntos = m.assuntos || [];
        var feitos = assuntos.filter(function (a) { return a.feito; }).length;
        return '<div class="tf-edital-materia"><h3>' + esc(m.materia) +
          ' <small class="cinza">' + feitos + '/' + assuntos.length +
          '</small></h3><ul class="tf-edital-assuntos">' +
          assuntos.map(function (a) {
            var nome = a.questoes
              ? '<button type="button" class="tf-assunto-nome tf-assunto-bt" ' +
                'data-tf="resolver" data-materia="' + esc(m.materia) +
                '" data-assunto="' + esc(a.assuntoQuestoes || a.assunto) +
                '">' + esc(a.assunto) + '</button>'
              : '<span class="tf-assunto-nome">' + esc(a.assunto) + '</span>';
            return '<li class="' + (a.feito ? 'tf-feito' : '') +
              '" data-busca="' +
              esc(semAcentoTf(m.materia + ' ' + a.assunto)) + '">' +
              '<span class="tf-check">' +
              (a.feito ? ic('certo', 15) : '') + '</span>' + nome +
              (a.questoes ? '<small class="cinza">' +
                n1(a.questoes, 'questão', 'questões') + '</small>' : '') +
              '</li>';
          }).join('') + '</ul></div>';
      }).join('') +
      '<p class="cinza tf-edital-nenhum" hidden>Nenhum assunto com esse ' +
      'nome neste edital. Tente outra palavra.</p></div>';
  }

  function trilhaHTML(dados) {
    dados = dados || {};
    var curso = dados.curso || null;
    var sub = curso
      ? 'Sua trilha de <b>' + esc([curso.nome, curso.cargo].filter(Boolean)
          .join(' — ')) + '</b>: abra o dia, resolva os blocos e marque ' +
        'como feito pra desbloquear o próximo — até 2 dias da trilha por ' +
        'dia. Bizu de quem estuda todo dia. 💀'
      : 'Escolha seu concurso e a trilha monta <b>o que estudar em cada ' +
        'dia</b>, na ordem do edital.';
    var html = cabeca('Trilha Bizurada', 'trilha', sub, 'Pro') +
      '<section class="faixa"><div class="pilha" style="gap:20px">' +
      seletorCursoHTML(dados);

    if (!(dados.cursos || []).length) {
      return html + '<div class="vazio"><h3>Nenhum curso com trilha ainda</h3>' +
        '<p class="cinza">Assim que um curso ganhar trilha, ele aparece ' +
        'aqui pra você escolher.</p>' +
        '<a class="bt sol" href="#questoes">Treinar questões</a></div>' +
        '</div></section>';
    }
    if (!curso) {
      return html + '<div class="vazio">' + ic('trilha', 34) +
        '<h3>Escolha seu concurso pra começar</h3>' +
        '<p class="cinza">Selecione o curso no campo acima e sua trilha ' +
        'dia a dia aparece aqui, com o edital verticalizado ao lado.</p>' +
        '</div></div></section>';
    }

    var dias = dados.dias || [];
    var prog = dados.progresso || {};
    var feitos = Number(prog.feitos) || 0;
    var total = Number(prog.total) || dias.length;
    var percentual = prog.percentual != null
      ? Math.max(0, Math.min(100, Math.round(Number(prog.percentual) || 0)))
      : (total ? Math.round(feitos / total * 100) : 0);
    var sequencia = Number(prog.sequencia) || 0;
    var proximoDia = prog.proximoDia;

    html += '<div class="caixa tf-progresso"><div class="numeros tf-numeros">' +
      '<div><b>' + feitos + '/' + total + '</b>dias feitos</div>' +
      '<div><b>' + percentual + '%</b>da trilha</div>' +
      '<div><b>' + sequencia + '</b>' +
      (sequencia === 1 ? 'dia de sequência' : 'dias de sequência') +
      '</div><div><b>' + (Number(prog.feitosHoje) || 0) + '/2</b>' +
      'dias da trilha hoje</div></div>' +
      '<div class="tf-pista" role="progressbar" aria-valuenow="' + percentual +
      '" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso da trilha">' +
      '<i style="width:' + percentual + '%"></i></div>' +
      (proximoDia != null
        ? '<div class="linha"><span>Seu próximo dia é o <b>Dia ' +
          esc(proximoDia) + '</b>.</span>' +
          '<button class="sol mini" data-tf="ir-proximo" data-dia="' +
          esc(proximoDia) + '">Ir pro Dia ' + esc(proximoDia) +
          '</button></div>'
        : total && feitos >= total
          ? '<p><b>Trilha completa! 💀</b> Você fechou todos os dias ' +
            'deste curso. Agora é revisão e simulado.</p>' +
            '<div class="linha"><a class="bt sol" href="#simulado">' +
            'Fazer um simulado</a><a class="bt" href="#revisao">' +
            'Revisar as erradas</a></div>'
          : '') +
      '</div>';

    if (!dias.length) {
      return html + '<div class="vazio"><h3>A trilha deste curso ainda ' +
        'está sendo montada</h3><p class="cinza">Volte em breve — ou ' +
        'treine questões enquanto isso.</p>' +
        '<a class="bt sol" href="#questoes">Treinar questões</a></div>' +
        '</div></section>';
    }

    html += '<div class="tf-abas" role="tablist" aria-label="Trilha ou edital">' +
      '<button role="tab" data-tf="aba" data-aba="dias" aria-selected="' +
      (trilha.aba !== 'edital') + '">Dias da trilha</button>' +
      '<button role="tab" data-tf="aba" data-aba="edital" aria-selected="' +
      (trilha.aba === 'edital') + '">Edital verticalizado</button></div>' +
      '<div class="tf-grade" data-aba="' + esc(trilha.aba) + '">' +
      '<div class="tf-dias">' +
      dias.map(function (d) { return diaHTML(d, proximoDia); }).join('') +
      '</div><aside class="tf-lado">' + editalHTML(dados.edital) +
      '</aside></div></div></section>';
    return html;
  }

  function pintarTrilha() {
    if (trilha.carregando && !trilha.dados) {
      return pintar(cabeca('Trilha Bizurada', 'trilha',
        'Montando seu dia a dia de estudos…', 'Pro') +
        carregandoHTML('Carregando sua trilha…'));
    }
    if (trilha.erro && !trilha.dados) {
      return pintar(cabeca('Trilha Bizurada', 'trilha',
        'Seu dia a dia de estudos, na ordem do edital.', 'Pro') +
        erroHTML(trilha.erro, 'trilha-retry'));
    }
    if (trilha.dados && trilha.dados.bloqueado) {
      return pintar(vitrineTrilhaHTML());
    }
    return pintar(trilhaHTML(trilha.dados || {}));
  }

  function aplicarTrilha(r) {
    if (r && (r.cursos || r.dias || r.curso !== undefined || r.bloqueado)) {
      trilha.dados = r;
      return true;
    }
    return false;
  }

  async function carregarTrilha(g) {
    trilha.carregando = true;
    trilha.erro = '';
    pintarTrilha();
    try {
      var atual = trilha.dados && trilha.dados.curso
        ? trilha.dados.curso.id : null;
      var r = await ctx.api('trilhaObter', { concurso: atual });
      if (g !== geracao || !naRota('trilha')) return;
      aplicarTrilha(r);
    } catch (e) {
      if (g !== geracao || !naRota('trilha')) return;
      trilha.erro = erroMsg(e, 'Não deu pra carregar sua trilha agora.');
      if (trilha.dados) avisar(trilha.erro);
    } finally {
      if (g === geracao) {
        trilha.carregando = false;
        if (naRota('trilha')) pintarTrilha();
      }
    }
  }

  function telaTrilha(c) {
    ctx = c;
    var g = ++geracao;
    if (!temPro()) {
      // vitrine: free/visitante não chama RPC de dados da trilha
      trilha.dados = null;
      trilha.erro = '';
      trilha.carregando = false;
      return '<div id="tf-raiz" class="tf-trilha">' + vitrineTrilhaHTML() + '</div>';
    }
    trilha.carregando = true;
    trilha.erro = '';
    var html = '<div id="tf-raiz" class="tf-trilha">' +
      cabeca('Trilha Bizurada', 'trilha',
        'Montando seu dia a dia de estudos…', 'Pro') +
      carregandoHTML('Carregando sua trilha…') + '</div>';
    setTimeout(function () { carregarTrilha(g); }, 0);
    return html;
  }

  /* ================= FÓRUM ================= */

  var forum = {
    categoria: '', categorias: [], topicos: [],
    carregando: false, erro: '', novoAberto: false,
    denunciasAberto: false, denuncias: null,
    denunciasCarregando: false, denunciasErro: '',
  };
  var topicoAtual = { id: null, dados: null, carregando: false, erro: '' };

  function vitrineForumHTML() {
    return cabeca('Fórum', 'forum',
      'Dúvida numa questão, bizu de prova, papo com quem estuda pro ' +
      'mesmo concurso: o fórum é a sala de estudos da comunidade.') +
      '<section class="faixa"><div class="vazio">' + ic('pessoa', 34) +
      '<h3>Entre pra participar do fórum</h3>' +
      '<p class="cinza">Com a conta grátis você abre tópicos, responde ' +
      'os colegas e marca a melhor resposta das suas dúvidas.</p>' +
      '<div class="linha"><a class="bt sol" href="#cadastro">' +
      'Criar conta grátis</a><a class="bt" href="#entrar">' +
      'Já tenho conta</a></div></div></section>';
  }

  // Busca ao vivo (busca-lista.js, carregado antes no index). Sem o
  // helper, a lista continua igual, só sem o campo — nada quebra.
  function buscaListaHTML(opcoes) {
    if (typeof window === 'undefined' || !window.BizuBusca ||
        !window.BizuBusca.campo) return '';
    return window.BizuBusca.campo(opcoes);
  }

  function chipsHTML() {
    var total = forum.categorias.reduce(function (s, c) {
      return s + (Number(c.topicos) || 0);
    }, 0);
    var chip = function (id, nome, qtd) {
      // só categoria de verdade entra na busca dos chips: o "Todas"
      // fica sempre visível, como saída pra limpar o filtro
      var buscavel = id !== '' && id != null;
      return '<button class="chip' + (buscavel ? ' tf-chip-categoria' : '') +
        '" data-tf="categoria" data-id="' + esc(id) + '"' +
        (buscavel ? ' data-busca-texto="' + esc(nome) + '"' : '') +
        ' aria-pressed="' + (String(forum.categoria) === String(id)) + '">' +
        esc(nome) + ' <small>' + (Number(qtd) || 0) + '</small></button>';
    };
    return '<div class="tf-chips" id="tf-forum-categorias" role="group" ' +
      'aria-label="Categorias do fórum">' +
      chip('', 'Todas', total) +
      forum.categorias.map(function (c) {
        return chip(c.id, c.nome, c.topicos);
      }).join('') + '</div>';
  }

  // Pesquisar categoria só quando os chips viram uma lista longa
  // (mais de 8 categorias quebram em várias linhas no celular);
  // com poucas, o campo só inchava o fórum compacto.
  function buscaCategoriasHTML() {
    if (forum.categorias.length <= 8) return '';
    return buscaListaHTML({
      alvo: '#tf-forum-categorias',
      rotulo: 'Pesquisar categoria',
      placeholder: 'Ex.: Português, CFO',
      singular: 'categoria', plural: 'categorias',
      item: '.tf-chip-categoria',
    });
  }

  function novoTopicoHTML() {
    if (!forum.novoAberto) return '';
    var opcoes = forum.categorias.map(function (c) {
      return '<option value="' + esc(c.id) + '"' +
        (String(forum.categoria) === String(c.id) ? ' selected' : '') +
        '>' + esc(c.nome) + '</option>';
    }).join('');
    return '<form class="caixa tf-form" data-tf-form="novo-topico">' +
      '<h2>Novo tópico</h2>' +
      '<label>Categoria<select name="categoria" required>' +
      (opcoes || '<option value="">Nenhuma categoria disponível</option>') +
      '</select></label>' +
      '<label>Título<input name="titulo" maxlength="120" required ' +
      'placeholder="Ex.: Como vocês estudam crase?"></label>' +
      '<label>Texto' + editorTextoHTML({ maxlength: 4000, required: true,
        placeholder: 'Explique sua dúvida ou compartilhe o bizu. ' +
          'Sem link de venda, sem ofensa — a comunidade agradece.' }) + '</label>' +
      '<p class="tf-erro" role="alert"></p>' +
      '<div class="linha"><button class="sol" type="submit">' +
      'Publicar tópico</button>' +
      '<button type="button" data-tf="novo-topico">Cancelar</button></div>' +
      '</form>';
  }

  function denunciasHTML() {
    if (!admin() || !forum.denunciasAberto) return '';
    var corpo;
    if (forum.denunciasCarregando) {
      corpo = '<p class="cinza" role="status">Carregando denúncias…</p>';
    } else if (forum.denunciasErro) {
      corpo = '<p class="tf-erro" role="alert">' + esc(forum.denunciasErro) +
        '</p><button class="mini" data-tf="denuncias">Tentar de novo</button>';
    } else {
      var lista = forum.denuncias;
      var itens = Array.isArray(lista) ? lista
        : (lista && (lista.denuncias || lista.itens)) || [];
      corpo = itens.length ? itens.map(function (d) {
        d = d || {};
        var topicoId = d.topicoId != null ? d.topicoId
          : (typeof d.topico === 'string' || typeof d.topico === 'number'
            ? d.topico : null);
        var titulo = d.topicoTitulo || d.titulo ||
          (topicoId != null ? 'Tópico ' + topicoId : 'Denúncia');
        var quem = d.denunciante || d.autor || d.nome || '';
        var texto = d.texto || d.respostaTexto || '';
        return '<div class="tf-denuncia"><b>' + esc(titulo) + '</b>' +
          '<span class="peq cinza">' +
          [quem ? 'denunciado por ' + quem : '', tempo(d.criadoEm)]
            .filter(Boolean).map(esc).join(' · ') + '</span>' +
          (d.motivo ? '<p><b>Motivo:</b> ' + esc(d.motivo) + '</p>' : '') +
          (texto ? '<p class="cinza tf-texto">' + esc(texto) + '</p>' : '') +
          (topicoId != null
            ? '<a class="bt mini" href="#forum-' + esc(topicoId) +
              '">Abrir o tópico</a>' : '') +
          '</div>';
      }).join('')
        : '<p class="cinza">Nenhuma denúncia pendente. 💀</p>';
    }
    return '<div class="caixa tf-denuncias"><h2>Denúncias do fórum</h2>' +
      corpo + '</div>';
  }

  function topicoLinhaHTML(t) {
    // busca do fórum acha por título, autor e categoria — sem o
    // tempo/contagem de respostas/selos que o textContent traria junto
    var categoria = t.categoriaNome || (forum.categorias.filter(function (c) {
      return String(c.id) === String(forum.categoria);
    })[0] || {}).nome;
    var buscavel = [t.titulo, t.autor, categoria].filter(Boolean).join(' ');
    return '<a class="tf-topico" href="#forum-' + esc(t.id) +
      '" data-busca-texto="' + esc(buscavel) + '">' +
      avatarHTML(t.autor, t.autorFoto) +
      '<span class="tf-topico-miolo"><b>' + esc(t.titulo) + '</b>' +
      '<small class="cinza">' +
      [t.autor, tempo(t.atualizadoEm || t.criadoEm)]
        .filter(Boolean).map(esc).join(' · ') + '</small>' +
      '<span class="tf-topico-selos">' +
      (t.categoriaNome ? '<span class="selo">' + esc(t.categoriaNome) +
        '</span>' : '') +
      (t.temMelhor ? '<span class="selo tf-selo-feito">' + ic('certo', 14) +
        'Melhor resposta</span>' : '') +
      (t.meu ? '<span class="selo preto">seu tópico</span>' : '') +
      '</span></span>' +
      '<span class="tf-topico-respostas"><b>' +
      (Number(t.respostas) || 0) + '</b><small>' +
      ((Number(t.respostas) || 0) === 1 ? 'resposta' : 'respostas') +
      '</small></span></a>';
  }

  function forumListaHTML() {
    var html = cabeca('Fórum', 'forum',
      'Dúvida numa questão, bizu de prova, papo com quem estuda pro ' +
      'mesmo concurso. Respeito sempre — quem ajuda, sobe junto.') +
      '<section class="faixa"><div class="pilha" style="gap:18px">' +
      // campo de categoria colado nos chips que ele filtra (wrapper
      // evita somar o gap da pilha com a margem do próprio campo)
      '<div>' + buscaCategoriasHTML() +
      '<div class="linha entre">' + chipsHTML() +
      '<div class="linha">' +
      (admin() ? '<button class="mini" data-tf="denuncias" aria-pressed="' +
        forum.denunciasAberto + '">' +
        (forum.denunciasAberto ? 'Fechar denúncias' : 'Ver denúncias') +
        '</button>' : '') +
      '<button class="sol" data-tf="novo-topico" aria-expanded="' +
      forum.novoAberto + '">+ Novo tópico</button></div></div></div>' +
      novoTopicoHTML() + denunciasHTML();
    if (forum.carregando) {
      html += '<div class="vazio" role="status">' +
        '<p class="tf-esperando"><i></i>Carregando tópicos…</p></div>';
    } else if (forum.erro) {
      html += '<div class="vazio"><h3>Não deu pra carregar o fórum</h3>' +
        '<p class="cinza">' + esc(forum.erro) + '</p>' +
        '<button class="sol" data-tf="forum-retry">Tentar de novo</button></div>';
    } else if (!forum.topicos.length) {
      html += '<div class="vazio"><h3>Nenhum tópico por aqui ainda</h3>' +
        '<p class="cinza">Abra o primeiro: uma dúvida, um bizu de estudo ' +
        'ou como você está se preparando.</p>' +
        '<button class="sol" data-tf="novo-topico">Abrir o primeiro tópico</button></div>';
    } else {
      // busca só com lista na tela (carregando/erro/vazio não têm o
      // que filtrar), colada na lista que ela filtra
      html += '<div>' + buscaListaHTML({
        alvo: '#tf-forum-topicos',
        rotulo: 'Pesquisar tópico',
        placeholder: 'Título, autor ou categoria',
        singular: 'tópico', plural: 'tópicos',
        item: '.tf-topico',
      }) + '<div class="tf-topicos" id="tf-forum-topicos">' +
        forum.topicos.map(topicoLinhaHTML).join('') + '</div></div>';
    }
    return html + '</div></section>';
  }

  function pintarForumLista() { return pintar(forumListaHTML()); }

  async function carregarForum(g) {
    forum.carregando = true;
    forum.erro = '';
    pintarForumLista();
    try {
      var r = await ctx.api('forumListar',
        { categoria: forum.categoria || null });
      if (g !== geracao || !naRota('forum')) return;
      forum.categorias = (r && r.categorias) || [];
      forum.topicos = (r && r.topicos) || [];
    } catch (e) {
      if (g !== geracao || !naRota('forum')) return;
      forum.erro = erroMsg(e, 'Não deu pra carregar o fórum agora.');
      forum.topicos = [];
    } finally {
      if (g === geracao) {
        forum.carregando = false;
        if (naRota('forum')) pintarForumLista();
      }
    }
  }

  function acoesPostHTML(tipo, id, meu, autor) {
    // tipo: 'topico' | 'resposta'
    var botoes = '<button class="liso mini" data-tf="responder" ' +
      'data-autor="' + esc(autor || '') + '">Responder</button>';
    if (!meu) {
      botoes += '<button class="liso mini" data-tf="denunciar" data-tipo="' +
        tipo + '" data-id="' + esc(id == null ? '' : id) +
        '">Denunciar</button>';
    }
    if (meu || admin()) {
      botoes += '<button class="liso mini tf-apagar" data-tf="remover" ' +
        'data-tipo="' + tipo + '" data-id="' + esc(id == null ? '' : id) +
        '">Apagar</button>';
    }
    return botoes ? '<div class="linha tf-acoes">' + botoes + '</div>' : '';
  }

  function respostaHTML(r, topico) {
    var podeMelhor = (topico.meu || admin()) && !r.melhor;
    return '<article class="caixa tf-resposta' +
      (r.melhor ? ' tf-resposta-melhor' : '') + '">' +
      '<div class="tf-post-cabeca">' + avatarHTML(r.autor, r.autorFoto) +
      '<span class="tf-autor"><b>' + esc(r.autor) + '</b>' +
      (r.meu ? ' <span class="selo preto">você</span>' : '') +
      ' <small class="cinza">· ' + esc(tempo(r.criadoEm)) + '</small></span>' +
      (r.melhor ? '<span class="selo tf-selo-feito tf-melhor-selo">' +
        ic('certo', 14) + 'Melhor resposta</span>' : '') +
      '</div>' +
      '<div class="tf-texto">' + textoAlunoHTML(r.texto) + '</div>' +
      '<div class="linha tf-acoes">' +
      '<button class="liso mini" data-tf="responder" data-autor="' +
      esc(r.autor || '') + '">Responder</button>' +
      (podeMelhor
        ? '<button class="liso mini tf-melhor-bt" data-tf="melhor" data-id="' +
          esc(r.id) + '">' + ic('certo', 13) +
          'Marcar como melhor resposta</button>'
        : '') +
      (!r.meu
        ? '<button class="liso mini" data-tf="denunciar" data-tipo="resposta" ' +
          'data-id="' + esc(r.id) + '">Denunciar</button>' : '') +
      (r.meu || admin()
        ? '<button class="liso mini tf-apagar" data-tf="remover" ' +
          'data-tipo="resposta" data-id="' + esc(r.id) + '">Apagar</button>'
        : '') +
      '</div></article>';
  }

  function forumTopicoHTML(dados) {
    var t = (dados && dados.topico) || {};
    var respostas = ((dados && dados.respostas) || []).slice();
    // melhor resposta primeiro, o resto na ordem que o servidor mandou
    respostas.sort(function (a, b) {
      return (b.melhor ? 1 : 0) - (a.melhor ? 1 : 0);
    });
    return '<section class="faixa"><div class="pilha" style="gap:18px">' +
      '<p><a href="#forum">← Voltar pro fórum</a></p>' +
      '<article class="caixa tf-post">' +
      (t.categoriaNome ? '<span class="selo">' + esc(t.categoriaNome) +
        '</span>' : '') +
      '<h1 class="tf-topico-titulo">' + esc(t.titulo) + '</h1>' +
      '<div class="tf-post-cabeca">' + avatarHTML(t.autor, t.autorFoto) +
      '<span class="tf-autor"><b>' + esc(t.autor) + '</b>' +
      (t.meu ? ' <span class="selo preto">você</span>' : '') +
      ' <small class="cinza">· ' + esc(tempo(t.criadoEm)) + '</small></span></div>' +
      '<div class="tf-texto">' + textoAlunoHTML(t.texto) + '</div>' +
      acoesPostHTML('topico', t.id, t.meu, t.autor) +
      '</article>' +
      '<h2 class="tf-respostas-titulo">' +
      n1(respostas.length, 'resposta', 'respostas') + '</h2>' +
      (respostas.length
        ? respostas.map(function (r) { return respostaHTML(r, t); }).join('')
        : '<p class="cinza">Ninguém respondeu ainda. Seja o primeiro a ' +
          'ajudar. 💀</p>') +
      '<form class="caixa tf-form" data-tf-form="responder">' +
      '<h2>Sua resposta</h2>' +
      '<label>Resposta' + editorTextoHTML({ maxlength: 4000, required: true,
        placeholder: 'Responda com respeito e, se puder, explique o porquê.' }) +
      '</label>' +
      '<p class="tf-erro" role="alert"></p>' +
      '<div class="linha"><button class="sol" type="submit">' +
      'Publicar resposta</button></div></form>' +
      '</div></section>';
  }

  function pintarTopico() {
    if (topicoAtual.carregando && !topicoAtual.dados) {
      return pintar(cabeca('Fórum', 'forum', 'Abrindo o tópico…') +
        carregandoHTML('Carregando o tópico…'));
    }
    if (topicoAtual.erro && !topicoAtual.dados) {
      return pintar(cabeca('Fórum', 'forum', 'Dúvidas e papo com alunos.') +
        erroHTML(topicoAtual.erro, 'topico-retry', '#forum', 'Voltar pro fórum'));
    }
    return pintar(forumTopicoHTML(topicoAtual.dados || {}));
  }

  async function carregarTopico(g, id, manter) {
    topicoAtual.carregando = true;
    topicoAtual.erro = '';
    if (!manter) topicoAtual.dados = null;
    pintarTopico();
    try {
      var r = await ctx.api('forumTopico', { id: id });
      if (g !== geracao || !naRota('forum-' + id)) return;
      topicoAtual.dados = r;
    } catch (e) {
      if (g !== geracao || !naRota('forum-' + id)) return;
      topicoAtual.erro = erroMsg(e, 'Não deu pra abrir este tópico.');
      if (topicoAtual.dados) avisar(topicoAtual.erro);
    } finally {
      if (g === geracao) {
        topicoAtual.carregando = false;
        if (naRota('forum-' + id)) pintarTopico();
      }
    }
  }

  function telaForum(c, id) {
    ctx = c;
    var g = ++geracao;
    if (!logado()) {
      // visitante: convite, sem chamar RPC do fórum
      return '<div id="tf-raiz">' + vitrineForumHTML() + '</div>';
    }
    if (id) {
      topicoAtual = { id: id, dados: null, carregando: true, erro: '' };
      var htmlTopico = '<div id="tf-raiz">' +
        cabeca('Fórum', 'forum', 'Abrindo o tópico…') +
        carregandoHTML('Carregando o tópico…') + '</div>';
      setTimeout(function () { carregarTopico(g, id); }, 0);
      return htmlTopico;
    }
    forum.novoAberto = false;
    forum.denunciasAberto = false;
    forum.carregando = true;
    forum.erro = '';
    var html = '<div id="tf-raiz">' + forumListaHTML() + '</div>';
    setTimeout(function () { carregarForum(g); }, 0);
    return html;
  }

  /* ================= AÇÕES ================= */

  function irPara(rota) {
    if (ctx && ctx.ir) ctx.ir(rota);
    else if (typeof location !== 'undefined') location.hash = rota;
  }

  async function acaoTrilha(b) {
    var acao = b.dataset.tf;
    if (acao === 'resolver') {
      if (ctx && ctx.estudar) {
        ctx.estudar({
          materia: b.dataset.materia,
          assunto: b.dataset.assunto || undefined,
          voltar: { href: '#trilha', rotulo: 'Voltar para a Trilha Bizurada' },
        });
      }
      return;
    }
    if (acao === 'apostila') {
      var caixa = document.getElementById('tf-apostila-' + b.dataset.dia);
      if (!caixa) return;
      if (caixa.dataset.aberta) {
        caixa.querySelector('.tf-ap-corpo').hidden =
          !caixa.querySelector('.tf-ap-corpo').hidden;
        b.setAttribute('aria-expanded',
          String(!caixa.querySelector('.tf-ap-corpo').hidden));
        return;
      }
      b.disabled = true;
      b.textContent = 'Abrindo a apostila…';
      try {
        var concursoAp = trilha.dados && trilha.dados.curso
          ? trilha.dados.curso.id : null;
        var resultados = await Promise.all([
          ctx.api('trilhaApostila',
            { concurso: concursoAp, dia: Number(b.dataset.dia) }),
          carregarImagens(),
        ]);
        var rAp = resultados[0];
        caixa.dataset.aberta = '1';
        caixa.insertAdjacentHTML('beforeend',
          '<div class="tf-ap-corpo">' + apostilaDiaHTML(rAp || {}) + '</div>');
        b.disabled = false;
        b.innerHTML = ic('edital', 16) + 'Apostila do Dia ' +
          esc(b.dataset.dia) + ' — toque pra fechar/abrir';
        b.setAttribute('aria-expanded', 'true');
      } catch (e) {
        b.disabled = false;
        b.textContent = 'Abrir apostila completa do Dia ' + b.dataset.dia;
        avisar(erroMsg(e, 'Não deu pra abrir a apostila agora.'));
      }
      return;
    }
    if (acao === 'aba') {
      trilha.aba = b.dataset.aba === 'edital' ? 'edital' : 'dias';
      var grade = document.querySelector('.tf-grade');
      if (grade) grade.dataset.aba = trilha.aba;
      document.querySelectorAll('[data-tf="aba"]').forEach(function (x) {
        x.setAttribute('aria-selected',
          String(x.dataset.aba === trilha.aba));
      });
      return;
    }
    if (acao === 'ir-proximo') {
      var alvo = document.getElementById('tf-dia-' + b.dataset.dia);
      if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (acao === 'trilha-retry') {
      carregarTrilha(++geracao);
      return;
    }
    if (acao === 'marcar-dia') {
      var dia = b.dataset.dia;
      var feito = b.getAttribute('aria-pressed') !== 'true';
      var concurso = trilha.dados && trilha.dados.curso
        ? trilha.dados.curso.id : null;
      var g = geracao;
      var rolagem = typeof window !== 'undefined' ? window.scrollY : 0;
      b.disabled = true;
      b.textContent = feito ? 'Marcando…' : 'Desmarcando…';
      try {
        var r = await ctx.api('trilhaMarcarDia',
          { concurso: concurso, dia: isNaN(Number(dia)) ? dia : Number(dia),
            feito: feito });
        if (g !== geracao || !naRota('trilha')) return;
        if (!aplicarTrilha(r)) { await carregarTrilha(g); return; }
        pintarTrilha();
        if (typeof window !== 'undefined') window.scrollTo(0, rolagem);
        var novo = document.querySelector(
          '[data-tf="marcar-dia"][data-dia="' + dia + '"]');
        if (novo && novo.focus) novo.focus({ preventScroll: true });
        avisar(feito ? 'Dia ' + dia + ' feito! 💀'
                     : 'Dia ' + dia + ' desmarcado.');
      } catch (e) {
        if (g !== geracao || !naRota('trilha')) return;
        pintarTrilha();
        if (typeof window !== 'undefined') window.scrollTo(0, rolagem);
        avisar(erroMsg(e, 'Não deu pra salvar agora. Tente de novo.'));
      }
    }
  }

  async function acaoForum(b) {
    var acao = b.dataset.tf;
    var g = geracao;
    if (acao === 'categoria') {
      forum.categoria = b.dataset.id || '';
      forum.novoAberto = false;
      carregarForum(++geracao);
      return;
    }
    if (acao === 'forum-retry') { carregarForum(++geracao); return; }
    if (acao === 'topico-retry') {
      carregarTopico(++geracao, topicoAtual.id);
      return;
    }
    if (acao === 'novo-topico') {
      forum.novoAberto = !forum.novoAberto;
      pintarForumLista();
      if (forum.novoAberto) {
        var campo = document.querySelector(
          '[data-tf-form="novo-topico"] [name="titulo"]');
        if (campo && campo.focus) campo.focus();
      }
      return;
    }
    if (acao === 'denuncias') {
      forum.denunciasAberto = !forum.denunciasAberto;
      if (!forum.denunciasAberto) { pintarForumLista(); return; }
      forum.denunciasCarregando = true;
      forum.denunciasErro = '';
      pintarForumLista();
      try {
        var lista = await ctx.api('forumDenunciasAdmin', {});
        if (g !== geracao || !naRota('forum')) return;
        forum.denuncias = lista;
      } catch (e) {
        if (g !== geracao || !naRota('forum')) return;
        forum.denunciasErro = erroMsg(e, 'Não deu pra carregar as denúncias.');
      } finally {
        if (g === geracao) {
          forum.denunciasCarregando = false;
          if (naRota('forum')) pintarForumLista();
        }
      }
      return;
    }
    if (acao === 'responder') {
      var campoResp = document.querySelector(
        '[data-tf-form="responder"] [name="texto"]');
      if (campoResp) {
        if (!campoResp.value && b.dataset.autor) {
          campoResp.value = '@' + b.dataset.autor + ' ';
        }
        campoResp.scrollIntoView({ behavior: 'smooth', block: 'center' });
        campoResp.focus({ preventScroll: true });
      }
      return;
    }
    if (acao === 'melhor') {
      b.disabled = true;
      try {
        await ctx.api('forumMelhorResposta',
          { topico: topicoAtual.id, resposta: b.dataset.id });
        if (g !== geracao || !naRota('forum-' + topicoAtual.id)) return;
        avisar('Melhor resposta marcada. 💀');
        await carregarTopico(g, topicoAtual.id, true);
      } catch (e) {
        b.disabled = false;
        avisar(erroMsg(e, 'Não deu pra marcar agora.'));
      }
      return;
    }
    if (acao === 'denunciar') {
      var motivo = typeof window !== 'undefined' && window.prompt
        ? window.prompt('Qual o motivo da denúncia? ' +
            '(ex.: ofensa, spam, link de venda)')
        : null;
      if (motivo == null || !String(motivo).trim()) return;
      b.disabled = true;
      try {
        await ctx.api('forumDenunciar', {
          topico: topicoAtual.id,
          resposta: b.dataset.tipo === 'resposta' ? b.dataset.id : null,
          motivo: String(motivo).trim().slice(0, 300),
        });
        avisar('Denúncia enviada. Obrigado por cuidar da comunidade.');
      } catch (e) {
        avisar(erroMsg(e, 'Não deu pra enviar a denúncia agora.'));
      } finally {
        b.disabled = false;
      }
      return;
    }
    if (acao === 'remover') {
      var ehTopico = b.dataset.tipo === 'topico';
      var ok = typeof window === 'undefined' || !window.confirm ||
        window.confirm(ehTopico
          ? 'Apagar este tópico e todas as respostas?'
          : 'Apagar esta resposta?');
      if (!ok) return;
      b.disabled = true;
      try {
        await ctx.api('forumRemover', {
          topico: topicoAtual.id,
          resposta: ehTopico ? null : b.dataset.id,
        });
        if (ehTopico) {
          avisar('Tópico apagado.');
          irPara('forum');
        } else {
          avisar('Resposta apagada.');
          if (g === geracao && naRota('forum-' + topicoAtual.id)) {
            await carregarTopico(g, topicoAtual.id, true);
          }
        }
      } catch (e) {
        b.disabled = false;
        avisar(erroMsg(e, 'Não deu pra apagar agora.'));
      }
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-tf]');
      if (!b || b.disabled || !ctx) return;
      var acao = b.dataset.tf;
      if (['resolver', 'apostila', 'aba', 'ir-proximo', 'trilha-retry', 'marcar-dia']
          .indexOf(acao) >= 0) {
        acaoTrilha(b);
      } else {
        acaoForum(b);
      }
    });

    document.addEventListener('input', function (e) {
      var campo = e.target.closest &&
        e.target.closest('[data-tf-busca-edital]');
      if (!campo) return;
      var caixa = campo.closest('.tf-edital');
      if (!caixa) return;
      var termos = semAcentoTf(campo.value).split(/[^a-z0-9]+/)
        .filter(Boolean);
      var visiveis = 0;
      caixa.querySelectorAll('.tf-edital-materia').forEach(function (bloco) {
        var algum = false;
        bloco.querySelectorAll('li[data-busca]').forEach(function (li) {
          var ok = termos.every(function (t) {
            return li.dataset.busca.indexOf(t) >= 0;
          });
          li.hidden = !ok;
          if (ok) { algum = true; visiveis++; }
        });
        bloco.hidden = !algum;
      });
      var status = caixa.querySelector('.tf-edital-status');
      if (status) {
        status.hidden = !termos.length;
        status.textContent = visiveis === 1
          ? '1 assunto encontrado.'
          : visiveis + ' assuntos encontrados.';
      }
      var nenhum = caixa.querySelector('.tf-edital-nenhum');
      if (nenhum) nenhum.hidden = visiveis > 0;
    });

    document.addEventListener('change', async function (e) {
      var s = e.target.closest && e.target.closest('[data-tf-change="curso"]');
      if (!s || !ctx) return;
      var concurso = s.value;
      if (!concurso) return;
      var g = geracao;
      s.disabled = true;
      try {
        var r = await ctx.api('trilhaEscolher', { concurso: concurso });
        if (g !== geracao || !naRota('trilha')) return;
        if (!aplicarTrilha(r)) { await carregarTrilha(g); return; }
        trilha.erro = '';
        pintarTrilha();
        avisar('Trilha montada. Bora pro Dia 1? 💀');
      } catch (erro) {
        if (g !== geracao || !naRota('trilha')) return;
        pintarTrilha(); // volta o seletor pro curso que estava valendo
        avisar(erroMsg(erro, 'Não deu pra trocar de curso agora.'));
      }
    });

    document.addEventListener('submit', async function (e) {
      var f = e.target.closest && e.target.closest('[data-tf-form]');
      if (!f || !ctx) return;
      e.preventDefault();
      var dados = {};
      new FormData(f).forEach(function (v, k) { dados[k] = String(v); });
      var botao = f.querySelector('button[type="submit"]');
      var erroEl = f.querySelector('.tf-erro');
      var mostrarErro = function (m) {
        if (erroEl) erroEl.textContent = m;
        avisar(m);
      };
      // desliga já: impede clique duplo e o handler genérico do app.js
      // (data-f) de mexer no formulário — este é só nosso
      if (botao) botao.disabled = true;
      var g = geracao;
      try {
        if (f.dataset.tfForm === 'novo-topico') {
          var titulo = (dados.titulo || '').trim();
          var texto = (dados.texto || '').trim();
          if (!dados.categoria) throw new Error('Escolha uma categoria.');
          if (titulo.length < 4) {
            throw new Error('Dê um título um pouco maior pro tópico.');
          }
          if (!texto) throw new Error('Escreva o texto do tópico.');
          var r = await ctx.api('forumCriarTopico', {
            categoria: dados.categoria, titulo: titulo, texto: texto,
          });
          forum.novoAberto = false;
          avisar('Tópico publicado. 💀');
          if (r && r.id != null) irPara('forum-' + r.id);
          else if (naRota('forum')) carregarForum(++geracao);
        } else if (f.dataset.tfForm === 'responder') {
          var resposta = (dados.texto || '').trim();
          if (!resposta) throw new Error('Escreva sua resposta.');
          await ctx.api('forumResponder',
            { topico: topicoAtual.id, texto: resposta });
          avisar('Resposta publicada. 💀');
          if (g === geracao && naRota('forum-' + topicoAtual.id)) {
            await carregarTopico(g, topicoAtual.id, true);
          }
        }
      } catch (erro) {
        // anti-spam e outras regras do servidor caem aqui, na tela
        mostrarErro(erroMsg(erro, 'Não deu pra publicar agora.'));
        if (botao) botao.disabled = false;
      }
    });
  }

  var BizuTrilhaForum = {
    telaTrilha: telaTrilha,
    telaForum: telaForum,
    _ctx: function (c) { ctx = c; },
    _teste: {
      vitrineTrilhaHTML: vitrineTrilhaHTML,
      apostilaDiaHTML: apostilaDiaHTML,
      textoRicoHTML: textoRicoHTML,
      trilhaHTML: trilhaHTML,
      vitrineForumHTML: vitrineForumHTML,
      forumListaHTML: forumListaHTML,
      forumTopicoHTML: forumTopicoHTML,
      tempo: tempo,
      _estado: function () {
        return { trilha: trilha, forum: forum, topicoAtual: topicoAtual };
      },
    },
  };
  if (typeof window !== 'undefined') window.BizuTrilhaForum = BizuTrilhaForum;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BizuTrilhaForum;
  }
})();
