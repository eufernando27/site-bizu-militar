/* BUSCA AO VIVO EM LISTAS (29/12/2026).
   Mesmo padrão do "Pesquisar assunto" de Questões/Aulas/Editais, pra
   qualquer lista longa do site: digita e filtra na hora, sem acento e
   sem caixa, vários termos, contador de encontrados e mensagem de
   nenhum resultado. Uso:
     BizuBusca.campo({ alvo: '#id-da-lista', rotulo: 'Pesquisar concurso',
       placeholder: 'Ex.: CFO, PRF', singular: 'concurso',
       plural: 'concursos', item: '.sb-concurso' })
   - alvo: seletor do contêiner da lista.
   - item (opcional): seletor dos itens dentro do contêiner; sem ele,
     filtra os filhos diretos.
   - grupo (opcional): seletor de blocos que agrupam itens (ex.: tópicos
     por curso); grupo sem nenhum item visível some junto.
   O texto pesquisado é o textContent do item, ou o atributo
   data-busca-texto quando o item o traz (pra incluir sinônimos/códigos
   que não aparecem na tela). "PMES" acha "PM-ES" (termos colados). */
(function () {
  'use strict';

  function semAcento(v) {
    return String(v == null ? '' : v).normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function casa(texto, busca) {
    var alvo = semAcento(texto);
    var colado = alvo.replace(/[^a-z0-9]/g, '');
    return semAcento(busca).split(/[^a-z0-9]+/).filter(Boolean).every(function (t) {
      return alvo.indexOf(t) >= 0 || colado.indexOf(t) >= 0;
    });
  }

  function campo(o) {
    o = o || {};
    var rotulo = o.rotulo || 'Pesquisar';
    return '<div class="busca-lista"><label>' + esc(rotulo) +
      '<input type="search" data-busca-lista="' + esc(o.alvo || '') + '"' +
      (o.item ? ' data-busca-item="' + esc(o.item) + '"' : '') +
      (o.grupo ? ' data-busca-grupo="' + esc(o.grupo) + '"' : '') +
      ' data-busca-singular="' + esc(o.singular || 'resultado') + '"' +
      ' data-busca-plural="' + esc(o.plural || 'resultados') + '"' +
      ' placeholder="' + esc(o.placeholder || rotulo) + '" autocomplete="off"' +
      ' aria-label="' + esc(rotulo) + '"></label>' +
      '<p class="cinza peq busca-lista-conta" role="status" hidden></p>' +
      '<p class="cinza peq busca-lista-nenhum" hidden></p></div>';
  }

  function filtrar(campoEl) {
    var caixa = campoEl.closest('.busca-lista');
    var lista = document.querySelector(campoEl.getAttribute('data-busca-lista'));
    if (!caixa || !lista) return;
    var selItem = campoEl.getAttribute('data-busca-item');
    var itens = selItem ? lista.querySelectorAll(selItem) : lista.children;
    var busca = campoEl.value.trim();
    var vis = 0;
    for (var i = 0; i < itens.length; i++) {
      var item = itens[i];
      var texto = item.getAttribute && item.getAttribute('data-busca-texto');
      var ok = !busca || casa(texto || item.textContent, busca);
      item.classList.toggle('busca-oculto', !ok);
      if (ok) vis++;
    }
    var selGrupo = campoEl.getAttribute('data-busca-grupo');
    if (selGrupo) {
      var grupos = lista.querySelectorAll(selGrupo);
      for (var g = 0; g < grupos.length; g++) {
        var dentro = selItem ? grupos[g].querySelectorAll(selItem) : grupos[g].children;
        var algum = false;
        for (var j = 0; j < dentro.length; j++) {
          if (!dentro[j].classList.contains('busca-oculto')) { algum = true; break; }
        }
        grupos[g].classList.toggle('busca-oculto', !!busca && !algum);
      }
    }
    var conta = caixa.querySelector('.busca-lista-conta');
    var nenhum = caixa.querySelector('.busca-lista-nenhum');
    var singular = campoEl.getAttribute('data-busca-singular') || 'resultado';
    var plural = campoEl.getAttribute('data-busca-plural') || 'resultados';
    if (conta) {
      conta.hidden = !busca || vis === 0;
      conta.textContent = vis + ' ' + (vis === 1 ? singular + ' encontrado' : plural + ' encontrados') +
        ' para “' + busca + '”.';
    }
    if (nenhum) {
      nenhum.hidden = !busca || vis > 0;
      nenhum.textContent = 'Nenhum ' + singular + ' com esse nome. Tente outra palavra.';
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (t && t.hasAttribute && t.hasAttribute('data-busca-lista')) filtrar(t);
    });
  }

  var api = { campo: campo, casa: casa, semAcento: semAcento, _filtrar: filtrar };
  if (typeof window !== 'undefined') window.BizuBusca = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
