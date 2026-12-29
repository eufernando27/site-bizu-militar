/* Formatação simples e segura de texto de aluno (comentários da questão
   e fórum) e do artigo de notícia. Nada de HTML livre: o texto é
   escapado primeiro e só as marcações viram HTML — **negrito**,
   *itálico*, ==grifo==, lista com "- " e, no artigo, subtítulo "## "
   e foto em linha própria ![legenda](https://… ou foto:N, N apontando
   pra lista de fotos enviadas). Qualquer outra coisa (<script>, HTML
   digitado) aparece como texto puro. */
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

  var FOTO_RE = /^\s*!\[([^\]]*)\]\((https:\/\/[^\s)]+|foto:(\d+))\)\s*$/;

  // Texto -> HTML seguro (parágrafos, listas e marcações acima).
  // opts.artigo liga subtítulo "## " e foto ![legenda](…); opts.fotos é
  // a lista de data URLs que "foto:N" referencia (1-based).
  function html(texto, esc, opts) {
    var e = esc || escPadrao;
    opts = opts || {};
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
      var foto = opts.artigo && linha.match(FOTO_RE);
      var sub = opts.artigo && linha.match(/^##\s+(.*)$/);
      if (foto) {
        fechaPara(); fechaLista();
        var src = foto[3] ? String((opts.fotos || [])[Number(foto[3]) - 1] || '') : foto[2];
        if (/^https:\/\/[^\s"'<>]+$/.test(src) ||
            /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) {
          out.push('<figure class="artigo-foto"><img src="' + e(src) + '" alt="' +
            e(foto[1]) + '" loading="lazy">' +
            (foto[1].trim() ? '<figcaption>' + inline(e(foto[1])) + '</figcaption>' : '') +
            '</figure>');
        } else if (foto[1].trim()) {
          out.push('<p>' + inline(e(foto[1])) + '</p>');
        }
      } else if (sub) {
        fechaPara(); fechaLista();
        out.push('<h2>' + inline(e(sub[1])) + '</h2>');
      } else if (item) {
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

  // Artigo de notícia: html() com subtítulo e foto no meio do texto.
  function artigo(texto, o) {
    o = o || {};
    return html(texto, o.esc, { artigo: true, fotos: o.fotos });
  }

  // Texto puro pra prévia (sem as marcações).
  function plano(texto) {
    return String(texto == null ? '' : texto)
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/==([^=]+)==/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/^\s*[-•]\s+/gm, '• ')
      .replace(/^##\s+/gm, '')
      .replace(/^\s*!\[([^\]]*)\]\([^)]*\)\s*$/gm, '$1');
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
      (o.subtitulo ? bt('subtitulo', 'Subtítulo', 'Subtítulo (linha começando com ##)') : '') +
      (o.foto ? bt('foto', '🖼 Foto', 'Inserir foto no meio do texto') : '') +
      '</div>' +
      '<textarea name="' + esc(o.name || 'texto') + '"' +
      (o.id ? ' id="' + esc(o.id) + '"' : '') +
      ' maxlength="' + (Number(o.maxlength) || 2000) + '"' +
      (o.required ? ' required' : '') +
      (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') +
      (o.rows ? ' rows="' + (Number(o.rows) || 4) + '"' : '') +
      '>' + esc(o.valor || '') + '</textarea></div>';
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
    else if (fmt === 'foto') {
      // quem tem o formulário (painel de notícias) abre os controles de foto
      document.dispatchEvent(new CustomEvent('bizu-foto-texto', { detail: { textarea: ta } }));
      return;
    } else if (fmt === 'subtitulo') {
      var i2 = ta.selectionStart, f2 = ta.selectionEnd;
      var sel2 = ta.value.slice(i2, f2) || 'Subtítulo';
      var antes2 = i2 > 0 && ta.value[i2 - 1] !== '\n' ? '\n\n' : '';
      ta.setRangeText(antes2 + '## ' + sel2 + '\n\n', i2, f2, 'end');
      ta.focus();
      ta.setSelectionRange(i2 + antes2.length + 3, i2 + antes2.length + 3 + sel2.length);
    } else if (fmt === 'linha') {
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

  window.BizuTexto = { html: html, artigo: artigo, plano: plano, editor: editor };
})();
