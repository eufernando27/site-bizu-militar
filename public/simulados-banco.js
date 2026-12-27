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

  function catalogoHTML(esc) {
    var h = '<div class="caixa met-bloco sb-banco">'
      + '<p class="met-etiqueta">Banco de simulados</p>'
      + '<h2>Simulados por concurso</h2>'
      + '<p class="cinza">Prova montada na estrutura do edital: mesma quantidade de questões, '
      + 'mesma distribuição por matéria e mesmo tempo. Relógio correndo e gabarito só no fim.</p>';
    MODELOS.forEach(function (m) {
      h += '<article class="sb-card">'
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
    return h + '</div>';
  }

  window.BizuSimuladosBanco = { MODELOS: MODELOS, catalogoHTML: catalogoHTML };
})();
