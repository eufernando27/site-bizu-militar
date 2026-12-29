/* BANCAS ANTERIORES: seção de questões reais de provas já aplicadas.
   Só plano Pro: as questões entram no banco com premium=true e
   inedita=false, então o SERVIDOR barra free/visitante (sem alternativas,
   sem responder, sem gabarito) — aqui é só a vitrine com contagem, filtros
   por banca/ano/matéria e o atalho pro treino existente (#questoes com
   origem:'provas'). A tela é montada por telas.bancas() no app.js, que
   passa o contexto { S, esc, ic, n1, estudar, api, avisar }.

   PDFs da prova/gabarito: nenhuma URL vem no HTML nem na questão (o
   servidor as remove de fonte_prova); quem é Total/admin pede à Edge
   Function provas-anteriores (api 'bancasPdfs'), que confere o plano e
   devolve link oficial ou URL assinada de 2 min do upload do admin (com marca d'água).
   Free/visitante só vê os botões com cadeado levando aos planos.
   Prova só com PDF (sem questões, enviada pelo admin) entra como cartão
   "PDF exclusivo": a lista completa vem da RPC bancas_lista (api
   'bancasLista', só metadados); sem ela, vale S.provas (só questões). */
(function () {
  'use strict';
  let ctx = null, depsPdf = null; // api/avisar p/ clique fora da tela de bancas
  const F = { banca: '', ano: '', materia: '' }; // filtros escolhidos nesta seção
  const cachePdfs = new Map(); // chave -> {item, quando} (só Total; URL assinada expira)
  let listaCompleta = null; // RPC bancas_lista: questões + provas só com PDF

  const provas = () => listaCompleta || (ctx && ctx.S && ctx.S.provas) || [];
  const totalGeral = () => provas().reduce((s, p) => s + (p.total || 0), 0);
  const liberado = () => !!(ctx && ctx.S && ctx.S.eu && (ctx.S.eu.total || ctx.S.eu.admin));
  const somaPor = chave => {
    const m = new Map();
    for (const p of provas()) {
      const k = p[chave];
      if (k === '' || k == null) continue;
      const atual = m.get(k) || { questoes: 0, pdf: 0 };
      atual.questoes += p.total || 0;
      if (p.exclusivo) atual.pdf++;
      m.set(k, atual);
    }
    return [...m.entries()];
  };
  const opcoes = (lista, atual, vazio, esc) =>
    `<option value="">${vazio}</option>` +
    lista.map(([v, n]) => {
      const rotulo = typeof n === 'object'
        ? (n.questoes ? n.questoes : 'PDF') : n;
      return `<option value="${esc(v)}" ${String(v) === String(atual) ? 'selected' : ''}>${esc(v)} (${rotulo})</option>`;
    }).join('');

  const chaveProva = p => [p.banca, p.orgao, p.cargo, p.ano].join('|');
  // tipo/caderno/versão a partir da descrição oficial da prova, quando houver
  const tipoDe = prova => {
    const m = String(prova || '').match(/caderno\s+[\w-]+|prova\s+tipo\s+[\w-]+|tipo\s+[A-Z]\b|vers[aã]o\s+[\w-]+/i);
    return m ? m[0].replace(/^prova\s+/i, '').replace(/^caderno/i, 'Caderno').replace(/^tipo/i, 'Tipo').replace(/^vers[aã]o/i, 'Versão') : '';
  };

  /* Botões de PDF de uma prova. Liberado: pede a URL ao servidor no clique.
     Não liberado: cadeado + CTA, sem URL nenhuma no HTML. */
  function botoesPdf(p, esc, ic, comLegenda) {
    const tipo = p.tipo || tipoDe(p.prova);
    const rotulo = (base) => tipo ? `${base} — ${tipo}` : base;
    const temProva = p.temProva !== false, temGabarito = p.temGabarito !== false;
    if (!temProva && !temGabarito) return '';
    if (!liberado()) {
      return `<div class="linha" style="flex-wrap:wrap">
        ${temProva ? `<a class="bt mini" href="#planos">${ic('cadeado', 14)}Baixar prova (PDF) · Pro</a>` : ''}
        ${temGabarito ? `<a class="bt mini" href="#planos">${ic('cadeado', 14)}Baixar gabarito (PDF) · Pro</a>` : ''}
      </div>`;
    }
    const dados = `data-banca="${esc(p.banca)}" data-orgao="${esc(p.orgao)}" data-cargo="${esc(p.cargo)}" data-ano="${esc(p.ano)}"`;
    return `<div class="linha" style="flex-wrap:wrap">
      ${temProva ? `<button class="mini" data-bancas-pdf="prova" ${dados}>${esc(rotulo('Baixar prova (PDF)'))}</button>` : ''}
      ${temGabarito ? `<button class="mini" data-bancas-pdf="gabarito" ${dados}>${esc(rotulo('Baixar gabarito (PDF)'))}</button>` : ''}
    </div>`;
  }

  /* Botões na tela da questão (app.js chama com o contexto da questão). */
  function botoesQuestao(q, c) {
    if (!q || !q.fonte_prova) return '';
    const p = {
      banca: q.fonte_prova.banca || q.banca, orgao: q.fonte_prova.orgao || q.orgao,
      cargo: q.fonte_prova.cargo || q.cargo, ano: q.fonte_prova.ano || q.ano,
      prova: q.fonte_prova.prova || '',
    };
    const antes = ctx;
    ctx = c; // liberado() lê ctx.S
    if (c.api) depsPdf = { api: c.api, avisar: c.avisar, garantirCpf: c.garantirCpf };
    try {
      return `<div style="margin-top:8px">${botoesPdf(p, c.esc, c.ic, false)}</div>`;
    } finally { ctx = antes; }
  }

  /* Busca as URLs no servidor (só Total/admin passa) e abre o PDF em nova
     aba. A aba abre já no clique para o navegador não bloquear o pop-up. */
  async function baixar(filtro, tipo, deps) {
    const api = (deps && deps.api) || (ctx && ctx.api) || (depsPdf && depsPdf.api);
    const avisar = (deps && deps.avisar) || (ctx && ctx.avisar) || (depsPdf && depsPdf.avisar) || (() => {});
    const garantirCpf = (deps && deps.garantirCpf) || (ctx && ctx.garantirCpf) || (depsPdf && depsPdf.garantirCpf);
    // CPF na 1a vez que baixar (marca d'agua nome+CPF+data no servidor)
    if (garantirCpf && !(await garantirCpf('baixar'))) return;
    const aba = window.open('', '_blank');
    try {
      const chave = chaveProva(filtro);
      let guardado = cachePdfs.get(chave);
      let item = guardado && Date.now() - guardado.quando < 90e3 ? guardado.item : null;
      if (!item) {
        const lista = await api('bancasPdfs', filtro);
        for (const it of (lista || []).slice(0, 1)) cachePdfs.set(chaveProva(it), { item: it, quando: Date.now() });
        item = (lista || [])[0];
      }
      const url = item && (tipo === 'gabarito' ? item.url_gabarito : item.url);
      if (!url || !/^https:\/\//.test(url)) throw new Error('PDF não encontrado para esta prova.');
      if (aba) { aba.opener = null; aba.location = url; }
      else window.open(url, '_blank', 'noopener');
    } catch (e) {
      if (aba) aba.close();
      avisar(e.message || 'Não foi possível abrir o PDF.');
    }
  }

  /* Sem pré-carga de PDFs: a legenda de tipo/caderno vem só do metadado
     de bancas_lista (p.tipo/p.prova); a URL só é pedida no clique, para
     UMA prova, e vale 2 minutos. */

  // Busca ao vivo (busca-lista.js) por banca/órgão/cargo/ano, nas duas
  // visões (free e Pro); sem o script, a tela sai como antes, sem campo.
  const campoBusca = o => (typeof window !== 'undefined' && window.BizuBusca && window.BizuBusca.campo)
    ? window.BizuBusca.campo(o) : '';
  const buscaProvas = () => campoBusca({ alvo: '#ba-lista-provas', rotulo: 'Pesquisar prova',
    placeholder: 'Ex.: Cebraspe, PM-ES, 2024', singular: 'prova', plural: 'provas',
    item: '.ba-cartao' });

  function html() {
    const { S, esc, ic, n1 } = ctx;
    const total = totalGeral();
    const bancas = somaPor('banca').sort((a, b) => b[1].questoes - a[1].questoes);
    const anos = somaPor('ano').sort((a, b) => b[0] - a[0]);
    const materias = Object.keys(S.materias || {}).sort().map(m => [m, S.materias[m].questoes]);
    const cabeca = `<section class="faixa amarela"><div class="pilha"><h1>Bancas anteriores</h1><p>Questões reais de provas já aplicadas — Cebraspe, FGV, Vunesp, FCC e outras — com gabarito oficial comentado. ${total ? `<b>${n1(total, 'questão', 'questões')}</b> de ${n1(provas().length, 'prova', 'provas')}.` : ''}</p></div></section>`;

    if (!provas().length) {
      return cabeca + `<section class="faixa"><div class="vazio"><h3>As provas anteriores estão chegando</h3><p class="cinza">Estamos cadastrando questões reais com gabarito oficial. Enquanto isso, treine pelas questões inéditas.</p><a class="bt sol" href="#questoes">Ver questões</a></div></section>`;
    }

    const cartoes = provas().map(p => `<article class="cartao ba-cartao" data-busca-texto="${esc([p.banca, p.orgao, p.cargo, p.ano, p.tipo || tipoDe(p.prova), p.exclusivo ? 'PDF exclusivo' : ''].filter(Boolean).join(' '))}"><div class="miolo"><span class="selo">${esc(p.banca)} · ${esc(p.ano)}</span>${p.exclusivo ? `<span class="selo preto">PDF exclusivo</span>` : ''}<h3>${esc(p.orgao)}</h3><span class="cinza">${esc(p.cargo)}</span><span class="peq cinza">${p.exclusivo
      ? 'Prova e gabarito em PDF, só no plano Pro'
      : `${n1(p.total, 'questão', 'questões')} · gabarito oficial`}</span>${liberado() && !p.exclusivo
      ? `<button class="sol" data-bancas="prova" data-orgao="${esc(p.orgao)}" data-cargo="${esc(p.cargo)}" data-banca="${esc(p.banca)}" data-ano="${esc(p.ano)}">Resolver prova</button>`
      : liberado() ? '' : `<span class="selo">${ic('cadeado', 14)}Plano Pro</span>`}${botoesPdf(p, esc, ic, true)}</div></article>`).join('');

    if (!liberado()) {
      // vitrine: contagem + quais provas existem + CTA; nada de enunciado/alternativa
      return cabeca + `<section class="faixa">
        <div class="aviso-plano">${ic('cadeado')}<span>As questões de bancas anteriores são exclusivas do <b>plano Pro</b>. ${S.eu ? 'Assine para resolver todas, sem limite por dia.' : 'Crie a conta grátis para conhecer o site e assine o Pro para liberar esta seção.'}</span><a class="bt sol" href="#planos">Conhecer o plano Pro</a></div>
        ${buscaProvas()}
        <div class="cartoes" id="ba-lista-provas">${cartoes}</div>
        <p class="cinza" style="margin-top:18px">No gratuito você continua com as questões inéditas comentadas todos os dias. <a href="#questoes">Treinar agora</a></p>
      </section>`;
    }

    return cabeca + `<section class="faixa">
      <form class="barra-filtro" data-bancas-form style="grid-template-columns:1fr 1fr 1.4fr auto;margin-bottom:22px">
        <label>Banca<select id="ba-banca" data-bancas-filtro="banca">${opcoes(bancas, F.banca, 'Todas', esc)}</select></label>
        <label>Ano<select id="ba-ano" data-bancas-filtro="ano">${opcoes(anos, F.ano, 'Todos', esc)}</select></label>
        <label>Matéria<select id="ba-materia" data-bancas-filtro="materia">${opcoes(materias, F.materia, 'Todas', esc)}</select></label>
        <button class="sol" type="submit">Treinar</button>
      </form>
      ${buscaProvas()}
      <div class="cartoes" id="ba-lista-provas">${cartoes}</div>
    </section>`;
  }

  /* Lista completa (com provas só de PDF) vem da RPC bancas_lista; a tela
     abre com S.provas e repinta quando a lista chega. Sem a RPC (migration
     não rodada), fica como estava. */
  async function carregarLista() {
    if (!ctx.api) return;
    try {
      const lista = await ctx.api('bancasLista', {});
      if (!Array.isArray(lista)) return;
      listaCompleta = lista;
      const raiz = document.querySelector('#bancas-raiz');
      if (raiz) {
        // não perder o termo já digitado na busca ao repintar
        const antes = raiz.querySelector('[data-busca-lista="#ba-lista-provas"]');
        const termo = antes ? antes.value : '';
        const focado = antes && document.activeElement === antes;
        raiz.innerHTML = html();
        if (termo) {
          const depois = raiz.querySelector('[data-busca-lista="#ba-lista-provas"]');
          if (depois) {
            depois.value = termo;
            depois.dispatchEvent(new Event('input', { bubbles: true }));
            if (focado) depois.focus();
          }
        }
      }
    } catch { /* mantém S.provas */ }
  }

  function tela(contexto) {
    ctx = contexto;
    if (contexto.api) depsPdf = { api: contexto.api, avisar: contexto.avisar, garantirCpf: contexto.garantirCpf };
    const saida = `<div id="bancas-raiz">${html()}</div>`;
    setTimeout(carregarLista, 0);
    return saida;
  }

  // eventos próprios (data-bancas*), sem depender dos cliques do app.js
  if (typeof document !== 'undefined') {
  document.addEventListener('change', e => {
    const s = e.target.closest && e.target.closest('[data-bancas-filtro]');
    if (s) F[s.dataset.bancasFiltro] = s.value;
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest && e.target.closest('[data-bancas-form]');
    if (!f || !ctx) return;
    e.preventDefault();
    ctx.estudar({ origem: 'provas', banca: F.banca, ano: F.ano, materia: F.materia });
  });
  document.addEventListener('click', e => {
    const pdf = e.target.closest && e.target.closest('[data-bancas-pdf]');
    if (pdf) {
      baixar({
        banca: pdf.dataset.banca, orgao: pdf.dataset.orgao,
        cargo: pdf.dataset.cargo, ano: Number(pdf.dataset.ano) || null,
      }, pdf.dataset.bancasPdf);
      return;
    }
    const b = e.target.closest && e.target.closest('[data-bancas="prova"]');
    if (!b || !ctx) return;
    ctx.estudar({ origem: 'provas', orgao: b.dataset.orgao, cargo: b.dataset.cargo, banca: b.dataset.banca, ano: b.dataset.ano });
  });
  }

  const BizuBancas = { tela, botoesQuestao, baixar, _filtros: F, _total: totalGeral, _liberado: liberado, _tipoDe: tipoDe, _provas: provas, _definirLista: l => { listaCompleta = l; } };
  if (typeof window !== 'undefined') window.BizuBancas = BizuBancas;
  if (typeof module !== 'undefined' && module.exports) module.exports = BizuBancas;
})();
