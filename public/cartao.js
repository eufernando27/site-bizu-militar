/* PÁGINA DO CARTÃO: o formulário é do Mercado Pago; aqui só chega um código que representa o cartão. */
(async () => {
  const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), auto = q.get('modo') === 'auto', periodo = q.get('periodo') === 'anual' ? 'anual' : 'mensal';
  const reais = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), erro = t => { $('#erro').textContent = t || ''; if (t) $('#erro').scrollIntoView({ block: 'center' }); };
  let S, bricks, form;
  try { await window.BIZU_RETORNO_LOGIN; await window.BIZU_REGISTRAR_DISPOSITIVO?.(); S = await api('inicio'); } catch (e) { $('#resumo').textContent = ''; return erro(e.message); }
  if (!S.eu) return location.replace('/#entrar');
  // CPF antifraude antes do checkout (acesso direto a esta pagina tambem)
  if (window.BizuCpf && !(await window.BizuCpf.garantir({ api, eu: S.eu, motivo: 'assinar' }))) {
    return location.replace('/#pagar');
  }
  if (S.eu.renova?.situacao === 'ativa') return location.replace('/#conta');
  if (!S.pagamento.ativo) { $('#resumo').textContent = ''; return erro('O pagamento ainda não foi configurado.'); }
  const valor = S.site.precos[periodo], anual = periodo === 'anual', depois = S.eu.total && S.eu.validade > Date.now() + 864e5 ? new Date(S.eu.validade).toLocaleDateString('pt-BR') : '';
  $('#titulo').textContent = auto ? 'Renovação automática' : 'Pagar uma vez';
  $('#resumo').textContent = auto ? `${reais(valor)} por ${anual ? 'ano' : 'mês'} no cartão de crédito, até você cancelar. ${depois ? `A primeira cobrança será em ${depois}, quando termina o período que você já pagou.` : 'A primeira cobrança é feita hoje.'} Você cancela em Meu perfil, Conta.` : `${reais(valor)} em uma cobrança só, no crédito ou no débito aceito pelo Mercado Pago. Libera ${anual ? 365 : 30} dias e não renova sozinho.`;
  if (!window.MercadoPago) return erro('O formulário do Mercado Pago não carregou. Confira a internet, desligue bloqueadores de anúncio e recarregue a página.');
  bricks = new MercadoPago(S.pagamento.chave, { locale: 'pt-BR' }).bricks();

  async function mostrar() {
    form?.unmount();
    form = await bricks.create('cardPayment', 'formulario', {
      initialization: { amount: valor, payer: { email: S.eu.email } },
      customization: { paymentMethods: { minInstallments: 1, maxInstallments: 1, types: { excluded: auto ? ['debit_card', 'prepaid_card'] : [] } }, visual: { hideFormTitle: true, style: { theme: 'default', customVariables: { baseColor: '#1c1a14' } } } },
      callbacks: {
        onReady: () => {}, onError: e => { console.error(e); if (e?.type === 'critical') erro('O formulário do Mercado Pago não abriu. Recarregue a página ou use o Pix.'); },
        onSubmit: async d => {
          erro('');
          try {
            const r = await api('pagarCartao', { modo: auto ? 'auto' : 'uma', periodo, token: d.token, payment_method_id: d.payment_method_id, issuer_id: String(d.issuer_id || ''), payer: d.payer });
            if (r.situacao === 'aprovado') return location.replace('/#pago');
            if (r.situacao === 'recusado') { erro(r.motivo || 'O banco recusou o pagamento.'); return mostrar(); }
            if (r.desafio) return confirmarNoBanco(r);
            esperar(r.pedido, 'Seu pagamento está em análise. O acesso é liberado sozinho assim que for aprovado.');
          } catch (e) { erro(e.message); mostrar(); }
        },
      },
    });
  }
  async function confirmarNoBanco(r) { // confirmação de segurança pedida pelo banco (3DS)
    form.unmount(); form = null; $('#resumo').textContent = 'O banco pediu uma confirmação. Siga as instruções abaixo.';
    await bricks.create('statusScreen', 'banco', { initialization: { paymentId: r.desafio.pagamento, additionalInfo: { externalResourceURL: r.desafio.url, creq: r.desafio.creq } }, callbacks: { onReady: () => {}, onError: e => console.error(e) } });
    esperar(r.pedido);
  }
  function esperar(pedido, texto) {
    if (texto) { form?.unmount(); form = null; $('#resumo').textContent = texto; }
    let n = 0; const olhar = async () => { let r; try { r = await api('conferirPagamento', { pedido }); } catch {} if (r?.situacao === 'aprovado') return location.replace('/#pago'); if (r?.situacao === 'recusado') { document.getElementById('banco').innerHTML = ''; erro(r.motivo); $('#resumo').textContent = 'Você pode tentar de novo.'; return mostrar(); } if (++n < 150) setTimeout(olhar, 4000); };
    setTimeout(olhar, 4000);
  }
  mostrar().catch(e => { console.error(e); erro('O formulário do Mercado Pago não abriu. Recarregue a página ou use o Pix.'); });
})();
