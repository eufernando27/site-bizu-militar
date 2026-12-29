/* BANCO DE SIMULADOS por concurso (27/12/2026).
   Catálogo dos simulados fiéis ao edital (mesma quantidade total e por
   matéria, mesmo tempo). A lista aqui é a vitrine; quem manda é o
   servidor (simulados_modelo + simulado_modelo_iniciar, migration
   migration-banco-simulados.sql): iniciar cria o cronometrado normal,
   gabarito só depois de entregar. Pra adicionar concurso novo: seed do
   modelo + questões no banco + uma entrada em MODELOS abaixo. */
(function () {
  'use strict';

  var MODELOS = [
    {
      id: 'pcmg-investigador-1',
      titulo: 'PC Minas Gerais — Investigador',
      numero: 'Simulado 1',
      situacao: 'Pré-edital',
      gratuito: true,
      quantidade: 70,
      tempo: '4h',
      banca: 'FGV (banca do último edital)',
      base: 'Estrutura do Edital nº 04/2024: 70 questões de múltipla escolha (A–E), 4 horas, nota mínima de 35/70. No último concurso, o corte real pra seguir foi 49/70 — mire acima disso.',
      vagas: 'Até 2.403 vagas de Investigador autorizadas (de 3.000 no total); edital ainda não publicado.',
      pdf: 'pdf/simulado-pcmg-investigador-1.pdf',
      distribuicao: [
        ['Língua Portuguesa', 10], ['Informática', 8],
        ['Raciocínio Lógico e Matemática', 6], ['Lei Orgânica da PCMG', 6],
        ['Direito Administrativo', 6], ['Direito Constitucional', 6],
        ['Direito Penal', 5], ['Direito Processual Penal', 5],
        ['Medicina Legal', 5], ['Criminologia', 5],
        ['Legislação Especial', 4], ['Direitos Humanos', 4]
      ]
    }
  ];

  // Busca ao vivo (busca-lista.js) sobre modelos + grade de concursos;
  // sem o script, o catálogo sai como antes, sem campo.
  function campoBusca(o) {
    return (typeof window !== 'undefined' && window.BizuBusca && window.BizuBusca.campo)
      ? window.BizuBusca.campo(o) : '';
  }

  function catalogoHTML(esc, concursos, total) {
    var h = '<div class="caixa met-bloco sb-banco">'
      + '<p class="met-etiqueta">Simulados disponíveis</p>'
      + '<h2>Prontos pra fazer ou baixar</h2>'
      + '<p class="cinza">Simulados fiéis ao edital, montados na estrutura da prova: mesma quantidade '
      + 'de questões, mesma distribuição por matéria e mesmo tempo. Relógio correndo e gabarito só no fim. '
      + 'Novos concursos entram aqui conforme são publicados — e, enquanto o seu não tem modelo pronto, '
      + 'você monta o seu na aba <b>Monte seu simulado</b>, com as matérias do seu edital.</p>'
      + campoBusca({ alvo: '#sb-lista-busca', rotulo: 'Pesquisar simulado ou concurso',
          placeholder: 'Ex.: PC MG, Investigador, PRF', singular: 'resultado',
          plural: 'resultados', item: '.sb-card, .sb-concurso',
          grupo: '.sb-grupo-busca' })
      + '<div id="sb-lista-busca"><div class="sb-grupo-busca">';
    MODELOS.forEach(function (m) {
      h += '<article class="sb-card" data-busca-texto="'
        + esc([m.titulo, m.numero, m.banca, m.situacao].join(' ')) + '">'
        + '<div class="sb-topo"><span class="sb-selo">' + esc(m.situacao) + '</span>'
        + (m.gratuito ? '<span class="sb-selo sb-gratis">Grátis</span>' : '<span class="sb-selo">Pro</span>')
        + '<span class="sb-numero">' + esc(m.numero) + '</span></div>'
        + '<h3>' + esc(m.titulo) + '</h3>'
        + '<p class="sb-meta"><b>' + m.quantidade + ' questões</b> · ' + esc(m.tempo)
        + ' · ' + esc(m.banca) + '</p>'
        + '<p class="cinza peq">' + esc(m.vagas) + '</p>'
        + '<div class="sb-dist">' + m.distribuicao.map(function (d) {
            return '<span>' + esc(d[0]) + ' <b>' + d[1] + '</b></span>';
          }).join('') + '</div>'
        + '<p class="cinza peq">' + esc(m.base) + '</p>'
        + '<div class="linha"><button type="button" class="sol" data-metodo="comecarModelo" data-v="'
        + esc(m.id) + '">Começar simulado</button>'
        + (m.pdf ? '<a class="bt" href="' + esc(m.pdf) + '" target="_blank" rel="noopener">Baixar em PDF</a>' : '')
        + '</div></article>';
    });
    h += '</div>';
    var lista = (concursos || []).filter(function (c) { return c && c.nome; });
    if (lista.length) {
      h += '<div class="sb-grupo-busca"><h3 class="sb-sub">Simulado por concurso</h3>'
        + '<p class="cinza peq">Todos os concursos do site têm simulado: toque no seu e monte '
        + 'na hora, já com as matérias do edital — treino rápido ou prova completa de até '
        + '120 questões, 5 horas e redação.</p>'
        + '<div class="sb-concursos">' + lista.map(function (c) {
            var travado = c.bloqueado && !total;
            var mats = (c.materias || []).length;
            return '<article class="sb-concurso" data-busca-texto="'
              + esc([c.nome, c.cargo || ''].join(' ')) + '"><b>' + esc(c.nome) + '</b>'
              + (c.cargo ? '<span class="cinza peq">' + esc(c.cargo) + '</span>' : '')
              + (mats ? '<span class="cinza peq">' + mats + (mats === 1 ? ' matéria do edital' : ' matérias do edital') + '</span>' : '')
              + (travado
                  ? '<a class="bt" href="#planos">🔒 Edital aberto · Pro</a>'
                  : '<button type="button" data-metodo="montarConcurso" data-v="' + esc(c.id)
                    + '">Montar simulado</button>')
              + '</article>';
          }).join('') + '</div></div>';
    }
    return h + '</div></div>';
  }

  var BizuSimuladosBanco = { MODELOS: MODELOS, catalogoHTML: catalogoHTML };
  if (typeof window !== 'undefined') window.BizuSimuladosBanco = BizuSimuladosBanco;
  if (typeof module !== 'undefined' && module.exports) module.exports = BizuSimuladosBanco;
})();
