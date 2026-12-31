/* TRILHA BIZURADA (Pro) + FÓRUM (front).
   Trilha: estudo ordenado dia a dia do curso escolhido (Dia 1, Dia 2...),
   cada dia com blocos matéria+assunto que abrem as questões filtradas
   (ctx.estudar, voltando pra #trilha), marcar dia feito e o edital
   verticalizado ao lado com assunto feito riscado. Quem manda é o
   servidor (RPCs trilha_*): free/visitante nem chama a RPC de dados —
   vê só a vitrine com cadeado e CTA pro plano Pro.
   Fórum: categorias numa lista oculta pesquisável (uma linha fechada,
   sem comer a tela), tópicos, respostas, melhor resposta, denúncia e
   remoção (autor/admin), denúncias pro admin. Busca ao vivo
   (busca-lista.js) nos tópicos carregados (título/autor/categoria).
   Ao lado das dúvidas, aba Grupo Bizu Militar: bate-papo estilo
   WhatsApp (bolhas, citar, apagar a própria; admin apaga qualquer
   uma) com polling curto — sem Supabase Realtime, pra não comer o
   teto free de 200 conexões simultâneas do projeto.
   Visitante vê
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
    denunciasCarregando: false, denunciasErro: '', aba: 'principal',
    categoriasAberto: false, modo: 'duvidas', // 'duvidas' | 'chat'
  };
  /* Chat do grupo: mensagens em ordem crescente; polling de ~4s só
     com a aba do chat aberta e visível (pausa fora da tela). */
  var chat = {
    dono: null, mensagens: [], carregando: false, carregado: false,
    erro: '', temMais: false, carregandoAntigas: false, citando: null,
    enviando: false, sincronizadoEm: null, timer: null,
    consultando: false, novasPendentes: 0,
    // presença no grupo: online = quem está com o chat aberto e
    // ligou "Aparecer como online" (servidor filtra); avisos =
    // "Fulano entrou no grupo" desta sessão, fora do histórico
    online: [], euVisivel: null, avisos: [],
  };
  /* Som de entrada: gerado no navegador (WebAudio), sem arquivo.
     Navegador só deixa tocar depois de interação na página, então
     o contexto nasce/resume no primeiro clique/tecla. Preferência
     fica no aparelho. */
  var chatSom = { ligado: true, contexto: null };
  try {
    if (typeof localStorage !== 'undefined' &&
        localStorage.getItem('bizu-chat-som') === '0') {
      chatSom.ligado = false;
    }
  } catch (e) { /* aparelho sem storage: som ligado */ }
  function destravarChatSom() {
    try {
      var AC = typeof window !== 'undefined' &&
        (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      if (!chatSom.contexto) chatSom.contexto = new AC();
      if (chatSom.contexto.state === 'suspended') {
        chatSom.contexto.resume();
      }
    } catch (e) { /* sem som, o aviso na tela continua */ }
  }
  if (typeof document !== 'undefined' &&
      document.addEventListener) {
    document.addEventListener('pointerdown', destravarChatSom);
    document.addEventListener('keydown', destravarChatSom);
  }
  function tocarChatEntrada() {
    if (!chatSom.ligado || !chatSom.contexto ||
        chatSom.contexto.state !== 'running') return;
    try {
      var ac = chatSom.contexto;
      var t = ac.currentTime;
      [880, 1318.5].forEach(function (freq, i) {
        var osc = ac.createOscillator();
        var ganho = ac.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        ganho.gain.setValueAtTime(0.0001, t + i * 0.12);
        ganho.gain.exponentialRampToValueAtTime(0.12, t + i * 0.12 + 0.02);
        ganho.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.22);
        osc.connect(ganho);
        ganho.connect(ac.destination);
        osc.start(t + i * 0.12);
        osc.stop(t + i * 0.12 + 0.25);
      });
    } catch (e) { /* idem */ }
  }
  var topicoAtual = { id: null, dados: null, carregando: false, erro: '',
    aba: 'principal' };
  /* ---- Fórum social: sidebar, amigos, perfil público ----
     Privacidade: progresso e presença nascem OCULTOS no servidor;
     aqui só mostramos o que a RPC devolver (progresso null = oculto,
     nem amigo vê). Se a migration ainda não rodou, a sidebar some e
     o fórum clássico continua igual. */
  var social = { dados: null, carregando: false, erro: false,
    // caixinhas da Comunidade recolhidas por padrão (pedido do
    // Fernando): barrinha lateral, maximiza quando quiser.
    // Preferência salva no aparelho; sem preferência = recolhida.
    recolhida: (function () {
      try {
        return !(typeof localStorage !== 'undefined' &&
          localStorage.getItem('bizu-comunidade-recolhida') === '0');
      } catch (e) { return true; }
    })() };

  function salvarRecolhida() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('bizu-comunidade-recolhida',
          social.recolhida ? '1' : '0');
      }
    } catch (e) { /* preferência só nesta sessão */ }
  }
  var perfilAberto = null; // id do perfil no modal

  function relacaoDe(p) { return (p && p.relacao) || 'nenhuma'; }

  function acaoAmigoHTML(p) {
    if (!p || !p.id) return '';
    var r = relacaoDe(p);
    if (r === 'eu') return '';
    if (r === 'amigos') {
      return '<span class="tf-amigo-ok">' + ic('certo', 13) + 'Amigos</span>' +
        '<button class="liso mini tf-apagar" data-tf="amigo-remover" ' +
        'data-id="' + esc(p.id) + '" data-nome="' + esc(p.nome) +
        '">Desfazer</button>';
    }
    if (r === 'pedido_enviado') {
      return '<span class="cinza peq">Pedido enviado</span>' +
        '<button class="liso mini" data-tf="amigo-remover" data-id="' +
        esc(p.id) + '" data-nome="' + esc(p.nome) + '">Cancelar</button>';
    }
    if (r === 'pedido_recebido') {
      return '<button class="sol mini" data-tf="amigo-aceitar" data-id="' +
        esc(p.id) + '">Aceitar</button>' +
        '<button class="liso mini" data-tf="amigo-recusar" data-id="' +
        esc(p.id) + '">Recusar</button>';
    }
    return '<button class="mini" data-tf="amigo-pedir" data-id="' +
      esc(p.id) + '">+ Adicionar</button>';
  }

  function pessoaLinhaHTML(p, extra) {
    return '<div class="tf-pessoa">' +
      '<button class="tf-pessoa-quem" data-tf="perfil" data-id="' +
      esc(p.id) + '" aria-label="Ver perfil de ' + esc(p.nome) + '"' +
      ' title="' + esc(p.nome + (extra ? ' · ' + extra : '')) + '">' +
      '<span class="tf-avatar-wrap">' + avatarHTML(p.nome, p.foto) +
      (p.online ? '<i class="tf-online" title="Online agora"></i>' : '') +
      '</span><span class="tf-pessoa-nome"><span class="tf-pessoa-linha">' +
      '<b>' + esc(p.nome) + '</b>' +
      (p.pro ? ' <span class="selo preto">Pro</span>' : '') + '</span>' +
      (extra ? '<small class="cinza">' + esc(extra) + '</small>' : '') +
      '</span></button>' +
      '<span class="tf-pessoa-acoes">' + acaoAmigoHTML(p) + '</span></div>';
  }

  function secaoSocialHTML(titulo, corpo) {
    if (!corpo) return '';
    return '<section class="caixa tf-social-secao"><h3>' + esc(titulo) +
      '</h3>' + corpo + '</section>';
  }

  function numerosProgressoHTML(pr, compacto) {
    if (!pr) return '';
    var itens = [
      [Number(pr.questoes) || 0, 'questões'],
      [(Number(pr.percentual) || 0) + '%', 'de acerto'],
      [Number(pr.sequencia) || 0,
        (Number(pr.sequencia) === 1 ? 'dia seguido' : 'dias seguidos')],
    ];
    if (pr.rankingPosicao) {
      itens.push(['#' + pr.rankingPosicao, 'no ranking da semana']);
    }
    if (compacto) {
      // lateral singela: uma linha de números, sem caixinhas
      return '<p class="tf-meus-numeros">' + itens.map(function (i) {
        return '<span><b>' + esc(i[0]) + '</b> ' + esc(i[1]) + '</span>';
      }).join('<i aria-hidden="true">·</i>') + '</p>';
    }
    return '<div class="tf-perfil-numeros">' + itens.map(function (i) {
      return '<span><b>' + esc(i[0]) + '</b><small>' + esc(i[1]) +
        '</small></span>';
    }).join('') + '</div>' +
      (pr.curso ? '<p class="cinza peq">Estuda para: <b>' +
        esc(pr.curso) + '</b></p>' : '');
  }

  function cabecaSocialHTML() {
    return '<div class="tf-social-cabeca"><b>👥 Comunidade</b>' +
      '<button class="liso mini" data-tf="social-recolher" ' +
      'aria-expanded="true" title="Recolher a Comunidade">' +
      'Recolher ▸</button></div>';
  }

  // Barrinha da Comunidade recolhida: ocupa uma faixa estreita,
  // mostra pedidos novos e quantos estão online, e maximiza no toque.
  function sidebarRecolhidaHTML() {
    var d = social.dados || {};
    var pedidos = (d.eu && d.eu.pedidosRecebidos) || 0;
    var online = (d.online || []).length;
    return '<aside class="tf-social tf-social-recolhida" ' +
      'id="tf-social-lado" aria-label="Comunidade recolhida">' +
      '<button class="tf-social-expandir" data-tf="social-expandir" ' +
      'aria-expanded="false" aria-label="Maximizar a Comunidade' +
      (pedidos ? ' (' + pedidos + ' pedidos de amizade novos)' : '') +
      (online ? ' (' + online + ' online agora)' : '') + '" ' +
      'title="Maximizar a Comunidade">' +
      '<span class="tf-social-expandir-icone" aria-hidden="true">👥</span>' +
      (pedidos
        ? '<span class="tf-social-selo" aria-hidden="true">' +
          pedidos + '</span>' : '') +
      (online
        ? '<span class="tf-social-online-qtd" aria-hidden="true">' +
          '<i class="tf-chat-ponto"></i>' + online + '</span>' : '') +
      '<span class="tf-social-expandir-texto" aria-hidden="true">' +
      'Comunidade</span>' +
      '<span class="tf-social-expandir-seta" aria-hidden="true">▸</span>' +
      '</button></aside>';
  }

  function sidebarHTML() {
    if (social.erro) return '';
    if (social.recolhida) return sidebarRecolhidaHTML();
    if (!social.dados) {
      return '<aside class="tf-social" id="tf-social-lado" ' +
        'aria-label="Comunidade">' + cabecaSocialHTML() +
        '<section class="caixa tf-social-secao">' +
        '<p class="tf-esperando"><i></i>Carregando a comunidade…</p>' +
        '</section></aside>';
    }
    var d = social.dados;
    var eu = d.eu || {};
    // ponto verde em todas as listas: quem está online (servidor já
    // manda online no cartão; aqui reforça com a lista de online)
    var onlineIds = {};
    (d.online || []).forEach(function (p) { onlineIds[p.id] = 1; });
    var comOnline = function (p) {
      return (p.online || onlineIds[p.id])
        ? Object.assign({}, p, { online: true }) : p;
    };
    var html = '<aside class="tf-social" id="tf-social-lado" ' +
      'aria-label="Comunidade">' + cabecaSocialHTML();

    // Meu cartão + privacidade
    html += '<section class="caixa tf-social-secao tf-meu-cartao">' +
      '<div class="tf-pessoa-quem tf-sem-bt">' +
      '<span class="tf-avatar-wrap">' + avatarHTML(eu.nome, eu.foto) +
      (eu.mostrarPresenca
        ? '<i class="tf-online" title="Você aparece online"></i>' : '') +
      '</span><span class="tf-pessoa-nome"><b>' + esc(eu.nome || 'Aluno') +
      '</b>' + (eu.pro ? ' <span class="selo preto">Pro</span>' : '') +
      '<small class="cinza">' + n1(eu.amigos, 'amigo', 'amigos') +
      (eu.pedidosRecebidos
        ? ' · ' + n1(eu.pedidosRecebidos, 'pedido novo', 'pedidos novos')
        : '') + '</small></span></div>' +
      numerosProgressoHTML(eu.progresso, true) +
      '<div class="tf-privacidade">' +
      '<label class="tf-interruptor"><input type="checkbox" ' +
      'data-tf-change="privacidade" data-campo="mostrarProgresso"' +
      (eu.mostrarProgresso ? ' checked' : '') + '><span></span>' +
      'Mostrar meu progresso no perfil</label>' +
      '<label class="tf-interruptor"><input type="checkbox" ' +
      'data-tf-change="privacidade" data-campo="mostrarPresenca"' +
      (eu.mostrarPresenca ? ' checked' : '') + '><span></span>' +
      'Aparecer como online</label>' +
      '<p class="cinza peq">Desligado = ninguém vê, nem amigos.</p>' +
      '</div></section>';

    if ((d.pedidos || []).length) {
      html += secaoSocialHTML('Pedidos de amizade',
        d.pedidos.map(function (p) {
          return pessoaLinhaHTML(comOnline(p), 'quer ser seu amigo');
        }).join(''));
    }

    // Online (opt-in) + ativos no fórum (público), sem repetir
    var vistos = {};
    var gente = [];
    (d.online || []).forEach(function (p) {
      vistos[p.id] = 1;
      gente.push(pessoaLinhaHTML(p, 'online agora'));
    });
    (d.ativos || []).forEach(function (p) {
      if (vistos[p.id]) return;
      vistos[p.id] = 1;
      gente.push(pessoaLinhaHTML(comOnline(p),
        'ativo no fórum ' + tempo(p.ultimaAtividade)));
    });
    if (gente.length) {
      html += secaoSocialHTML('Quem está por aqui', gente.join(''));
    }

    if ((d.amigos || []).length || (d.enviados || []).length) {
      html += secaoSocialHTML('Meus amigos',
        (d.amigos || []).map(function (p) {
          return pessoaLinhaHTML(comOnline(p), '');
        }).join('') +
        (d.enviados || []).map(function (p) {
          return pessoaLinhaHTML(comOnline(p), 'aguardando resposta');
        }).join(''));
    }

    html += '<section class="caixa tf-social-secao"><h3>Adicionar amigos</h3>' +
      '<label class="tf-busca-membro">Buscar aluno' +
      '<input type="search" data-tf-busca-membro autocomplete="off" ' +
      'placeholder="Nome do aluno"></label>' +
      '<div id="tf-busca-resultado"></div>' +
      ((d.sugestoes || []).length
        ? '<p class="cinza peq tf-sugestoes-titulo">Ativos no fórum:</p>' +
          d.sugestoes.map(function (p) {
            return pessoaLinhaHTML(comOnline(p), '');
          }).join('')
        : '') +
      '</section>';

    if ((d.recentes || []).length) {
      html += secaoSocialHTML('Membros recentes',
        d.recentes.map(function (p) {
          return pessoaLinhaHTML(comOnline(p), 'entrou ' + tempo(p.desde));
        }).join(''));
    }
    return html + '</aside>';
  }

  function pintarSocial() {
    if (typeof document === 'undefined') return;
    var lado = document.getElementById('tf-social-lado');
    if (!lado) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = sidebarHTML();
    var gradeAtual = document.querySelector('.tf-social-grade');
    if (gradeAtual) {
      gradeAtual.classList.toggle('tf-grade-recolhida',
        !!social.recolhida);
    }
    if (tmp.firstChild) lado.replaceWith(tmp.firstChild);
    else {
      // sem social (migration pendente): some a lateral E a aba
      lado.remove();
      var abas = document.querySelector('.tf-abas-social');
      if (abas) abas.remove();
      var grade = document.querySelector('.tf-social-grade');
      if (grade) grade.dataset.aba = 'principal';
    }
  }

  async function carregarSocial(g) {
    if (social.carregando) return;
    social.carregando = true;
    try {
      var r = await ctx.api('forumSocial', {});
      social.dados = r || null;
      social.erro = !r;
    } catch (e) {
      // migration ainda não rodou / sem rede: fórum clássico segue
      social.erro = true;
      social.dados = null;
    } finally {
      social.carregando = false;
      if (g === geracao) pintarSocial();
    }
  }

  // Grade principal + lateral; no celular vira aba Tópicos|Comunidade
  function gradeSocialHTML(principal, aba, rotuloPrincipal) {
    return '<div class="tf-abas tf-abas-social" role="tablist" ' +
      'aria-label="Fórum e comunidade">' +
      '<button role="tab" data-tf="aba-social" data-aba="principal" ' +
      'aria-selected="' + (aba !== 'comunidade') + '">' +
      esc(rotuloPrincipal) + '</button>' +
      '<button role="tab" data-tf="aba-social" data-aba="comunidade" ' +
      'aria-selected="' + (aba === 'comunidade') + '">Comunidade' +
      (social.dados && social.dados.eu &&
       social.dados.eu.pedidosRecebidos
        ? ' (' + social.dados.eu.pedidosRecebidos + ')' : '') +
      '</button></div>' +
      '<div class="tf-social-grade' +
      (social.recolhida ? ' tf-grade-recolhida' : '') + '" data-aba="' +
      (aba === 'comunidade' ? 'comunidade' : 'principal') + '">' +
      '<div class="tf-social-main">' + principal + '</div>' +
      sidebarHTML() + '</div>';
  }

  function autorBotaoHTML(nome, foto, id, meu) {
    if (!id) return avatarHTML(nome, foto);
    return '<button class="tf-autor-bt" data-tf="perfil" data-id="' +
      esc(id) + '" aria-label="Ver perfil de ' + esc(nome) + '">' +
      avatarHTML(nome, foto) + '</button>';
  }
  function autorNomeHTML(nome, id, meu) {
    var selo = meu ? ' <span class="selo preto">você</span>' : '';
    if (!id) return '<b>' + esc(nome) + '</b>' + selo;
    return '<button class="tf-autor-nome" data-tf="perfil" data-id="' +
      esc(id) + '"><b>' + esc(nome) + '</b></button>' + selo;
  }

  function perfilHTML(p) {
    var desde = p.desde
      ? new Date(p.desde).toLocaleDateString('pt-BR',
          { month: 'long', year: 'numeric' }) : '';
    var corpo = '<div class="tf-perfil-topo">' +
      '<span class="tf-avatar-wrap">' + avatarHTML(p.nome, p.foto) +
      (p.online ? '<i class="tf-online" title="Online agora"></i>' : '') +
      '</span>' +
      '<div><h2>' + esc(p.nome) +
      (p.pro ? ' <span class="selo preto">Pro</span>' : '') + '</h2>' +
      (p.online ? '<p class="tf-perfil-online"><i class="tf-chat-ponto">' +
        '</i>Online agora</p>' : '') +
      (desde ? '<p class="cinza peq">Aluno desde ' + esc(desde) +
        '</p>' : '') +
      '<p class="cinza peq">' + n1(p.topicos, 'tópico', 'tópicos') +
      ' · ' + n1(p.respostas, 'resposta', 'respostas') + ' no fórum</p>' +
      '</div></div>';
    if (p.progresso) {
      corpo += numerosProgressoHTML(p.progresso);
    } else if (relacaoDe(p) !== 'eu') {
      corpo += '<p class="tf-progresso-oculto">' + ic('cadeado', 16) +
        ' Este aluno prefere manter o progresso oculto.</p>';
    }
    var acoes = acaoAmigoHTML(p);
    if (acoes) corpo += '<div class="linha tf-perfil-acoes">' + acoes + '</div>';
    return corpo;
  }

  function fecharPerfil() {
    perfilAberto = null;
    if (typeof document === 'undefined') return;
    var m = document.getElementById('tf-perfil-modal');
    if (m) m.remove();
  }

  async function abrirPerfil(id) {
    if (typeof document === 'undefined' || !id) return;
    fecharPerfil();
    perfilAberto = id;
    var m = document.createElement('div');
    m.id = 'tf-perfil-modal';
    m.className = 'tf-modal-fundo';
    m.innerHTML = '<div class="caixa tf-modal" role="dialog" ' +
      'aria-modal="true" aria-label="Perfil do aluno">' +
      '<button class="liso mini tf-modal-fechar" data-tf="perfil-fechar" ' +
      'aria-label="Fechar">✕</button>' +
      '<div id="tf-perfil-corpo"><p class="tf-esperando"><i></i>' +
      'Abrindo o perfil…</p></div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) {
      if (e.target === m) fecharPerfil();
    });
    try {
      var p = await ctx.api('forumPerfil', { usuario: id });
      if (perfilAberto !== id) return;
      var corpo = document.getElementById('tf-perfil-corpo');
      if (corpo) corpo.innerHTML = perfilHTML(p || {});
    } catch (e) {
      if (perfilAberto !== id) return;
      var c2 = document.getElementById('tf-perfil-corpo');
      if (c2) {
        c2.innerHTML = '<p class="tf-erro" role="alert">' +
          esc(erroMsg(e, 'Não deu pra abrir esse perfil agora.')) + '</p>';
      }
    }
  }

  async function acaoAmizade(b) {
    var acao = b.dataset.tf;
    var id = b.dataset.id;
    if (!id) return;
    if (acao === 'amigo-remover') {
      var ok = typeof window === 'undefined' || !window.confirm ||
        window.confirm('Desfazer a amizade com ' +
          (b.dataset.nome || 'esse aluno') + '?');
      if (!ok) return;
    }
    b.disabled = true;
    try {
      var r;
      if (acao === 'amigo-pedir') {
        r = await ctx.api('forumAmigoPedir', { usuario: id });
        avisar(r && r.relacao === 'amigos'
          ? 'Vocês agora são amigos! 💀' : 'Pedido de amizade enviado.');
      } else if (acao === 'amigo-aceitar') {
        r = await ctx.api('forumAmigoResponder',
          { usuario: id, aceitar: true });
        avisar('Amizade aceita! 💀');
      } else if (acao === 'amigo-recusar') {
        r = await ctx.api('forumAmigoResponder',
          { usuario: id, aceitar: false });
        avisar('Pedido recusado.');
      } else {
        r = await ctx.api('forumAmigoRemover', { usuario: id });
        avisar('Pronto, desfeito.');
      }
      await carregarSocial(geracao);
      pintarSocial();
      if (perfilAberto === id) abrirPerfil(id);
    } catch (e) {
      b.disabled = false;
      avisar(erroMsg(e, 'Não deu pra fazer isso agora.'));
    }
  }


  function vitrineForumHTML() {
    return cabeca('Fórum', 'forum',
      'Dúvida numa questão, bizu de prova, papo com quem estuda pro ' +
      'mesmo concurso: o fórum é a sala de estudos da comunidade.') +
      '<section class="faixa"><div class="vazio">' + ic('pessoa', 34) +
      '<h3>Entre pra participar do fórum</h3>' +
      '<p class="cinza">Com a conta grátis você abre tópicos, responde ' +
      'os colegas, marca a melhor resposta das suas dúvidas e entra ' +
      'no bate-papo do Grupo Bizu Militar.</p>' +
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

  /* Categorias em lista oculta pesquisável: fechado é UMA linha
     (categoria atual + contagem); aberto é lista compacta rolável
     com busca. Todas/Dúvidas/Geral sempre no topo, concursos depois
     na ordem do servidor. Nada de 37 chips comendo a tela. */
  function categoriaEspecial(c) {
    var n = semAcentoTf(c && c.nome);
    return n.indexOf('duvidas') === 0 || n.indexOf('geral') === 0;
  }
  function categoriasOrdenadas() {
    var especiais = [], resto = [];
    forum.categorias.forEach(function (c) {
      (categoriaEspecial(c) ? especiais : resto).push(c);
    });
    // Dúvidas antes de Geral, independente da ordem que vier
    especiais.sort(function (a, b) {
      return (semAcentoTf(a.nome).indexOf('duvidas') === 0 ? 0 : 1) -
        (semAcentoTf(b.nome).indexOf('duvidas') === 0 ? 0 : 1);
    });
    return { especiais: especiais, resto: resto };
  }
  function buscaCategoriaTexto(c) {
    var nome = semAcentoTf(c.nome);
    // siglas que o aluno digita: PMES, PMSP, PMRJ, PMMG, PCES...
    var siglas = nome
      .replace(/espirito santo/g, 'es').replace(/sao paulo/g, 'sp')
      .replace(/rio de janeiro/g, 'rj').replace(/minas gerais/g, 'mg')
      .replace(/alagoas/g, 'al').replace(/pernambuco/g, 'pe')
      .replace(/acre/g, 'ac');
    var iniciais = nome.split(/[^a-z0-9]+/).filter(Boolean)
      .map(function (w) { return w[0]; }).join('');
    return [nome, siglas, iniciais, semAcentoTf(c.id),
      nome.replace(/[^a-z0-9]/g, ''),
      siglas.replace(/[^a-z0-9]/g, '')].join(' ');
  }
  function categoriasHTML() {
    var total = forum.categorias.reduce(function (soma, c) {
      return soma + (Number(c.topicos) || 0);
    }, 0);
    var atual = forum.categorias.filter(function (c) {
      return String(c.id) === String(forum.categoria);
    })[0];
    var atualNome = !forum.categoria ? 'Todas'
      : (atual ? atual.nome : 'Categoria selecionada');
    var atualQtd = !forum.categoria ? total
      : (atual ? Number(atual.topicos) || 0 : null);
    var opcao = function (id, nome, qtd, busca) {
      var sel = String(forum.categoria) === String(id);
      return '<button type="button" class="tf-categoria-opcao' +
        (sel ? ' tf-categoria-sel' : '') + '" role="option" ' +
        'aria-selected="' + sel + '" data-tf="categoria" data-id="' +
        esc(id) + '" data-busca-categoria-texto="' + esc(busca) + '">' +
        '<span class="tf-categoria-nome">' + esc(nome) + '</span>' +
        '<small>' + (Number(qtd) || 0) + '</small>' +
        (sel ? '<span class="tf-categoria-check" aria-hidden="true">✓</span>'
             : '') + '</button>';
    };
    var grupos = categoriasOrdenadas();
    var lista = opcao('', 'Todas', total, 'todas todos') +
      grupos.especiais.map(function (c) {
        return opcao(c.id, c.nome, c.topicos, buscaCategoriaTexto(c));
      }).join('') +
      (grupos.resto.length
        ? '<p class="tf-categoria-grupo" aria-hidden="true">Concursos</p>' +
          grupos.resto.map(function (c) {
            return opcao(c.id, c.nome, c.topicos, buscaCategoriaTexto(c));
          }).join('')
        : '');
    return '<div class="tf-categoria-seletor">' +
      '<button type="button" class="tf-categoria-bt" ' +
      'data-tf="categorias" aria-haspopup="listbox" ' +
      'aria-expanded="' + !!forum.categoriasAberto + '" ' +
      'aria-controls="tf-forum-categorias" ' +
      'aria-label="Categoria do fórum: ' + esc(atualNome) +
      '. Toque para trocar">' +
      '<span class="tf-categoria-rotulo">Categoria</span>' +
      '<span class="tf-categoria-atual"><b>' + esc(atualNome) + '</b>' +
      (atualQtd != null
        ? '<small>' + n1(atualQtd, 'tópico', 'tópicos') + '</small>' : '') +
      '</span><span class="tf-categoria-seta" aria-hidden="true">▾</span>' +
      '</button>' +
      (forum.categoriasAberto
        ? '<div class="tf-categoria-painel" id="tf-forum-categorias">' +
          '<label class="tf-categoria-busca"><span>Pesquisar categoria</span>' +
          '<input type="search" data-tf-busca-categoria autocomplete="off" ' +
          'placeholder="Ex.: CFO, PMES, Receita"></label>' +
          '<div class="tf-categoria-lista" role="listbox" ' +
          'aria-label="Categorias do fórum">' + lista +
          '<p class="tf-categoria-nenhuma cinza peq" hidden>' +
          'Nenhuma categoria com esse nome. Tente outra palavra.</p>' +
          '</div></div>'
        : '') +
      '</div>';
  }
  function fecharCategorias(devolverFoco) {
    if (!forum.categoriasAberto) return;
    forum.categoriasAberto = false;
    if (typeof document === 'undefined') return;
    var painel = document.getElementById('tf-forum-categorias');
    if (painel) painel.remove();
    var bt = document.querySelector('.tf-categoria-bt');
    if (bt) {
      bt.setAttribute('aria-expanded', 'false');
      if (devolverFoco && bt.focus) bt.focus();
    }
  }
  function filtrarCategorias(campo) {
    var painel = campo.closest('.tf-categoria-painel');
    if (!painel) return;
    var termos = semAcentoTf(campo.value).split(/[^a-z0-9]+/)
      .filter(Boolean);
    var visiveis = 0;
    painel.querySelectorAll('.tf-categoria-opcao').forEach(function (op) {
      var texto = op.getAttribute('data-busca-categoria-texto') || '';
      var ok = termos.every(function (t) {
        return texto.indexOf(t) >= 0;
      });
      op.hidden = !ok;
      if (ok) visiveis++;
    });
    // o título "Concursos" só fica se algum concurso sobrou na busca
    var grupo = painel.querySelector('.tf-categoria-grupo');
    if (grupo) {
      var algumConcurso = false;
      var irmao = grupo.nextElementSibling;
      while (irmao && !algumConcurso) {
        if (irmao.classList.contains('tf-categoria-opcao') &&
            !irmao.hidden) algumConcurso = true;
        irmao = irmao.nextElementSibling;
      }
      grupo.hidden = !algumConcurso;
    }
    var nenhuma = painel.querySelector('.tf-categoria-nenhuma');
    if (nenhuma) nenhuma.hidden = visiveis > 0;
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
    return '<div class="tf-topico" data-busca-texto="' + esc(buscavel) +
      '">' + autorBotaoHTML(t.autor, t.autorFoto, t.autorId, t.meu) +
      '<span class="tf-topico-miolo"><a class="tf-topico-titulo-link" ' +
      'href="#forum-' + esc(t.id) + '"><b>' + esc(t.titulo) +
      '</b></a>' +
      '<small class="cinza">' + autorNomeHTML(t.autor, t.autorId, t.meu) +
      ' · ' + esc(tempo(t.atualizadoEm || t.criadoEm)) + '</small>' +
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
      '</small></span></div>';
  }

  function forumListaHTML() {
    if (forum.modo === 'chat') {
      return cabeca('Fórum', 'forum',
        'Dúvida numa questão, bizu de prova, papo com quem estuda pro ' +
        'mesmo concurso. Respeito sempre — quem ajuda, sobe junto.') +
        '<section class="faixa">' +
        gradeSocialHTML('<div class="pilha tf-forum-pilha">' +
          modoForumHTML() + chatHTML() + '</div>',
          forum.aba, 'Grupo') +
        '</section>';
    }
    var principal = '<div class="pilha tf-forum-pilha">' + modoForumHTML() +
      // uma linha só: seletor de categoria + ações; tópicos logo abaixo
      '<div class="tf-forum-barra">' + categoriasHTML() +
      '<div class="linha tf-forum-acoes">' +
      (admin() ? '<button class="mini" data-tf="denuncias" aria-pressed="' +
        forum.denunciasAberto + '">' +
        (forum.denunciasAberto ? 'Fechar denúncias' : 'Ver denúncias') +
        '</button>' : '') +
      '<button class="sol" data-tf="novo-topico" aria-expanded="' +
      forum.novoAberto + '">+ Novo tópico</button></div></div>' +
      novoTopicoHTML() + denunciasHTML();
    if (forum.carregando) {
      principal += '<div class="vazio" role="status">' +
        '<p class="tf-esperando"><i></i>Carregando tópicos…</p></div>';
    } else if (forum.erro) {
      principal += '<div class="vazio"><h3>Não deu pra carregar o fórum</h3>' +
        '<p class="cinza">' + esc(forum.erro) + '</p>' +
        '<button class="sol" data-tf="forum-retry">Tentar de novo</button></div>';
    } else if (!forum.topicos.length) {
      principal += '<div class="vazio"><h3>Nenhum tópico por aqui ainda</h3>' +
        '<p class="cinza">Abra o primeiro: uma dúvida, um bizu de estudo ' +
        'ou como você está se preparando.</p>' +
        '<button class="sol" data-tf="novo-topico">Abrir o primeiro tópico</button></div>';
    } else {
      // busca só com lista na tela (carregando/erro/vazio não têm o
      // que filtrar), colada na lista que ela filtra
      principal += '<div>' + buscaListaHTML({
        alvo: '#tf-forum-topicos',
        rotulo: 'Pesquisar tópico',
        placeholder: 'Título, autor ou categoria',
        singular: 'tópico', plural: 'tópicos',
        item: '.tf-topico',
      }) + '<div class="tf-topicos" id="tf-forum-topicos">' +
        forum.topicos.map(topicoLinhaHTML).join('') + '</div></div>';
    }
    return cabeca('Fórum', 'forum',
      'Dúvida numa questão, bizu de prova, papo com quem estuda pro ' +
      'mesmo concurso. Respeito sempre — quem ajuda, sobe junto.') +
      '<section class="faixa">' +
      gradeSocialHTML(principal + '</div>', forum.aba, 'Tópicos') +
      '</section>';
  }

  function pintarForumLista() { return pintar(forumListaHTML()); }

  async function carregarForum(g) {
    forum.carregando = true;
    forum.erro = '';
    // no modo chat não repinta: apagaria o texto digitado e a rolagem
    if (forum.modo !== 'chat') pintarForumLista();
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
        if (naRota('forum') && forum.modo !== 'chat') pintarForumLista();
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
      '<div class="tf-post-cabeca">' +
      autorBotaoHTML(r.autor, r.autorFoto, r.autorId, r.meu) +
      '<span class="tf-autor">' + autorNomeHTML(r.autor, r.autorId, r.meu) +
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
    var principal = '<div class="pilha" style="gap:18px">' +
      '<p><a href="#forum">← Voltar pro fórum</a></p>' +
      '<article class="caixa tf-post">' +
      (t.categoriaNome ? '<span class="selo">' + esc(t.categoriaNome) +
        '</span>' : '') +
      '<h1 class="tf-topico-titulo">' + esc(t.titulo) + '</h1>' +
      '<div class="tf-post-cabeca">' +
      autorBotaoHTML(t.autor, t.autorFoto, t.autorId, t.meu) +
      '<span class="tf-autor">' + autorNomeHTML(t.autor, t.autorId, t.meu) +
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
      'Publicar resposta</button></div></form></div>';
    return '<section class="faixa">' +
      gradeSocialHTML(principal, topicoAtual.aba, 'Tópico') + '</section>';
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

  /* ---- Chat do grupo (Grupo Bizu Militar) ----
     Bolhas estilo WhatsApp: minha à direita (amarela, identidade da
     casa), dos colegas à esquerda com avatar/nome clicáveis pro
     perfil. Polling curto em vez de realtime (teto free). Só
     logado: visitante nem vê a aba (vitrine). */
  function horaChat(ms) {
    var d = new Date(Number(ms) || 0);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('pt-BR',
      { hour: '2-digit', minute: '2-digit' });
  }
  function chaveDiaChat(ms) {
    var d = new Date(Number(ms) || 0);
    return isNaN(d.getTime()) ? '' :
      d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
  }
  function rotuloDiaChat(ms) {
    var hoje = chaveDiaChat(Date.now());
    var ontem = chaveDiaChat(Date.now() - 86400000);
    var chave = chaveDiaChat(ms);
    if (chave === hoje) return 'Hoje';
    if (chave === ontem) return 'Ontem';
    return new Date(Number(ms) || 0).toLocaleDateString('pt-BR',
      { day: '2-digit', month: 'long', year: 'numeric' });
  }
  function chatCitacaoHTML(c) {
    if (!c) return '';
    return '<span class="tf-chat-citacao"><b>' + esc(c.autor) +
      '</b><span>' + (c.removida || !c.texto
        ? '<i>Mensagem apagada</i>' : esc(c.texto)) + '</span></span>';
  }
  function chatMensagemHTML(m, anterior) {
    var agrupada = anterior && anterior.autorId === m.autorId &&
      chaveDiaChat(anterior.criadoEm) === chaveDiaChat(m.criadoEm) &&
      (Number(m.criadoEm) - Number(anterior.criadoEm)) < 5 * 60000;
    var acoes = '<span class="tf-chat-acoes">' +
      '<button class="liso mini" data-tf="chat-responder" data-id="' +
      esc(m.id) + '">Responder</button>' +
      (m.meu || admin()
        ? '<button class="liso mini tf-apagar" data-tf="chat-apagar" ' +
          'data-id="' + esc(m.id) + '">Apagar</button>' : '') +
      '</span>';
    if (m.meu) {
      return '<div class="tf-chat-linha minha' +
        (agrupada ? ' agrupada' : '') + '">' +
        '<div class="tf-chat-bolha minha">' + chatCitacaoHTML(m.citacao) +
        '<span class="tf-chat-texto">' + esc(m.texto) + '</span>' +
        '<span class="tf-chat-meta">' + esc(horaChat(m.criadoEm)) +
        acoes + '</span></div></div>';
    }
    // nome + avatar clicável em TODA bolha de colega (pedido do
    // Fernando): nunca fica dúvida de quem mandou, mesmo em
    // mensagens seguidas da mesma pessoa
    return '<div class="tf-chat-linha' + (agrupada ? ' agrupada' : '') +
      '">' + autorBotaoHTML(m.autor, m.autorFoto, m.autorId, false) +
      '<div class="tf-chat-bolha">' +
      '<span class="tf-chat-autor">' +
      autorNomeHTML(m.autor, m.autorId, false) +
      (m.pro ? ' <span class="selo preto">Pro</span>' : '') +
      '</span>' +
      chatCitacaoHTML(m.citacao) +
      '<span class="tf-chat-texto">' + esc(m.texto) + '</span>' +
      '<span class="tf-chat-meta">' + esc(horaChat(m.criadoEm)) +
      acoes + '</span></div></div>';
  }
  function chatListaHTML() {
    if (!chat.carregado && !chat.erro) {
      return '<div class="vazio" role="status">' +
        '<p class="tf-esperando"><i></i>Entrando no grupo…</p></div>';
    }
    if (chat.erro && !chat.carregado) {
      return '<div class="vazio"><h3>Não deu pra abrir o grupo</h3>' +
        '<p class="cinza">' + esc(chat.erro) + '</p>' +
        '<button class="sol" data-tf="chat-retry">Tentar de novo</button>' +
        '</div>';
    }
    var html = chat.temMais
      ? '<div class="tf-chat-antigas"><button class="mini" ' +
        'data-tf="chat-antigas"' +
        (chat.carregandoAntigas ? ' disabled' : '') + '>' +
        (chat.carregandoAntigas ? 'Carregando…'
          : 'Carregar mensagens antigas') + '</button></div>'
      : '';
    if (!chat.mensagens.length && !chat.avisos.length) {
      return html + '<div class="vazio"><h3>O grupo tá quieto…</h3>' +
        '<p class="cinza">Manda a primeira mensagem: um salve, um bizu ' +
        'ou como tá o estudo hoje. 💀</p></div>';
    }
    var diaAnterior = '';
    var anterior = null;
    // mensagens + avisos de entrada, na ordem do relógio
    var itens = chat.mensagens.map(function (m) {
      return { em: Number(m.criadoEm) || 0, msg: m };
    }).concat(chat.avisos.map(function (a) {
      return { em: Number(a.em) || 0, aviso: a };
    })).sort(function (a, b) { return a.em - b.em; });
    itens.forEach(function (item) {
      var dia = chaveDiaChat(item.em);
      if (dia !== diaAnterior) {
        html += '<div class="tf-chat-dia"><span>' +
          esc(rotuloDiaChat(item.em)) + '</span></div>';
        diaAnterior = dia;
        anterior = null;
      }
      if (item.aviso) {
        html += '<div class="tf-chat-entrada" role="status"><span>' +
          '<i class="tf-chat-ponto" aria-hidden="true"></i>' +
          '<b>' + esc(item.aviso.nome) + '</b> entrou no grupo · ' +
          esc(horaChat(item.aviso.em)) + '</span></div>';
        return;
      }
      html += chatMensagemHTML(item.msg, anterior);
      anterior = item.msg;
    });
    return html;
  }
  function chatOnlineHTML() {
    var online = chat.online || [];
    if (!chat.carregado && !online.length) {
      return 'Bate-papo geral dos alunos · respeito sempre';
    }
    var nomes = online.map(function (p) {
      return p.eu ? 'você' : p.nome;
    });
    var resumo = nomes.slice(0, 3).join(', ') +
      (nomes.length > 3 ? ' e +' + (nomes.length - 3) : '');
    var linha = '<i class="tf-chat-ponto" aria-hidden="true"></i>' +
      (online.length
        ? n1(online.length, 'online agora', 'online agora') +
          (resumo ? ' · ' + esc(resumo) : '')
        : 'Ninguém visível online agora');
    if (chat.euVisivel === false) {
      linha += ' · <span class="tf-chat-oculto">você está oculto ' +
        '(ligue “Aparecer como online” na Comunidade)</span>';
    }
    return linha;
  }
  function chatCitandoHTML() {
    if (!chat.citando) return '';
    return '<div class="tf-chat-citando">' +
      chatCitacaoHTML(chat.citando) +
      '<button class="liso mini" data-tf="chat-citar-cancelar" ' +
      'aria-label="Cancelar resposta">✕</button></div>';
  }
  function chatDescerHTML() {
    if (!chat.novasPendentes) return '';
    return '<button class="sol mini tf-chat-descer" ' +
      'data-tf="chat-descer">↓ ' +
      n1(chat.novasPendentes, 'mensagem nova', 'mensagens novas') +
      '</button>';
  }
  function chatHTML() {
    return '<div class="tf-chat" id="tf-chat">' +
      '<div class="tf-chat-cabeca">' +
      '<span class="tf-chat-grupo-icone">' + ic('forum', 22) + '</span>' +
      '<span class="tf-chat-grupo-nome"><b>Grupo Bizu Militar</b>' +
      '<small id="tf-chat-online">' + chatOnlineHTML() + '</small>' +
      '</span>' +
      '<button class="liso mini tf-chat-som" data-tf="chat-som" ' +
      'aria-pressed="' + chatSom.ligado + '" title="' +
      (chatSom.ligado ? 'Desligar o som de quem entra'
        : 'Ligar o som de quem entra') + '" aria-label="' +
      (chatSom.ligado ? 'Desligar o som de quem entra no grupo'
        : 'Ligar o som de quem entra no grupo') + '">' +
      (chatSom.ligado ? '🔊' : '🔇') + '</button></div>' +
      '<div class="tf-chat-mensagens" id="tf-chat-mensagens" ' +
      'aria-live="polite">' + chatListaHTML() + '</div>' +
      '<div id="tf-chat-descer">' + chatDescerHTML() + '</div>' +
      '<div id="tf-chat-citando">' + chatCitandoHTML() + '</div>' +
      '<form class="tf-chat-form" data-tf-form="chat-enviar">' +
      '<label class="tf-chat-campo-rotulo">Mensagem' +
      '<textarea name="texto" rows="1" maxlength="1000" ' +
      'data-tf-chat-campo placeholder="Mensagem pro grupo…" ' +
      'aria-label="Mensagem pro grupo"></textarea></label>' +
      '<button class="sol tf-chat-enviar" type="submit" ' +
      'aria-label="Enviar mensagem">➤</button>' +
      '<p class="tf-erro" role="alert"></p></form></div>';
  }
  function modoForumHTML() {
    return '<div class="tf-abas tf-abas-modo" role="tablist" ' +
      'aria-label="Dúvidas ou grupo de bate-papo">' +
      '<button role="tab" data-tf="forum-modo" data-modo="duvidas" ' +
      'aria-selected="' + (forum.modo !== 'chat') + '">Dúvidas</button>' +
      '<button role="tab" data-tf="forum-modo" data-modo="chat" ' +
      'aria-selected="' + (forum.modo === 'chat') + '">' +
      ic('forum', 15) + ' Grupo Bizu Militar</button></div>';
  }
  function chatPertoDoFim(caixa) {
    return caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight < 140;
  }
  function pintarChatLista(opcoes) {
    opcoes = opcoes || {};
    if (typeof document === 'undefined') return;
    var caixa = document.getElementById('tf-chat-mensagens');
    if (!caixa) return;
    var alturaAntes = caixa.scrollHeight;
    var topoAntes = caixa.scrollTop;
    caixa.innerHTML = chatListaHTML();
    if (opcoes.rolar === 'fim') {
      caixa.scrollTop = caixa.scrollHeight;
      chat.novasPendentes = 0;
      pintarChatDescer();
    } else if (opcoes.rolar === 'manter') {
      caixa.scrollTop = topoAntes + (caixa.scrollHeight - alturaAntes);
    }
  }
  function pintarChatCitacao() {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('tf-chat-citando');
    if (el) el.innerHTML = chatCitandoHTML();
  }
  function pintarChatDescer() {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('tf-chat-descer');
    if (el) el.innerHTML = chatDescerHTML();
  }
  function mesclarChat(novas, antigas) {
    var ids = {};
    chat.mensagens.forEach(function (m) { ids[m.id] = true; });
    var frescas = (novas || []).filter(function (m) {
      return m && m.id && !ids[m.id];
    });
    if (!frescas.length) return 0;
    chat.mensagens = antigas
      ? frescas.concat(chat.mensagens)
      : chat.mensagens.concat(frescas);
    return frescas.length;
  }
  function ultimaChatId() {
    return chat.mensagens.length
      ? chat.mensagens[chat.mensagens.length - 1].id : null;
  }
  function pintarChatOnline() {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('tf-chat-online');
    if (el) el.innerHTML = chatOnlineHTML();
  }
  /* Presença que veio na resposta do listar/polling: atualiza o
     cabeçalho e, pra quem entrou desde a última sincronização,
     aviso discreto na conversa + som (se ligado). Quem ocultou a
     presença nem chega aqui — o servidor filtra. */
  function aplicarChatPresenca(r) {
    var p = r && r.presenca;
    if (!p) return false;
    chat.online = p.online || [];
    chat.euVisivel = p.euVisivel;
    pintarChatOnline();
    var novos = (p.entraram || []).filter(function (e) {
      return e && e.id && !chat.avisos.some(function (a) {
        return a.id === e.id && a.em === e.entrouEm;
      });
    });
    if (!novos.length) return false;
    novos.forEach(function (e) {
      chat.avisos.push({ id: e.id, nome: e.nome, em: e.entrouEm });
    });
    if (chat.avisos.length > 30) {
      chat.avisos = chat.avisos.slice(-30);
    }
    tocarChatEntrada();
    return true;
  }
  function sairChatPresenca() {
    if (!ctx || !chat.carregado) return;
    // fire-and-forget: sem isso, some da lista em ~15s do mesmo jeito
    try {
      var p = ctx.api('forumChatSair', {});
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* idem */ }
  }
  function pararChatPolling() {
    if (chat.timer) { clearInterval(chat.timer); chat.timer = null; }
  }
  function iniciarChatPolling() {
    pararChatPolling();
    if (typeof setInterval === 'undefined') return;
    chat.timer = setInterval(consultarChatNovas, 4000);
  }
  async function consultarChatNovas() {
    if (chat.consultando || !chat.carregado || !ctx) return;
    if (forum.modo !== 'chat' || !naRota('forum')) {
      pararChatPolling();
      return;
    }
    if (typeof document !== 'undefined' &&
        document.visibilityState === 'hidden') return;
    chat.consultando = true;
    try {
      var r = await ctx.api('forumChatNovas', {
        depois: ultimaChatId(),
        apagadasDesde: chat.sincronizadoEm,
      });
      if (forum.modo !== 'chat' || !naRota('forum')) return;
      chat.sincronizadoEm = (r && r.servidorEm) || chat.sincronizadoEm;
      var mudou = false;
      var removidas = (r && r.removidas) || [];
      if (removidas.length) {
        var antes = chat.mensagens.length;
        chat.mensagens = chat.mensagens.filter(function (m) {
          return removidas.indexOf(m.id) < 0;
        });
        if (chat.citando && removidas.indexOf(chat.citando.id) >= 0) {
          chat.citando = null;
          pintarChatCitacao();
        }
        mudou = chat.mensagens.length !== antes;
      }
      var caixa = typeof document !== 'undefined'
        ? document.getElementById('tf-chat-mensagens') : null;
      var noFim = !caixa || chatPertoDoFim(caixa);
      var qtd = mesclarChat((r && r.mensagens) || []);
      if (qtd) {
        mudou = true;
        if (!noFim) chat.novasPendentes += qtd;
      }
      if (aplicarChatPresenca(r)) {
        mudou = true;
        if (!noFim && !qtd) {
          // aviso de entrada não empurra quem tá lendo o histórico
          pintarChatLista({ rolar: 'manter' });
          mudou = false;
        }
      }
      if (mudou) {
        pintarChatLista({ rolar: noFim ? 'fim' : null });
        pintarChatDescer();
      }
    } catch (e) {
      // migration pendente: para de consultar e avisa na tela;
      // falha de rede passageira só espera o próximo ciclo
      if (/ainda não foi ligado/.test(erroMsg(e, ''))) {
        pararChatPolling();
        chat.erro = erroMsg(e, '');
        chat.carregado = false;
        pintarChatLista();
      }
    } finally {
      chat.consultando = false;
    }
  }
  async function carregarChat(g) {
    var euId = logado() ? ctx.S.eu.id : null;
    if (chat.dono !== euId) {
      pararChatPolling();
      chat = { dono: euId, mensagens: [], carregando: false,
        carregado: false, erro: '', temMais: false,
        carregandoAntigas: false, citando: null, enviando: false,
        sincronizadoEm: null, timer: null, consultando: false,
        novasPendentes: 0, online: [], euVisivel: null, avisos: [] };
    }
    if (chat.carregado) {
      pintarChatLista({ rolar: 'fim' });
      iniciarChatPolling();
      consultarChatNovas();
      return;
    }
    if (chat.carregando) return;
    chat.carregando = true;
    chat.erro = '';
    pintarChatLista();
    try {
      var r = await ctx.api('forumChatListar', { limite: 50 });
      if (g !== geracao || forum.modo !== 'chat' || !naRota('forum')) {
        return;
      }
      chat.mensagens = (r && r.mensagens) || [];
      chat.temMais = !!(r && r.temMais);
      chat.sincronizadoEm = (r && r.servidorEm) || null;
      chat.carregado = true;
      aplicarChatPresenca(r);
      pintarChatLista({ rolar: 'fim' });
      iniciarChatPolling();
    } catch (e) {
      if (g !== geracao || forum.modo !== 'chat' || !naRota('forum')) {
        return;
      }
      chat.erro = erroMsg(e, 'Não deu pra abrir o grupo agora.');
      pintarChatLista();
    } finally {
      chat.carregando = false;
    }
  }
  async function carregarChatAntigas() {
    if (!chat.carregado || !chat.temMais || chat.carregandoAntigas ||
        !chat.mensagens.length) return;
    chat.carregandoAntigas = true;
    var btAntigas = typeof document !== 'undefined'
      ? document.querySelector('[data-tf="chat-antigas"]') : null;
    if (btAntigas) { btAntigas.disabled = true; btAntigas.textContent = 'Carregando…'; }
    try {
      var r = await ctx.api('forumChatListar',
        { antes: chat.mensagens[0].id, limite: 50 });
      mesclarChat((r && r.mensagens) || [], true);
      chat.temMais = !!(r && r.temMais);
      pintarChatLista({ rolar: 'manter' });
    } catch (e) {
      avisar(erroMsg(e, 'Não deu pra carregar as mensagens antigas.'));
      pintarChatLista({ rolar: 'manter' });
    } finally {
      chat.carregandoAntigas = false;
    }
  }

  function telaForum(c, id) {
    ctx = c;
    var g = ++geracao;
    if (!logado()) {
      // visitante: convite, sem chamar RPC do fórum nem do chat
      pararChatPolling();
      return '<div id="tf-raiz">' + vitrineForumHTML() + '</div>';
    }
    if (id) {
      pararChatPolling();
      sairChatPresenca();
      topicoAtual = { id: id, dados: null, carregando: true, erro: '',
        aba: 'principal' };
      var htmlTopico = '<div id="tf-raiz">' +
        cabeca('Fórum', 'forum', 'Abrindo o tópico…') +
        carregandoHTML('Carregando o tópico…') + '</div>';
      setTimeout(function () { carregarTopico(g, id); carregarSocial(g); }, 0);
      return htmlTopico;
    }
    forum.novoAberto = false;
    forum.denunciasAberto = false;
    forum.carregando = true;
    forum.erro = '';
    var html = '<div id="tf-raiz">' + forumListaHTML() + '</div>';
    setTimeout(function () {
      carregarForum(g);
      carregarSocial(g);
      if (forum.modo === 'chat') carregarChat(g);
      else pararChatPolling();
    }, 0);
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
    if (acao === 'social-expandir' || acao === 'social-recolher') {
      social.recolhida = acao === 'social-recolher';
      salvarRecolhida();
      pintarSocial();
      var foco = document.querySelector(social.recolhida
        ? '[data-tf="social-expandir"]' : '[data-tf="social-recolher"]');
      if (foco && foco.focus) foco.focus({ preventScroll: true });
      return;
    }
    if (acao === 'perfil') { abrirPerfil(b.dataset.id); return; }
    if (acao === 'perfil-fechar') { fecharPerfil(); return; }
    if (acao.indexOf('amigo-') === 0) { acaoAmizade(b); return; }
    if (acao === 'aba-social') {
      if (naRota('forum')) { forum.aba = b.dataset.aba; pintarForumLista(); }
      else { topicoAtual.aba = b.dataset.aba; pintarTopico(); }
      if (forum.modo === 'chat' && forum.aba !== 'comunidade') {
        pintarChatLista({ rolar: 'fim' });
      }
      return;
    }
    if (acao === 'forum-modo') {
      forum.modo = b.dataset.modo === 'chat' ? 'chat' : 'duvidas';
      forum.categoriasAberto = false;
      pintarForumLista();
      if (forum.modo === 'chat') carregarChat(g);
      else { pararChatPolling(); sairChatPresenca(); }
      return;
    }
    if (acao === 'chat-som') {
      chatSom.ligado = !chatSom.ligado;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('bizu-chat-som',
            chatSom.ligado ? '1' : '0');
        }
      } catch (e) { /* preferência só nesta sessão */ }
      if (chatSom.ligado) { destravarChatSom(); tocarChatEntrada(); }
      b.textContent = chatSom.ligado ? '🔊' : '🔇';
      b.setAttribute('aria-pressed', String(chatSom.ligado));
      avisar(chatSom.ligado
        ? 'Som ligado: você ouve quando alguém entra no grupo.'
        : 'Som desligado. O aviso de quem entra continua na tela.');
      return;
    }
    if (acao === 'chat-retry') {
      chat.carregado = false;
      chat.erro = '';
      carregarChat(g);
      return;
    }
    if (acao === 'chat-antigas') { carregarChatAntigas(); return; }
    if (acao === 'chat-descer') {
      chat.novasPendentes = 0;
      pintarChatLista({ rolar: 'fim' });
      return;
    }
    if (acao === 'chat-responder') {
      var citada = chat.mensagens.filter(function (m) {
        return m.id === b.dataset.id;
      })[0];
      if (!citada) return;
      chat.citando = { id: citada.id, autor: citada.autor,
        autorId: citada.autorId, texto: citada.texto.slice(0, 140),
        removida: false };
      pintarChatCitacao();
      var campoChat = document.querySelector('[data-tf-chat-campo]');
      if (campoChat && campoChat.focus) campoChat.focus();
      return;
    }
    if (acao === 'chat-citar-cancelar') {
      chat.citando = null;
      pintarChatCitacao();
      return;
    }
    if (acao === 'chat-apagar') {
      var okChat = typeof window === 'undefined' || !window.confirm ||
        window.confirm('Apagar esta mensagem do grupo?');
      if (!okChat) return;
      b.disabled = true;
      try {
        await ctx.api('forumChatApagar', { id: b.dataset.id });
        chat.mensagens = chat.mensagens.filter(function (m) {
          return m.id !== b.dataset.id;
        });
        if (chat.citando && chat.citando.id === b.dataset.id) {
          chat.citando = null;
          pintarChatCitacao();
        }
        pintarChatLista({ rolar: 'manter' });
        avisar('Mensagem apagada.');
      } catch (e) {
        b.disabled = false;
        avisar(erroMsg(e, 'Não deu pra apagar agora.'));
      }
      return;
    }
    if (acao === 'categorias') {
      forum.categoriasAberto = !forum.categoriasAberto;
      pintarForumLista();
      if (forum.categoriasAberto && typeof document !== 'undefined') {
        var buscaCat = document.querySelector('[data-tf-busca-categoria]');
        if (buscaCat && buscaCat.focus) buscaCat.focus();
      }
      return;
    }
    if (acao === 'categoria') {
      forum.categoria = b.dataset.id || '';
      forum.categoriasAberto = false;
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
      // clique fora do seletor fecha a lista de categorias
      if (!(e.target.closest &&
            e.target.closest('.tf-categoria-seletor'))) {
        fecharCategorias(false);
      }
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

    // voltar pra aba com o chat aberto: sincroniza na hora
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' &&
          forum.modo === 'chat' && naRota('forum')) {
        consultarChatNovas();
      }
    });

    var buscaMembroTimer = null;
    document.addEventListener('input', function (e) {
      var campoChatInput = e.target.closest &&
        e.target.closest('[data-tf-chat-campo]');
      if (campoChatInput) {
        campoChatInput.style.height = 'auto';
        campoChatInput.style.height =
          Math.min(campoChatInput.scrollHeight, 120) + 'px';
        return;
      }
      var buscaCategoria = e.target.closest &&
        e.target.closest('[data-tf-busca-categoria]');
      if (buscaCategoria) { filtrarCategorias(buscaCategoria); return; }
      var buscaMembro = e.target.closest &&
        e.target.closest('[data-tf-busca-membro]');
      if (buscaMembro) {
        var termo = buscaMembro.value.trim();
        clearTimeout(buscaMembroTimer);
        buscaMembroTimer = setTimeout(async function () {
          var caixa = document.getElementById('tf-busca-resultado');
          if (!caixa || !ctx) return;
          if (termo.length < 2) { caixa.innerHTML = ''; return; }
          try {
            var r = await ctx.api('forumBuscarMembros', { termo: termo });
            var membros = (r && r.membros) || [];
            caixa.innerHTML = membros.length
              ? membros.map(function (p) {
                  return pessoaLinhaHTML(p, '');
                }).join('')
              : '<p class="cinza peq">Nenhum aluno com esse nome.</p>';
          } catch (erro) {
            caixa.innerHTML = '<p class="cinza peq">' +
              esc(erroMsg(erro, 'Não deu pra buscar agora.')) + '</p>';
          }
        }, 350);
        return;
      }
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

    document.addEventListener('keydown', function (e) {
      // chat: Enter envia, Shift+Enter quebra a linha
      var campoChatKey = e.target.closest &&
        e.target.closest('[data-tf-chat-campo]');
      if (campoChatKey && e.key === 'Enter' && !e.shiftKey &&
          !e.isComposing) {
        e.preventDefault();
        var formChat = campoChatKey.closest('[data-tf-form="chat-enviar"]');
        if (formChat && formChat.requestSubmit) formChat.requestSubmit();
        else if (formChat) {
          formChat.dispatchEvent(new Event('submit',
            { bubbles: true, cancelable: true }));
        }
        return;
      }
      if (e.key === 'Escape') {
        if (forum.categoriasAberto) fecharCategorias(true);
        fecharPerfil();
        return;
      }
      // setas navegam a lista de categorias (busca → opções → opções)
      if (!forum.categoriasAberto ||
          (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      var painel = document.getElementById('tf-forum-categorias');
      if (!painel || !painel.contains(e.target)) return;
      var visiveis = Array.prototype.filter.call(
        painel.querySelectorAll('.tf-categoria-opcao'),
        function (op) { return !op.hidden; });
      if (!visiveis.length) return;
      e.preventDefault();
      var atual = visiveis.indexOf(document.activeElement);
      var prox = e.key === 'ArrowDown'
        ? visiveis[Math.min(atual + 1, visiveis.length - 1)]
        : (atual <= 0
            ? painel.querySelector('[data-tf-busca-categoria]')
            : visiveis[atual - 1]);
      if (prox && prox.focus) prox.focus();
    });

    document.addEventListener('change', async function (e) {
      var priv = e.target.closest &&
        e.target.closest('[data-tf-change="privacidade"]');
      if (priv && ctx) {
        var campoPriv = priv.dataset.campo;
        var valor = !!priv.checked;
        priv.disabled = true;
        try {
          var pedido = {};
          pedido[campoPriv] = valor;
          var rPriv = await ctx.api('forumPrivacidade', pedido);
          if (social.dados && social.dados.eu) {
            social.dados.eu.mostrarProgresso = !!rPriv.mostrarProgresso;
            social.dados.eu.mostrarPresenca = !!rPriv.mostrarPresenca;
          }
          avisar(valor
            ? (campoPriv === 'mostrarProgresso'
                ? 'Seu progresso agora aparece no seu perfil.'
                : 'Você agora aparece como online.')
            : (campoPriv === 'mostrarProgresso'
                ? 'Progresso oculto. Ninguém vê, nem amigos.'
                : 'Você não aparece mais como online.'));
        } catch (erroPriv) {
          priv.checked = !valor;
          avisar(erroMsg(erroPriv, 'Não deu pra salvar agora.'));
        } finally {
          priv.disabled = false;
        }
        return;
      }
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
        } else if (f.dataset.tfForm === 'chat-enviar') {
          var textoChat = (dados.texto || '').trim();
          if (!textoChat) {
            if (botao) botao.disabled = false;
            return;
          }
          if (chat.enviando) {
            if (botao) botao.disabled = false;
            return;
          }
          chat.enviando = true;
          try {
            var rChat = await ctx.api('forumChatEnviar', {
              texto: textoChat,
              respondeA: chat.citando ? chat.citando.id : null,
            });
            if (rChat && rChat.mensagem) {
              mesclarChat([rChat.mensagem]);
            }
            chat.citando = null;
            pintarChatCitacao();
            var campoEnvio = f.querySelector('[data-tf-chat-campo]');
            if (campoEnvio) {
              campoEnvio.value = '';
              campoEnvio.style.height = '';
            }
            if (erroEl) erroEl.textContent = '';
            pintarChatLista({ rolar: 'fim' });
            if (campoEnvio && campoEnvio.focus) campoEnvio.focus();
          } finally {
            chat.enviando = false;
            if (botao) botao.disabled = false;
          }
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
      sidebarHTML: sidebarHTML,
      perfilHTML: perfilHTML,
      pessoaLinhaHTML: pessoaLinhaHTML,
      categoriasHTML: categoriasHTML,
      chatHTML: chatHTML,
      chatListaHTML: chatListaHTML,
      chatOnlineHTML: chatOnlineHTML,
      aplicarChatPresenca: aplicarChatPresenca,
      chatMensagemHTML: chatMensagemHTML,
      modoForumHTML: modoForumHTML,
      mesclarChat: mesclarChat,
      tempo: tempo,
      _estado: function () {
        return { trilha: trilha, forum: forum, topicoAtual: topicoAtual,
          social: social, chat: chat };
      },
    },
  };
  if (typeof window !== 'undefined') window.BizuTrilhaForum = BizuTrilhaForum;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BizuTrilhaForum;
  }
})();
