/* CPF ANTIFRAUDE: pede o CPF na primeira vez que baixar algo ou ao
   assinar o Pro (nunca no cadastro). O CPF vai impresso na marca
   d'agua dos arquivos baixados (nome + CPF + data), contra copia e
   revenda. No servidor fica so os digitos (perfis.cpf); na tela so
   aparece mascarado (***.***.***-NN). A validacao de verdade e do
   servidor (cpf_definir); aqui valida antes pra dar retorno rapido.
   Uso: BizuCpf.garantir({ api, eu, motivo }) -> Promise<boolean>
   (true = pode baixar/assinar; false = aluno cancelou). */
(function () {
  'use strict';

  function digitos(v) { return String(v || '').replace(/\D/g, '').slice(0, 11); }

  function valido(v) {
    var c = digitos(v);
    if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
    var s = 0, i, d;
    for (i = 0; i < 9; i++) s += (+c[i]) * (10 - i);
    d = (s * 10) % 11; if (d === 10) d = 0;
    if (d !== +c[9]) return false;
    s = 0;
    for (i = 0; i < 10; i++) s += (+c[i]) * (11 - i);
    d = (s * 10) % 11; if (d === 10) d = 0;
    return d === +c[10];
  }

  function formatar(v) {
    var c = digitos(v);
    return c.length === 11
      ? c.slice(0, 3) + '.' + c.slice(3, 6) + '.' + c.slice(6, 9) + '-' + c.slice(9)
      : c;
  }

  var MOTIVOS = {
    baixar: 'Pra baixar este arquivo, informe seu CPF uma única vez.',
    assinar: 'Pra assinar o Pro, informe seu CPF uma única vez.',
    conta: 'Informe seu CPF uma única vez.'
  };

  var aberto = null; // Promise do modal aberto (nao abre dois)

  function garantir(ctx) {
    var eu = ctx && ctx.eu;
    if (!eu || eu.admin || eu.temCpf) return Promise.resolve(true);
    if (aberto) return aberto;
    aberto = new Promise(function (resolver) {
      var fundo = document.createElement('div');
      fundo.className = 'cpf-fundo';
      fundo.innerHTML =
        '<div class="cpf-caixa" role="dialog" aria-modal="true" aria-labelledby="cpf-titulo">' +
        '<h2 id="cpf-titulo">Seu CPF, pra proteger o material 💀</h2>' +
        '<p>' + (MOTIVOS[ctx.motivo] || MOTIVOS.baixar) + '</p>' +
        '<p class="cpf-peq">Ele vai <b>impresso na marca d\'água</b> dos arquivos que ' +
        'você baixar (nome + CPF + data), pra ninguém copiar e revender o material. ' +
        'Fica guardado só no servidor, nunca aparece pra outros alunos e na sua ' +
        'conta só mostra mascarado. <a href="privacidade.html" target="_blank" ' +
        'rel="noopener">Como usamos (LGPD)</a></p>' +
        '<form class="cpf-form">' +
        '<label>CPF<input name="cpf" inputmode="numeric" autocomplete="off" ' +
        'placeholder="000.000.000-00" maxlength="14" required></label>' +
        '<p class="cpf-erro" role="alert"></p>' +
        '<div class="cpf-botoes">' +
        '<button type="button" class="cpf-cancelar">Agora não</button>' +
        '<button type="submit" class="cpf-salvar">Salvar e continuar</button>' +
        '</div></form></div>';
      document.body.appendChild(fundo);
      var input = fundo.querySelector('input[name=cpf]');
      var erro = fundo.querySelector('.cpf-erro');
      var salvar = fundo.querySelector('.cpf-salvar');
      setTimeout(function () { input.focus(); }, 50);

      function fechar(ok) {
        fundo.remove();
        document.removeEventListener('keydown', tecla, true);
        aberto = null;
        resolver(ok);
      }
      function tecla(e) { if (e.key === 'Escape') fechar(false); }
      document.addEventListener('keydown', tecla, true);
      fundo.addEventListener('click', function (e) {
        if (e.target === fundo) fechar(false);
      });
      fundo.querySelector('.cpf-cancelar').addEventListener('click', function () {
        fechar(false);
      });
      input.addEventListener('input', function () {
        var c = digitos(input.value);
        input.value = c.length > 9 ? formatar(c)
          : c.length > 6 ? c.slice(0, 3) + '.' + c.slice(3, 6) + '.' + c.slice(6)
          : c.length > 3 ? c.slice(0, 3) + '.' + c.slice(3) : c;
        erro.textContent = '';
      });
      fundo.querySelector('form').addEventListener('submit', function (e) {
        e.preventDefault();
        if (!valido(input.value)) {
          erro.textContent = 'Confira o CPF: os números não fecham. Digite os 11 dígitos do seu CPF.';
          input.focus();
          return;
        }
        salvar.disabled = true;
        salvar.textContent = 'Salvando…';
        ctx.api('cpfDefinir', { cpf: digitos(input.value) }).then(function (r) {
          eu.temCpf = true;
          eu.cpfMascarado = (r && r.cpfMascarado) || eu.cpfMascarado;
          fechar(true);
        }).catch(function (err) {
          salvar.disabled = false;
          salvar.textContent = 'Salvar e continuar';
          erro.textContent = (err && err.message) || 'Não deu pra salvar. Tente de novo.';
        });
      });
    });
    return aberto;
  }

  /* Bloco em Minha conta: mascarado, ou botao pra informar. */
  function blocoContaHTML(eu) {
    if (!eu || eu.admin) return '';
    if (eu.temCpf) {
      return '<div><b>CPF</b> ' + String(eu.cpfMascarado || '***.***.***-**') +
        '<br><span class="cinza">Impresso na marca d\'água dos arquivos que você ' +
        'baixa. Pra corrigir, fale com o suporte.</span></div>';
    }
    return '<div><b>CPF</b> ainda não informado<br>' +
      '<span class="cinza">Pedimos só na primeira vez que baixar algo ou ao ' +
      'assinar o Pro — vai na marca d\'água contra cópia e revenda.</span><br>' +
      '<button class="mini" data-c="informarCpf" style="margin-top:8px">' +
      'Informar meu CPF</button></div>';
  }

  if (typeof document !== 'undefined' && !document.getElementById('cpf-estilo')) {
    var st = document.createElement('style');
    st.id = 'cpf-estilo';
    st.textContent =
      '.cpf-fundo{position:fixed;inset:0;background:rgba(10,10,12,.72);' +
      'display:grid;place-items:center;z-index:9999;padding:18px}' +
      '.cpf-caixa{background:#fff;color:#1c1a14;max-width:440px;width:100%;' +
      'border-radius:18px;padding:26px;border-top:6px solid #ffd60a;' +
      'box-shadow:0 24px 60px rgba(0,0,0,.45)}' +
      '.cpf-caixa h2{margin:0 0 10px;font-size:22px}' +
      '.cpf-caixa p{margin:0 0 12px;line-height:1.55}' +
      '.cpf-peq{font-size:14px;color:#55534a}' +
      '.cpf-form label{display:grid;gap:6px;font-weight:700}' +
      '.cpf-form input{font-size:20px;letter-spacing:.04em;padding:12px 14px;' +
      'border:2px solid #1c1a14;border-radius:12px;width:100%;box-sizing:border-box}' +
      '.cpf-erro{color:#b3261e;min-height:20px;font-size:14px;margin:8px 0 0}' +
      '.cpf-botoes{display:flex;gap:10px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}' +
      '.cpf-botoes button{min-height:46px;padding:10px 18px;border-radius:12px;' +
      'font-weight:800;cursor:pointer;border:2px solid #1c1a14}' +
      '.cpf-cancelar{background:#fff;color:#1c1a14}' +
      '.cpf-salvar{background:#ffd60a;color:#1c1a14}' +
      '.cpf-salvar:disabled{opacity:.6;cursor:wait}';
    document.head.appendChild(st);
  }

  var apiPublica = {
    garantir: garantir, valido: valido, formatar: formatar,
    digitos: digitos, blocoContaHTML: blocoContaHTML
  };
  if (typeof window !== 'undefined') window.BizuCpf = apiPublica;
  if (typeof module !== 'undefined' && module.exports) module.exports = apiPublica;
})();
