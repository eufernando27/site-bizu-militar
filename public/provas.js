/* LEITOR DE PROVAS: transforma o PDF de uma prova e o do gabarito em questões. Nada é salvo sem a revisão do administrador. */
(function (raiz, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else raiz.PROVAS = f(); })(this, function () {
  const MATERIAS = [[/portugu|interpreta[çc][ãa]o de texto/i, 'Língua Portuguesa'], [/penal militar/i, 'Direito Penal Militar'], [/process(o|ual) penal/i, 'Direito Processual Penal'], [/tr[âa]nsito|\bCTB\b/i, 'Legislação de Trânsito (CTB)'], [/legisla[çc][ãa]o (penal )?(especial|extravagante)|leis especiais/i, 'Legislação Especial'], [/direito penal/i, 'Direito Penal'], [/direitos humanos/i, 'Direitos Humanos'], [/constitucional/i, 'Direito Constitucional'], [/direito administrativo|administra[çc][ãa]o p[úu]blica/i, 'Direito Administrativo'], [/matem[áa]tica|racioc[íi]nio|l[óo]gic/i, 'Raciocínio Lógico e Matemática'], [/inform[áa]tica/i, 'Informática'], [/hist[óo]ria/i, 'História do Brasil'], [/geografia/i, 'Geografia do Brasil'], [/criminologia/i, 'Criminologia'], [/atualidades|conhecimentos gerais/i, 'Atualidades'], [/f[íi]sica/i, 'Física'], [/ingl[êe]s|inglesa/i, 'Língua Inglesa'], [/contabil/i, 'Contabilidade'], [/estat[íi]stica/i, 'Estatística']];
  const materiaDe = t => MATERIAS.find(([r]) => r.test(t))?.[1] || '';

  // itens do pdf.js de uma página → linhas na ordem de leitura (reconhece duas colunas)
  function linhasDaPagina(itens, largura, colunas = true, folgado = false, soTestar = false) {
    const its = itens.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0, h: Math.abs(i.transform[3]) || i.height || 10 }));
    if (!its.length) return [];
    const juntar = l => { const ls = []; for (const i of [...l].sort((a, b) => b.y - a.y || a.x - b.x)) { const u = ls.find(k => Math.abs(k.y - i.y) < Math.min(k.h, i.h) * .5); if (u) u.i.push(i); else ls.push({ y: i.y, h: i.h, i: [i] }); }
      return ls.sort((a, b) => b.y - a.y).map(k => { k.i.sort((a, b) => a.x - b.x); let t = '', fim = null; for (const i of k.i) { if (fim !== null && i.x - fim > i.h * .16 && !/\s$/.test(t) && !/^\s/.test(i.s)) t += ' '; t += i.s; fim = i.x + i.w; } return t.replace(/\s+/g, ' ').trim(); }).filter(Boolean); };
    if (!colunas) return juntar(its);
    // procura a faixa vertical vazia perto do meio da página
    let melhor = null; for (let m = largura * .42; m <= largura * .58; m += 3) { const cruza = its.filter(i => i.x < m - 1 && i.x + i.w > m + 1).length; if (!melhor || cruza < melhor.c || (cruza === melhor.c && Math.abs(m - largura / 2) < Math.abs(melhor.m - largura / 2))) melhor = { m, c: cruza }; }
    const esq = its.filter(i => i.x + i.w <= melhor.m + 1), dir = its.filter(i => i.x >= melhor.m - 1), meio = its.filter(i => i.x < melhor.m - 1 && i.x + i.w > melhor.m + 1);
    const alinhada = dir.filter(i => dir.some(k => k !== i && Math.abs(k.x - i.x) < 2)).length, livre = meio.length <= its.length * .08;
    const duas = livre && (folgado ? alinhada > 1 : esq.length > its.length * .15 && dir.length > its.length * .15 && alinhada > 4); if (soTestar) return duas;
    if (!duas) return juntar(its);
    // o que atravessa a página separa blocos: lê cada bloco coluna por coluna
    const cortes = [...new Set(meio.map(i => i.y))].sort((a, b) => b - a), saida = []; let topo = Infinity;
    for (const y of [...cortes, -Infinity]) { const no = l => l.filter(i => i.y < topo - 1 && i.y > y + 1); saida.push(...juntar(no(esq)), ...juntar(no(dir))); if (y > -Infinity) saida.push(...juntar(its.filter(i => Math.abs(i.y - y) <= 1))); topo = y; }
    return saida;
  }
  // pags: [{ itens, largura, altura }]. Tira cabeçalho e rodapé repetidos antes de separar as colunas
  function lerPaginas(pags, colunas = true) {
    const chave = (i, p) => { const y = i.transform[5] / p.altura; return i.str.trim() && (y > .9 || y < .1) ? i.str.trim().replace(/\d+/g, '#').toLowerCase() + '|' + Math.round(y * 100) : ''; }, n = {};
    for (const p of pags) for (const c of new Set(p.itens.map(i => chave(i, p)))) if (c) n[c] = (n[c] || 0) + 1;
    const lim = Math.max(2, pags.length * .35);
    const limpas = pags.map(p => ({ ...p, itens: p.itens.filter(i => { const c = chave(i, p), y = i.transform[5] / p.altura; return !(c && n[c] >= lim && (!c.startsWith('#|') || y < .07 || y > .945)); }) }));
    // se a prova é em duas colunas, a última página pode ter a segunda coluna quase vazia
    const folgado = colunas && limpas.filter(p => linhasDaPagina(p.itens, p.largura, true, false, true) === true).length >= pags.length * .3;
    return limpas.flatMap(p => linhasDaPagina(p.itens, p.largura, colunas, folgado)).filter(t => !/^(espaço livre|rascunho|p[áa]gina \d+( de \d+)?)$/i.test(t));
  }
  const colar = l => { let t = ''; for (const s of l) { if (!t) t = s; else if (/[a-zà-ú]-$/i.test(t) && /^[a-zà-ú]/.test(s)) t = t.slice(0, -1) + s; else t += (/^(I{1,3}|IV|V|VI{0,3}|[0-9]+)\s*[.)–-]\s/.test(s) ? '\n' : ' ') + s; } return t.trim(); };
  const COMANDO = /^(ainda |com |considerando|considere|a respeito|acerca|em rela|no que |no tocante|quanto a|julgue|de acordo com|tendo como|em cada um|leia|texto\b|utilize|para responder|aten[çc][ãa]o|observe o texto|o texto (a seguir|abaixo)|as quest)/i;
  const FAIXA = /quest(?:ões|oes|ão)[^\d]{0,40}(\d{1,3})\s*(?:a|à|e|até)\s*(\d{1,3})/i;

  // a capa também tem lista numerada: testa cada "1" possível e fica com o começo que rende mais questões
  function lerQuestoes(linhas) {
    let melhor = [], nota = 0;
    linhas.forEach((t, i) => { if (!/^(quest[ãa]o\s*(n?[ºo.°]*\s*)?)?0*1(\s*[.):–-]|\s|$)/i.test(t)) return;
      let k = i, materia = ''; for (let v = i - 1; v >= 0 && v > i - 120; v--) if (ehTitulo(linhas[v])) { materia = materiaDe(linhas[v]); k = v + 1; break; }
      if (k === i && !materia) k = Math.max(0, i - 60);
      const qs = separar(linhas.slice(i), linhas.slice(k, i), materia), b = qs.filter(q => q.alternativas.length > 3).length, n = b > qs.length * .3 ? b : qs.length;
      if (n >= nota && qs.length > 0) { nota = n; melhor = qs; } });
    return melhor;
  }
  const ehTitulo = t => t.length < 90 && !/[.;:?]$/.test(t) && !!materiaDe(t) && (t === t.toUpperCase() || (/^(no[çc][õo]es|l[íi]ngua|interpreta|direitos?|legisla|matem|racioc|inform|hist[óo]ria|geografia|conhecimentos|atualidades|bloco)/i.test(t) && t.split(' ').length < 9));
  function separar(linhas, antes, inicioMateria) {
    const qs = []; let q = null, materia = inicioMateria, apoio = [], faixa = null, solto = antes, comando = '';
    const fechar = () => { if (!q) return; q.enunciado = colar(q.l); q.alternativas = q.alt.map(colar);
      // alternativas na mesma linha: (A) x (B) y
      q.alternativas = q.alternativas.flatMap((a, i) => { const p = a.split(/\s\(([B-E])\)\s/); if (p.length < 3) return [a]; const r = [p[0]]; for (let k = 1; k < p.length; k += 2) r.push(p[k + 1]); return r; }).slice(0, 5); delete q.l; delete q.alt; qs.push(q); q = null; };
    const abrir = (n, resto) => { fechar(); if (solto.length) { apoio = solto; faixa = null; const m = FAIXA.exec(colar(solto)); if (m) faixa = [+m[1], +m[2]]; solto = []; }
      if (faixa && n > faixa[1]) { apoio = []; faixa = null; }
      q = { numero: n, materia, apoio: colar(apoio), l: resto ? [resto] : [], alt: [] }; if (!faixa && !comando) apoio = []; };
    const total = linhas.length;
    for (let i = 0; i < total; i++) {
      const t = linhas[i], prox = qs.length || q ? (q ? q.numero : qs.at(-1).numero) + 1 : null;
      let m = /^quest[ãa]o\s*(?:n?[ºo.°]*\s*)?0*(\d{1,3})\b[\s.:)–-]*(.*)$/i.exec(t);
      const vale = n => prox === null ? n === 1 : n === prox;
      if (m && (vale(+m[1]) || (prox !== null && +m[1] > prox && +m[1] <= prox + 5))) { abrir(+m[1], m[2]); continue; }
      m = /^0*(\d{1,3})$/.exec(t); if (m && vale(+m[1])) { abrir(+m[1], ''); continue; }
      m = /^0*(\d{1,3})\s*[.)–-]\s*(\S.*)$/.exec(t) || /^0*(\d{1,3})\s+([A-ZÀ-Ú“"'‘(].*)$/.exec(t);
      if (m && vale(+m[1]) && !(q && q.alt.length === 0 && q.l.length && /^0*\d{1,2}\s*[.)]/.test(t) && +m[1] < 6 && q.numero + 1 === +m[1] && !linhas.slice(i + 1, i + 14).some(x => /^\(?A\s*[).]/i.test(x)) && linhas.slice(Math.max(0, i - 12), i).some(x => /^\(?A\s*[).]/i.test(x)) === false && linhas.slice(i, i + 60).some(x => /^\(?A\s*[).]/i.test(x)))) { abrir(+m[1], m[2]); continue; }
      // título de matéria
      if (ehTitulo(t) && (!q || q.alt.length > 1 || !q.alt.length && /[.!?”"]$/.test(q.l.at(-1) || '.'))) { fechar(); materia = materiaDe(t); apoio = []; faixa = null; comando = ''; solto = []; continue; }
      if (q) {
        m = /^\(?([A-Ea-e])\s*[).]\s*(.*)$/.exec(t); const k = m ? 'ABCDE'.indexOf(m[1].toUpperCase()) : -1;
        if (m && k === q.alt.length && (k > 0 || q.l.length)) { q.alt.push(m[2] ? [m[2]] : []); continue; }
        const ultimo = q.alt.length ? q.alt.at(-1).at(-1) : q.l.at(-1);
        // texto de apoio que vem depois da questão e vale para as próximas
        if (COMANDO.test(t) && /[.!?”"»)]$/.test(ultimo || '') && (q.alt.length >= 4 || !q.alt.length) && (q.alt.length || /julgue|item|itens|quest|texto/i.test(linhas.slice(i, i + 40).join(' ').split(/\s\d{1,3}\s+[A-ZÀ-Ú]/)[0]))) { const cmd = !q.alt.length; fechar(); solto = [t]; comando = cmd ? '1' : ''; continue; }
        (q.alt.length ? q.alt.at(-1) : q.l).push(t);
      } else solto.push(t);
    }
    fechar();
    // antes da primeira questão só interessa o fim: capa e instruções ficam de fora
    if (qs[0]?.apoio && !COMANDO.test(qs[0].apoio)) { const p = qs[0].apoio.search(/(leia o texto|texto (I|1|para)\b|considere o texto|com (base|relação)[^.]*julgue|julgue os)/i); qs[0].apoio = p >= 0 ? qs[0].apoio.slice(p) : ''; }
    const ce = qs.filter(x => x.alternativas.length < 2).length > qs.length * .7;
    // no certo ou errado, a matéria costuma aparecer só no comando
    if (ce) { let m = ''; for (const x of qs) { const c = x.apoio.match(/[^.]*julgue[^.]*/i)?.[0] || '', d = materiaDe(c) || (/gramatic|lingu[íi]stic|sentidos|ideias do texto/i.test(c) ? 'Língua Portuguesa' : ''); if (c !== separar.u) { separar.u = c; m = d; } if (!x.materia) x.materia = m; } }
    return qs.map(x => ({ ...x, tipo: ce && x.alternativas.length < 2 ? 'CE' : 'ME' })).filter(x => x.enunciado);
  }

  // devolve um ou mais gabaritos (a prova pode ter versões): [{ nome, mapa: { 1: 'A', ... } }]
  function lerGabaritos(linhas) {
    const gs = []; let g = null, titulo = '', num = null;
    const por = (n, r) => { if (!n) return; if (!g || (g.mapa[n] !== undefined && n <= 1) || (n === 1 && Object.keys(g.mapa).length > 5)) { g = { nome: titulo || 'Gabarito ' + (gs.length + 1), mapa: {} }; gs.push(g); } if (g.mapa[n] === undefined) g.mapa[n] = /^[A-E]$/.test(r) ? r : 'X'; };
    // tabela com uma coluna por tipo de prova: 1 A C B D
    const tab = linhas.filter(l => /^\d{1,3}(\s+[A-EX*]){2,8}$/.test(l)).map(l => l.split(/\s+/));
    if (tab.length > 9 && tab.every(l => l.length === tab[0].length)) return tab[0].slice(1).map((_, k) => ({ nome: 'Tipo ' + (k + 1), mapa: Object.fromEntries(tab.map(l => [+l[0], /[A-E]/.test(l[k + 1]) ? l[k + 1] : 'X'])) }));
    for (const l of linhas) {
      const nums = l.replace(/^(item|quest[ãa]o|quest[õo]es)\b[\s:]*/i, ''), lets = l.replace(/^(gabarito|resposta|alternativa)s?\b[\s:]*/i, '');
      if (/^(\d{1,3}\s+){2,}\d{1,3}$/.test(nums)) { num = nums.split(/\s+/).map(Number); continue; }
      if (num && /^([A-EX*#–-]\s+){1,}[A-EX*#–-]?(\s*0)*\s*$/i.test(lets + ' ')) { const r = lets.split(/\s+/); num.forEach((n, i) => r[i] && r[i] !== '0' && por(n, r[i].toUpperCase())); num = null; continue; }
      const pares = [...l.matchAll(/(?:^|\s)0*(\d{1,3})\s*[-–.:)]?\s*(anulad[ao]|nula|[A-EX*])(?=\s|$|[,;|])/gi)];
      if (pares.length) { pares.forEach(m => por(+m[1], m[2].toUpperCase())); continue; }
      if (l.length < 90 && /\b(gabarito|tipo|vers[ãa]o|prova|cargo|caderno)\b/i.test(l)) titulo = l;
    }
    return gs.filter(x => Object.keys(x.mapa).length > 1);
  }
  function aplicarGabarito(qs, mapa) { return qs.map(q => { const r = mapa?.[q.numero], i = !r || r === 'X' ? -1 : q.tipo === 'CE' ? 'CE'.indexOf(r) : 'ABCDE'.indexOf(r); return { ...q, gabarito: i, anulada: r === 'X', problema: r === 'X' ? 'Anulada pela banca' : !r ? 'Sem gabarito' : i < 0 || (q.tipo === 'ME' && i >= q.alternativas.length) ? 'Gabarito não combina com as alternativas' : q.tipo === 'ME' && q.alternativas.length < 4 ? 'Confira as alternativas' : /figura|gráfico|imagem|tabela|tirinha|charge|quadrinho/i.test(q.enunciado + q.apoio) ? 'Pode depender de imagem' : '' }; }); }
  return { lerPaginas, lerQuestoes, lerGabaritos, aplicarGabarito, materiaDe };
});
