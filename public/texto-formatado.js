/* Formatação simples e segura de texto de aluno (comentários da questão
   e fórum). Nada de HTML livre: o texto é escapado primeiro e só três
   marcações viram HTML — **negrito**, *itálico*, ==grifo== — mais lista
   com "- " no começo da linha e quebra de linha normal. Qualquer outra
   coisa (<script>, link, imagem) aparece como texto puro. */
(function () {
  'use strict';
  var escPadrao = function (v) {
    return String(v == null ? '' : v).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  function inline(t) { // t já escapado
    return t
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/==([^=]+)==/g, '<mark class="fmt-grifo">$1</mark>')
      .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<i>$2</i>');
  }

  // Texto -> HTML seguro (parágrafos, listas e marcações acima).
  function html(texto, esc) {
    var e = esc || escPadrao;
    var linhas = String(texto == null ? '' : texto).replace(/\r\n?/g, '\n').split('\n');
    var out = [], lista = null, para = [];
    function fechaPara() {
      if (para.length) { out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; }
    }
    function fechaLista() {
      if (lista) { out.push('<ul class="fmt-lista">' + lista.join('') + '</ul>'); lista = null; }
    }
    linhas.forEach(function (linha) {
      var item = linha.match(/^\s*[-•]\s+(.*)$/);
      if (item) {
        fechaPara();
        (lista = lista || []).push('<li>' + inline(e(item[1])) + '</li>');
      } else if (!linha.trim()) {
        fechaPara(); fechaLista();
      } else {
        fechaLista();
        para.push(e(linha));
      }
    });
    fechaPara(); fechaLista();
    return out.join('') || '<p></p>';
  }

  // Texto puro pra prévia (sem as marcações).
  function plano(texto) {
    return String(texto == null ? '' : texto)
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/==([^=]+)==/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/^\s*[-•]\s+/gm, '• ');
  }

  // Editor: barra singela + textarea. Os botões mexem na seleção.
  function editor(o) {
    o = o || {};
    var esc = o.esc || escPadrao;
    var bt = function (fmt, rotulo, titulo) {
      return '<button type="button" class="fmt-bt" data-fmt="' + fmt +
        '" title="' + esc(titulo) + '" aria-label="' + esc(titulo) + '">' + rotulo + '</button>';
    };
    return '<div class="fmt-editor">' +
      '<div class="fmt-barra" role="toolbar" aria-label="Formatar texto">' +
      bt('negrito', '<b>B</b>', 'Negrito') +
      bt('italico', '<i>I</i>', 'Itálico') +
      bt('grifo', '<mark class="fmt-grifo">grifo</mark>', 'Grifar') +
      bt('lista', '• Lista', 'Lista (um item por linha)') +
      bt('linha', '↵ Linha', 'Quebrar linha') +
      '</div>' +
      '<textarea name="' + esc(o.name || 'texto') + '"' +
      (o.id ? ' id="' + esc(o.id) + '"' : '') +
      ' maxlength="' + (Number(o.maxlength) || 2000) + '"' +
      (o.required ? ' required' : '') +
      (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') +
      '></textarea></div>';
  }

  function envolver(ta, antes, depois, exemplo) {
    var i = ta.selectionStart, f = ta.selectionEnd;
    var sel = ta.value.slice(i, f) || exemplo;
    ta.setRangeText(antes + sel + depois, i, f, 'end');
    ta.focus();
    ta.setSelectionRange(i + antes.length, i + antes.length + sel.length);
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-fmt]');
    if (!b) return;
    var caixa = b.closest('.fmt-editor');
    var ta = caixa && caixa.querySelector('textarea');
    if (!ta) return;
    ev.preventDefault();
    var fmt = b.getAttribute('data-fmt');
    if (fmt === 'negrito') envolver(ta, '**', '**', 'texto em negrito');
    else if (fmt === 'italico') envolver(ta, '*', '*', 'texto em itálico');
    else if (fmt === 'grifo') envolver(ta, '==', '==', 'trecho importante');
    else if (fmt === 'linha') {
      ta.setRangeText('\n', ta.selectionStart, ta.selectionEnd, 'end');
      ta.focus();
    } else if (fmt === 'lista') {
      var i = ta.selectionStart, f = ta.selectionEnd;
      var sel = ta.value.slice(i, f);
      var novo = sel
        ? sel.split('\n').map(function (l) {
            return /^\s*[-•]\s+/.test(l) ? l.replace(/^\s*[-•]\s+/, '') : '- ' + l;
          }).join('\n')
        : '- item da lista';
      var antes = i > 0 && ta.value[i - 1] !== '\n' ? '\n' : '';
      ta.setRangeText(antes + novo, i, f, 'end');
      ta.focus();
      ta.setSelectionRange(i + antes.length, i + antes.length + novo.length);
    }
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });

  window.BizuTexto = { html: html, plano: plano, editor: editor };
})();
