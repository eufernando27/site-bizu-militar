/* BANCAS ANTERIORES: seção de questões reais de provas já aplicadas.
   Só plano Total: as questões entram no banco com premium=true e
   inedita=false, então o SERVIDOR barra free/visitante (sem alternativas,
   sem responder, sem gabarito) — aqui é só a vitrine com contagem, filtros
   por banca/ano/matéria e o atalho pro treino existente (#questoes com
   origem:'provas'). A tela é montada por telas.bancas() no app.js, que
   passa o contexto { S, esc, ic, n1, estudar }. */
(function () {
  'use strict';
  let ctx = null;
  const F = { banca: '', ano: '', materia: '' }; // filtros escolhidos nesta seção

  const provas = () => (ctx && ctx.S && ctx.S.provas) || [];
  const totalGeral = () => provas().reduce((s, p) => s + (p.total || 0), 0);
  const liberado = () => !!(ctx && ctx.S && ctx.S.eu && (ctx.S.eu.total || ctx.S.eu.admin));
  const somaPor = chave => {
    const m = new Map();
    for (const p of provas()) {
      const k = p[chave];
      if (k === '' || k == null) continue;
      m.set(k, (m.get(k) || 0) + (p.total || 0));
    }
    return [...m.entries()];
  };
  const opcoes = (lista, atual, vazio, esc) =>
    `<option value="">${vazio}</option>` +
    lista.map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(atual) ? 'selected' : ''}>${esc(v)} (${n})</option>`).join('');

  function html() {
    const { S, esc, ic, n1 } = ctx;
    const total = totalGeral();
    const bancas = somaPor('banca').sort((a, b) => b[1] - a[1]);
    const anos = somaPor('ano').sort((a, b) => b[0] - a[0]);
    const materias = Object.keys(S.materias || {}).sort().map(m => [m, S.materias[m].questoes]);
    const cabeca = `<section class="faixa amarela"><div class="pilha"><h1>Bancas anteriores</h1><p>Questões reais de provas já aplicadas — Cebraspe, FGV, Vunesp, FCC e outras — com gabarito oficial comentado. ${total ? `<b>${n1(total, 'questão', 'questões')}</b> de ${n1(provas().length, 'prova', 'provas')}.` : ''}</p></div></section>`;

    if (!total) {
      return cabeca + `<section class="faixa"><div class="vazio"><h3>As provas anteriores estão chegando</h3><p class="cinza">Estamos cadastrando questões reais com gabarito oficial. Enquanto isso, treine pelas questões inéditas.</p><a class="bt sol" href="#questoes">Ver questões</a></div></section>`;
    }

    const cartoes = provas().map(p => `<article class="cartao"><div class="miolo"><span class="selo">${esc(p.banca)} · ${esc(p.ano)}</span><h3>${esc(p.orgao)}</h3><span class="cinza">${esc(p.cargo)}</span><span class="peq cinza">${n1(p.total, 'questão', 'questões')} · gabarito oficial</span>${liberado()
      ? `<button class="sol" data-bancas="prova" data-orgao="${esc(p.orgao)}" data-cargo="${esc(p.cargo)}" data-banca="${esc(p.banca)}" data-ano="${esc(p.ano)}">Resolver prova</button>`
      : `<span class="selo">${ic('cadeado', 14)}Plano Total</span>`}</div></article>`).join('');

    if (!liberado()) {
      // vitrine: contagem + quais provas existem + CTA; nada de enunciado/alternativa
      return cabeca + `<section class="faixa">
        <div class="aviso-plano">${ic('cadeado')}<span>As questões de bancas anteriores são exclusivas do <b>plano Total</b>. ${S.eu ? 'Assine para resolver todas, sem limite por dia.' : 'Crie a conta grátis para conhecer o site e assine o Total para liberar esta seção.'}</span><a class="bt sol" href="#planos">Conhecer o plano Total</a></div>
        <div class="cartoes">${cartoes}</div>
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
      <div class="cartoes">${cartoes}</div>
    </section>`;
  }

  function tela(contexto) {
    ctx = contexto;
    return html();
  }

  // eventos próprios (data-bancas*), sem depender dos cliques do app.js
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
    const b = e.target.closest && e.target.closest('[data-bancas="prova"]');
    if (!b || !ctx) return;
    ctx.estudar({ origem: 'provas', orgao: b.dataset.orgao, cargo: b.dataset.cargo, banca: b.dataset.banca, ano: b.dataset.ano });
  });

  window.BizuBancas = { tela, _filtros: F, _total: totalGeral, _liberado: liberado };
})();
