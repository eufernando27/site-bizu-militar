/* TELAS DO SITE. Cada tela é uma função em `telas`; cada botão chama uma função em `cliques`. */
{
const $ = (s, e = document) => e.querySelector(s), tela = $('#tela');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pc = (a, b) => b ? Math.round(a / b * 100) : 0, LETRAS = 'ABCDEFGHIJ';
const n1 = (n, s, p) => `${n.toLocaleString('pt-BR')} ${n === 1 ? s : p}`;
const reais = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const data = d => d ? d.split('-').reverse().join('/') : 'a definir', quando = t => new Date(t).toLocaleDateString('pt-BR');
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const D = { pix: 'M12 3l9 9-9 9-9-9zM12 8l4 4-4 4-4-4z', cartao: 'M3 6h18v12H3zM3 10h18M7 15h4', renova: 'M20 12a8 8 0 01-14.5 4.6M4 12a8 8 0 0114.5-4.6M19 3v5h-5M5 21v-5h5', relogio: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2', certo: 'M4 12l6 6L20 6', x: 'M6 6l12 12M18 6L6 18', casa: 'M3 11l9-8 9 8M5 10v10h14V10', lista: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01', toca: 'M7 4l13 8-13 8z', edital: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', painel: 'M4 20V10M10 20V4M16 20v-7M21 20H3', cadeado: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4', marca: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z', tesoura: 'M6 8a2 2 0 100-4 2 2 0 000 4zM6 20a2 2 0 100-4 2 2 0 000 4zM8 7l12 11M8 17L20 6', filtro: 'M3 5h18M6 12h12M10 19h4', gosta: 'M12 20S4 14.5 4 9a4 4 0 018-1 4 4 0 018 1c0 5.500-8 11-8 11z', antes: 'M15 5l-7 7 7 7', depois: 'M9 5l7 7-7 7', menu: 'M4 6h16M4 12h16M4 18h16', jornal: 'M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2M8 9h5M8 13h5', estrela: 'M12 3l2.700 5.800 6.300.800-4.600 4.300 1.200 6.200-5.600-3.100-5.600 3.100 1.200-6.200L3 9.600l6.300-.800z', pessoa: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0', lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13a1 1 0 001 1h8a1 1 0 001-1l1-13M10 11v6M14 11v6', mapa: 'M4 4h6v6H4zM14 14h6v6h-6zM10 7h5a2 2 0 012 2v5M7 10v5a2 2 0 002 2h5', trilha: 'M5 20c6 0 2-6 7-8s4-4 7-8M5 20a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM19 4a1.5 1.5 0 100 3 1.5 1.5 0 000-3z', forum: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5' };
const ic = (n, t = 20, cheio) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="${cheio ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${D[n]}"/></svg>`;
let S = null, vez = 0;                                   // S = dados gerais do site
const temPro = () => !!(S?.eu && (S.eu.total || S.eu.admin)); // Pro ou admin: nada de upsell
// Busca ao vivo (busca-lista.js) só em lista longa, pra não inchar a tela.
const buscaLista = (mostra, o) => mostra && window.BizuBusca ? BizuBusca.campo(o) : '';
// CPF antifraude: modal na 1a vez que baixar ou ao assinar (cpf.js)
const garantirCpf = motivo => window.BizuCpf
  ? window.BizuCpf.garantir({ api, eu: S?.eu, motivo })
  : Promise.resolve(true);
let F = {}, ids = [], pos = 0, Q = null, pediu = false;  // filtros e questão aberta
let pularFeitas = true, feitasPos = new Set(), avisoPulo = '';  // abrir na 1ª não respondida (servidor manda primeiraNova/feitas)
let CAV = null;  // pedido em montagem no Assistente Caveira
let tipoAula = '', buscaAula = '', abaEdital = 'abertos', grupoEdital = '', buscaEdital = '', abaAdmin = 'visao', ADM = null, editando = null, PV = {}, periodo = 'mensal', mostrarRecentesVisitas = 10;
const avisar = m => { const a = $('#aviso'); a.textContent = m; clearTimeout(avisar.t); avisar.t = setTimeout(() => a.textContent = '', 3800); };
const recarregar = async () => { S = await api('inicio'); if (CAV && CAV.usuario !== S.eu?.id) CAV = null; moldura(); checarVencimentoPlano(); };
addEventListener('bizu-foto-mudou', e => { if (S?.eu) S.eu.foto = e.detail.foto; }); // foto-perfil.js salvou/removeu
const BizuFoto = window.BizuFoto || { miolo: n => esc((String(n || '?').trim() || '?')[0].toUpperCase()), avatar: (n, f, c = '') => `<span class="avatar ${c}">${esc((String(n || '?').trim() || '?')[0].toUpperCase())}</span>`, blocoConta: () => '' }; // se foto-perfil.js não carregar, fica a inicial
const ir = r => { if (location.hash === '#' + r) abrir(); else location.hash = r; };
const opcoes = (l, v, vazio) => `<option value="">${vazio}</option>` + l.map(o => { const [k, r] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}" ${String(k) === String(v ?? '') ? 'selected' : ''}>${esc(r)}</option>`; }).join('');

/* ---------- fotos ---------- */
const K = window.CAPAS, NIVEL = ['', 'Fácil', 'Média', 'Difícil'];
const semAcento = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const slug = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/* Ordem pedagógica dos assuntos (currículo da Trilha Bizurada): assunto
   conhecido vem na ordem de estudo; o resto, em ordem alfabética. */
const ORDEM_ASSUNTOS = {"Língua Portuguesa": ["Formação de palavras", "Morfologia", "Classes de palavras", "Verbos", "Pronomes", "Colocação pronominal", "Conjunções", "Ortografia", "Acentuação", "Uso dos porquês", "Semântica", "Figuras de linguagem", "Sintaxe", "Análise sintática", "Período composto", "Concordância verbal", "Concordância nominal", "Regência verbal", "Regência nominal", "Crase", "Pontuação", "Coesão e coerência", "Tipos textuais", "Interpretação de texto", "Reescritura", "Redação oficial"], "Raciocínio Lógico e Matemática": ["Conjuntos", "Frações", "Razão e proporção", "Divisão proporcional", "Regra de três", "Porcentagem", "Juros simples", "Juros compostos", "Equações", "Equações do 1º grau", "Equações do 2º grau", "Funções", "Função quadrática", "Sequências", "Progressões", "MMC e MDC", "Unidades de medida", "Velocidade e tempo", "Geometria básica", "Geometria", "Geometria plana", "Média", "Lógica proposicional", "Tabela-verdade", "Negação de proposições", "Equivalências lógicas", "Argumentação", "Análise combinatória", "Probabilidade", "Sequências lógicas"], "História do Brasil": ["Brasil Colônia", "Povos originários e colonização", "Economia açucareira e escravidão", "Ciclo do ouro e revoltas coloniais", "História geral", "Período Joanino", "Império", "Independência", "Primeiro Reinado e Regências", "Abolição da escravatura", "República Velha", "Era Vargas", "República populista", "Ditadura militar", "Redemocratização", "Brasil contemporâneo", "Movimentos sociais", "História do Espírito Santo"], "Geografia do Brasil": ["Cartografia", "Fusos horários", "Geografia física", "Relevo", "Clima", "Hidrografia", "Biomas", "Regiões", "Território e fronteiras", "População", "Urbanização", "Economia", "Agricultura e indústria", "Energia e transportes", "Meio ambiente", "Geopolítica", "Geografia do Espírito Santo", "Questões ambientais do Brasil"], "Informática": ["Hardware e software", "Atalhos e conceitos básicos", "Windows", "Sistemas operacionais e arquivos", "Internet e navegadores", "Redes de computadores", "Correio eletrônico", "Word", "Formatação e revisão no Word", "Excel", "Excel - fórmulas", "Planilhas e gráficos", "PowerPoint", "Computação em nuvem", "Backup", "Segurança da informação", "Malwares e golpes digitais", "LGPD e privacidade"], "Direito Constitucional": ["Princípios fundamentais", "Direitos e garantias fundamentais", "Direitos individuais", "Remédios constitucionais", "Direitos sociais", "Nacionalidade", "Direitos políticos", "Organização do Estado", "Poder Legislativo", "Processo legislativo", "Poder Executivo", "Poder Judiciário", "Controle de constitucionalidade", "Administração Pública", "Administração Pública na Constituição", "Segurança pública", "Defesa do Estado e das instituições", "Ordem social", "Ordem econômica e financeira"], "Direito Administrativo": ["Princípios da Administração Pública", "Organização administrativa", "Administração indireta", "Poderes administrativos", "Atos administrativos", "Extinção e convalidação dos atos", "Agentes públicos", "Lei 8.112", "Licitações — Lei nº 14.133/2021", "Contratos administrativos", "Serviços públicos", "Bens públicos", "Intervenção do Estado na propriedade", "Responsabilidade civil do Estado", "Improbidade administrativa", "Processo administrativo", "Controle da Administração", "Responsabilidade e processo disciplinar"], "Direitos Humanos": ["Dignidade da pessoa humana", "Declaração Universal", "Evolução histórica dos direitos humanos", "Tratados internacionais de direitos humanos", "Pacto de San José", "Sistema interamericano", "Constituição Federal — art. 5º e direitos fundamentais", "Direitos fundamentais na CF", "Igualdade e não discriminação", "Liberdade de expressão", "Direitos sociais", "Tortura e tratamento desumano", "Crime de tortura (Lei 9.455/97)", "Uso da força", "Proteção de grupos vulneráveis", "Programa Nacional de Direitos Humanos (PNDH)", "Direitos humanos e segurança pública", "Sistema global de proteção (ONU)"], "Direito Penal": ["Aplicação da lei penal", "Teoria do crime", "Crime e fato típico", "Ilicitude e excludentes", "Culpabilidade", "Imputabilidade", "Concurso de pessoas", "Concurso de crimes", "Penas", "Medidas de segurança", "Prescrição", "Extinção da punibilidade e prescrição", "Crimes contra a pessoa", "Crimes contra a honra", "Crimes contra o patrimônio", "Crimes contra a dignidade sexual", "Crimes contra a fé pública", "Crimes contra a administração pública", "Crimes contra a incolumidade pública"], "Direito Processual Penal": ["Ação penal", "Princípios e sistemas processuais", "Inquérito policial", "Competência", "Jurisdição e competência", "Provas", "Busca e apreensão", "Interceptação telefônica", "Prisão em flagrante", "Audiência de custódia", "Prisão preventiva", "Prisões", "Prisões cautelares e liberdade provisória", "Procedimentos", "Sentença penal", "Nulidades", "Recursos", "Habeas corpus e revisão criminal", "Lei de execução penal no processo", "Juizados especiais criminais"], "Direito Penal Militar": ["Disposições gerais do CPM", "Aplicação da lei penal militar", "Crimes militares em tempo de paz", "Conceito de crime militar", "Culpabilidade e excludentes", "Penas militares", "Crimes contra a autoridade ou disciplina militar", "Crimes contra o serviço militar", "Crimes contra a administração militar", "Crimes contra a pessoa", "Crimes contra o patrimônio", "Crimes contra a incolumidade pública no CPM", "Justiça Militar", "Processo penal militar — noções", "Transgressão disciplinar e crime militar", "Crimes militares em tempo de guerra"], "Legislação de Trânsito (CTB)": ["Sistema Nacional de Trânsito", "Normas gerais de circulação", "Velocidade", "Sinalização de trânsito", "Veículos", "Registro e licenciamento", "Habilitação", "CNH e categorias", "Infrações de trânsito", "Infrações e penalidades", "Penalidades e medidas administrativas", "Fiscalização", "Processo administrativo de trânsito", "Crimes de trânsito", "Álcool e direção", "Direção defensiva", "Educação para o trânsito", "Acidentes e primeiros socorros no trânsito"], "Legislação Especial": ["Abuso de Autoridade (Lei 13.869/19)", "ECA (Lei 8.069/90)", "Ato infracional e medidas socioeducativas", "Lei Maria da Penha (Lei 11.340/06)", "Lei de Drogas (Lei 11.343/06)", "Estatuto do Desarmamento", "Crimes hediondos", "Estatuto da Pessoa Idosa", "Lavagem de dinheiro", "Organização criminosa", "Crimes ambientais", "Juizados Especiais", "Lei de Execução Penal (LEP)", "Estatuto da Pessoa com Deficiência", "Lei de Tortura (Lei 9.455/97)", "Interceptação telefônica (Lei 9.296/96)", "Lei de Acesso à Informação", "Lei Geral de Proteção de Dados (LGPD)"]};
const ordemAssunto = (m, a) => { const l = ORDEM_ASSUNTOS[m] || [], i = l.findIndex(x => semAcento(x) === semAcento(a)); return i < 0 ? 999 : i; };
const ordenarAssuntos = (m, lista) => { const nome = x => Array.isArray(x) ? x[0] : x; return [...lista].sort((x, y) => ordemAssunto(m, nome(x)) - ordemAssunto(m, nome(y)) || String(nome(x)).localeCompare(String(nome(y)), 'pt-BR')); };
const casaAssunto = (texto, busca) => { const alvo = semAcento(texto), compacto = alvo.replace(/[^a-z0-9]/g, ''); return semAcento(busca).split(/[^a-z0-9]+/).filter(Boolean).every(t => alvo.includes(t) || compacto.includes(t)); };
/* Filtro pesquisável de Questões: mesmo padrão do "Pesquisar assunto"
   (digita, filtra sem acento/caixa, clica e fixa, Limpar tira).
   opcoes: [valor, rótulo, conta?, termos extras?]. Valor vai num hidden
   com o mesmo name/id do select antigo, então o envio do form não muda. */
const campoFiltro = ({ nome, rotulo, placeholder, atual, vazio, lista }) => {
  const norm = lista.map(o => Array.isArray(o) ? o : [o, o]);
  const atualRotulo = norm.find(o => String(o[0]) === String(atual ?? ''))?.[1];
  return `<div class="busca-assunto busca-filtro"><span class="rotulo-filtro">${esc(rotulo)}</span><input id="f-${nome}-busca" type="search" data-m="buscaFiltro" placeholder="${esc(placeholder)}" autocomplete="off" aria-label="${esc(placeholder)}"><input type="hidden" id="f-${nome}" name="${nome}" value="${esc(atual || '')}">${atual ? `<p class="assunto-atual">${esc(rotulo)}: <b>${esc(atualRotulo ?? atual)}</b> <button type="button" class="liso mini" data-c="escolherFiltro" data-nome="${nome}" data-v="">Limpar</button></p>` : ''}<div class="lista-assuntos" hidden><button type="button" data-c="escolherFiltro" data-nome="${nome}" data-v="" data-busca="${esc(semAcento(vazio + ' ' + rotulo))}"><span>${esc(vazio)}</span></button>${norm.map(([v, r, conta, extra]) => `<button type="button" data-c="escolherFiltro" data-nome="${nome}" data-v="${esc(v)}" data-busca="${esc(semAcento(r + ' ' + v + ' ' + (extra || '')))}" ${String(v) === String(atual ?? '') ? 'aria-current="true"' : ''}><span>${esc(r)}</span>${conta ? `<small>${esc(conta)}</small>` : ''}</button>`).join('')}<p class="cinza peq nenhum-assunto" hidden>Nenhuma opção com esse nome. Tente outra palavra.</p></div></div>`;
};

const foto = (n, alt = '') => /^[a-z0-9-]+$/.test(n || '') ? `<img src="img/${n}.jpg" alt="${esc(alt)}" width="800" height="450" loading="lazy">` : '';
const fotoMateria = m => foto(K.materias[m]);
const fotoConcurso = c => foto((K.concursos || {})[c.id] || c.foto || c.carreira);
const materiasTodas = () => [...new Set([...Object.keys(K.materias), ...S.aulas.map(a => a.materia), ...Object.keys(S.materias)])].filter(m => S.materias[m] || S.aulas.some(a => a.materia === m));
const cartaoFoto = (href, img, titulo, sub) => `<a class="foto" href="${href}">${img}<span><b>${esc(titulo)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></a>`;
const cartaoMateria = m => { const n = S.aulas.filter(a => a.materia === m).length, q = S.materias[m]?.questoes || 0; return cartaoFoto('#aulas-' + slug(m), fotoMateria(m), m, [n && n1(n, 'aula', 'aulas'), q && n1(q, 'questão', 'questões')].filter(Boolean).join(' · ')); };
const cartaoCarreira = c => cartaoFoto('#carreira-' + c.id, foto(c.id), c.nome).replace('<a class="foto"', `<a class="foto" data-busca-texto="${esc(c.nome + ' ' + c.id)}"`);
const bancaDe = q => (q.inedita ? 'Inédita, estilo ' : '') + q.banca;
const apoioDe = q => (q.apoio ? `<details class="apoio" open><summary>Texto de apoio</summary><p>${esc(q.apoio)}</p></details>` : '');

/* ---------- gráfico redondo de acertos e erros ---------- */
function rosca(certas, erradas, total, tam = 180) {
  const feitas = certas + erradas, T = Math.max(total, feitas, 1), R = 15.915, partes = [[certas, 'var(--certo)'], [erradas, 'var(--errado)']].filter(x => x[0]); let ini = 0;
  const folga = partes.length + (T > feitas ? 1 : 0) > 1 ? .8 : 0, arcos = partes.map(([v, cor]) => { const p = v / T * 100, a = `<circle cx="21" cy="21" r="${R}" fill="none" stroke="${cor}" stroke-width="5.4" stroke-dasharray="${Math.max(p - folga, .6)} ${100 - Math.max(p - folga, .6)}" stroke-dashoffset="${25 - ini}"/>`; ini += p; return a; }).join('');
  return `<svg class="rosca" width="${tam}" height="${tam}" viewBox="0 0 42 42" role="img" aria-label="${certas} acertos e ${erradas} erros em ${total} questões"><circle cx="21" cy="21" r="${R}" fill="none" stroke="var(--linha)" stroke-width="5.4"/>${arcos}<text x="21" y="${tam > 100 ? 21.6 : 23.6}" text-anchor="middle" font-size="${tam > 100 ? 8 : 9}" font-weight="800" fill="var(--tinta)">${feitas ? pc(certas, feitas) + '%' : '–'}</text>${tam > 100 ? '<text x="21" y="26.4" text-anchor="middle" font-size="3" fill="var(--cinza)">de acerto</text>' : ''}</svg>`;
}
const legenda = (c, e, t) => `<ul class="legenda">${[['v', c, c === 1 ? 'acerto' : 'acertos'], ['x', e, e === 1 ? 'erro' : 'erros'], ...(t > c + e ? [['z', t - c - e, t - c - e === 1 ? 'não resolvida' : 'não resolvidas']] : [])].map(([k, v, n]) => `<li><i class="${k}"></i><b>${v}</b> ${n}<span class="cinza">${pc(v, t)}%</span></li>`).join('')}</ul>`;
const linhaMateria = (m, botao = '') => `<div class="mat-rosca">${rosca(m.certas, m.erradas, m.total, 76)}<div><b>${esc(m.materia)}</b><span class="peq"><span class="cv">${n1(m.certas, 'acerto', 'acertos')}</span> · <span class="cx">${n1(m.erradas, 'erro', 'erros')}</span>${m.total > m.certas + m.erradas ? ` · ${m.total - m.certas - m.erradas} por fazer` : ''}</span></div>${botao}</div>`;

/* ---------- moldura: topo (5 abas + submenus), rodapé e abas do celular ---------- */
/* Início, Ranking e Planos são diretos; Estudar e Concursos abrem submenu
   com o que combina. Meu perfil/Entrar/Criar conta à direita, fora das abas.
   Nada some: toda rota antiga continua a no máximo 2 toques (aba -> item),
   no desktop e no celular. */
const MENU_GRUPOS = [
  { id: 'estudar', rotulo: 'Estudar', icone: 'lista', itens: [
    ['trilha', 'Trilha Bizurada', 'trilha', 'Estudo ordenado dia a dia (Pro)'],
    ['questoes', 'Questões', 'lista', 'Treine por matéria, banca e assunto'],
    ['bancas', 'Bancas anteriores', 'edital', 'Provas reais com gabarito oficial'],
    ['simulado', 'Simulados', 'relogio', 'Cronometrados e por concurso'],
    ['assistente', 'Assistente Caveira', 'estrela', 'Simulado montado do seu jeito'],
    ['aulas', 'Aulas', 'toca', 'Vídeos e PDFs por matéria'],
    ['mapa', 'Meu Mapa', 'mapa', 'Cronograma e trilha de estudos'],
    ['revisao', 'Revisão de erradas', 'certo', 'Onde você precisa corrigir']] },
  { id: 'concursos', rotulo: 'Concursos', icone: 'edital', itens: [
    ['editais', 'Editais', 'edital', 'Abertos, em andamento e passados'],
    ['noticias', 'Notícias', 'jornal', 'Novidades dos concursos'],
    ['forum', 'Fórum', 'forum', 'Dúvidas e papo com outros alunos']] }];
const rotaAtual = () => { const r = location.hash.slice(1).split('-')[0] || 'inicio';
  return { concurso: 'editais', noticia: 'noticias', carreira: 'aulas', aula: 'aulas', provas: 'bancas',
    simulados: 'simulado', cadernos: 'perfil', caderno: 'perfil', novocaderno: 'perfil', painel: 'perfil',
    conta: 'perfil', pagar: 'planos', pagarcartao: 'planos', pago: 'planos' }[r] || r; };
const atual = k => rotaAtual() === k ? 'aria-current="page"' : '';
const grupoAtual = g => g.itens.some(x => x[0] === rotaAtual());
const submenuHTML = g => `<div class="submenu" role="menu" aria-label="${g.rotulo}">${g.itens.map(x =>
  `<a role="menuitem" href="#${x[0]}" ${atual(x[0])}>${ic(x[2], 20)}<span><b>${x[1]}</b><small>${x[3]}</small></span></a>`).join('')}</div>`;
const fecharMenus = () => document.querySelectorAll('.menu-grupo.aberto,.submenu-celular.aberto').forEach(el => {
  el.classList.remove('aberto'); el.querySelector('[data-menu-grupo]')?.setAttribute('aria-expanded', 'false');
  if (el.classList.contains('submenu-celular')) document.querySelector(`[data-menu-grupo="cel-${el.dataset.painel}"]`)?.setAttribute('aria-expanded', 'false'); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-menu-grupo]');
  if (b) { const painel = b.dataset.menuGrupo.startsWith('cel-')
      ? document.querySelector(`.submenu-celular[data-painel="${b.dataset.menuGrupo.slice(4)}"]`)
      : b.closest('.menu-grupo');
    const abrir = painel && !painel.classList.contains('aberto');
    fecharMenus();
    if (abrir) { painel.classList.add('aberto'); b.setAttribute('aria-expanded', 'true'); }
    return; }
  if (e.target.closest('.submenu a,.submenu-celular a') || !e.target.closest('.menu-grupo,.submenu-celular')) fecharMenus();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenus(); });
document.addEventListener('focusin', e => { if (!e.target.closest('.menu-grupo,.submenu-celular,[data-menu-grupo]')) fecharMenus(); });
function moldura() {
  document.title = S.site.nome;
  const abaGrupo = g => `<div class="menu-grupo"><button type="button" class="menu-aba ${grupoAtual(g) ? 'ativa' : ''}" data-menu-grupo="${g.id}" aria-haspopup="true" aria-expanded="false">${g.rotulo}<span class="menu-seta" aria-hidden="true">▾</span></button>${submenuHTML(g)}</div>`;
  $('#topo').innerHTML = `<a class="marca" href="#inicio" aria-label="${esc(S.site.nome)} — início"><img src="img/logo-128.png" alt="" width="44" height="44"><span>${esc(S.site.nome)}</span></a><nav aria-label="Principal"><a class="menu-link" href="#inicio" ${atual('inicio')}>Início</a>${MENU_GRUPOS.map(abaGrupo).join('')}<a class="menu-link" href="#ranking" ${atual('ranking')}>Ranking</a><a class="menu-link" href="#planos" ${atual('planos')}>Planos</a></nav>` +
    (S.eu ? (S.eu.admin ? `<a class="bt forte mini" href="#admin" ${atual('admin')}>Admin</a>` : '') +
      `<a class="perfil-topo" href="#perfil" ${atual('perfil')}><span class="avatar" data-fp-eu data-inicial="${esc(S.eu.nome.trim()[0].toUpperCase())}">${BizuFoto.miolo(S.eu.nome, S.eu.foto)}</span><span class="perfil-rotulo">Meu perfil</span></a>`
      : `<a class="bt liso mini" href="#entrar" ${atual('entrar')}>Entrar</a><a class="bt forte mini criar" href="#cadastro" ${atual('cadastro')}>Criar conta</a>`);
  // hover no desktop abre sem clique (toque/clique continua valendo)
  if (matchMedia('(hover:hover) and (min-width:861px)').matches)
    document.querySelectorAll('#topo .menu-grupo').forEach(g => {
      g.addEventListener('mouseenter', () => { fecharMenus(); g.classList.add('aberto'); g.querySelector('[data-menu-grupo]').setAttribute('aria-expanded', 'true'); });
      g.addEventListener('mouseleave', fecharMenus); });
  // Barra inferior do celular: só o essencial do dia a dia.
  // O resto (aulas, simulados, fórum, editais...) mora na tela Menu.
  $('#abas').innerHTML =
    `<a href="#inicio" ${atual('inicio')}>${ic('casa', 22)}Início</a><a href="#trilha" ${atual('trilha')}>${ic('trilha', 22)}Trilha</a><a href="#questoes" ${atual('questoes')}>${ic('lista', 22)}Questões</a><a href="#ranking" ${atual('ranking')}>${ic('painel', 22)}Ranking</a><a href="#menu" ${atual('menu')}>${ic('menu', 22)}Menu</a>`;
  $('#rodape').innerHTML = `<div class="faixa"><div class="linha"><img src="img/logo-128.png" alt="" width="56" height="56"><p><b>${esc(S.site.nome)}</b><br>Vídeos e PDFs de terceiros pertencem aos seus autores. Confira sempre o edital oficial.${S.site.contato ? '<br>Contato: ' + esc(S.site.contato) : ''}</p></div><nav><a href="#questoes">Questões</a><a href="#bancas">Bancas anteriores</a><a href="#assistente">Assistente Caveira</a><a href="#simulado">Simulado cronometrado</a><a href="#revisao">Revisão de erradas</a><a href="#trilha">Trilha Bizurada</a><a href="#forum">Fórum</a><a href="#ranking">Ranking da semana</a><a href="#mapa">Meu Mapa</a><a href="#aulas">Aulas</a><a href="#editais">Editais</a><a href="#noticias">Notícias</a><a href="#planos">Planos</a><a href="#creditos">Créditos das fotos</a><a href="termos.html">Termos de Uso</a><a href="privacidade.html">Privacidade</a></nav></div>`;
}

/* ---------- questão (usada na vitrine e no estudo) ---------- */
function questaoHTML(q) {
  const r = q.resposta, bloco = r || q.bloqueada;
  return `<article class="questao"><div class="meta"><b>${esc(q.materia)}</b><span>${esc(q.assunto)}</span><span>${esc([bancaDe(q), q.orgao, q.cargo, q.ano, NIVEL[q.nivel]].filter(Boolean).join(' · '))}</span><span>Q${esc(q.id)}</span>${q.premium ? `<span class="selo">${ic('cadeado', 14)}Pro</span>` : ''}</div>${q.fonte_prova ? `<p class="peq cinza" style="margin:6px 0 0">Fonte: ${esc([q.fonte_prova.banca, q.fonte_prova.orgao, q.fonte_prova.cargo, q.fonte_prova.ano].filter(Boolean).join(' · '))}${q.fonte_prova.numero ? ' · questão ' + esc(q.fonte_prova.numero) : ''} · gabarito oficial</p>${window.BizuBancas ? window.BizuBancas.botoesQuestao(q, { S, esc, ic, api, avisar, garantirCpf }) : ''}` : ''}
  ${apoioDe(q)}<p class="enun">${esc(q.enunciado)}</p>${q.imagem ? `<img class="figura" src="${esc(q.imagem)}" alt="Figura da questão">` : ''}
  ${q.bloqueada ? (temPro() ? `<div class="vazio">${ic('certo', 30)}<h3>Questão exclusiva do Pro — já incluída no seu plano</h3><p class="cinza">Recarregue a página para resolver.</p></div>` : `<div class="vazio">${ic('cadeado', 30)}<h3>Questão do plano Pro</h3><p class="cinza">Assine para ver as alternativas, resolver e comentar.</p><a class="bt sol" href="#planos">Conhecer o plano Pro</a></div>`) :
  `<ul class="alts" role="radiogroup" aria-label="Alternativas">${q.alternativas.map((a, i) => { const t = r?.placar ? r.placar.alt.reduce((x, y) => x + y, 0) : 0, p = r?.placar ? pc(r.placar.alt[i] || 0, t) : 0;
    return `<li><button class="alt ${r ? (i === r.gabarito ? 'boa' : i === q.escolha ? 'ruim' : '') : q.riscos?.has(i) ? 'risco' : ''}" role="radio" aria-checked="${q.escolha === i}" data-c="escolher" data-i="${i}" ${bloco ? 'disabled' : ''}><i>${q.tipo === 'CE' ? 'CE'[i] : LETRAS[i]}</i><span>${esc(a)}</span>${r && t ? `<em>${p}%</em><u class="barra" style="width:${p}%"></u>` : ''}</button>${!bloco && q.tipo !== 'CE' ? `<button class="tesoura" data-c="riscar" data-i="${i}" aria-label="Riscar alternativa ${LETRAS[i]}" aria-pressed="${!!q.riscos?.has(i)}">${ic('tesoura', 18)}</button>` : ''}</li>`; }).join('')}</ul>
  ${r ? resultadoHTML(q, r) : `<div class="linha" style="margin-top:16px"><button class="sol" data-c="responder" ${q.escolha == null ? 'disabled' : ''}>Responder</button><button data-c="verExplicacao" title="Abre a explicação do professor e os comentários dos alunos. Conta como branco: não pontua nem vira erro.">Não sei — ver explicação</button>${!q.vitrine && q.pessoas ? `<span class="peq cinza">Resolvida por ${n1(q.pessoas, 'pessoa', 'pessoas')}</span>` : ''}${q.vezes ? `<span class="peq cinza">Você já resolveu ${n1(q.vezes, 'vez', 'vezes')}</span>` : ''}</div>`}`}<p class="erro" role="alert" style="margin-top:12px"></p></article>`;
}
const proximaQuestaoHTML = q => (!q.vitrine && q === Q && ids.length)
  ? `<div class="linha" style="margin-top:18px">${pos < ids.length - 1
      ? `<button class="sol" data-c="proxima">Próxima questão${ic('depois')}</button>`
      : F.caderno ? `<a class="bt sol" href="#caderno-${esc(F.caderno)}">Ver desempenho</a>` : `<a class="bt sol" href="#painel">Ver desempenho</a>`}</div>`
  : '';
const explicacoesHTML = (q, r) => Array.isArray(r.explicacoes) && r.explicacoes.some((e, i) => i !== r.gabarito && e)
  ? `<details class="explicacoes" ${r.branco ? 'open' : ''}><summary>Por que as outras não são a correta</summary><ul>${q.alternativas.map((a, i) => i === r.gabarito || !r.explicacoes[i] ? '' : `<li><i>${q.tipo === 'CE' ? 'CE'[i] : LETRAS[i]}</i><span><b>${esc(a)}</b>${textoAlunoHTML(r.explicacoes[i])}</span></li>`).join('')}</ul></details>` : '';
// Explicação do professor bem apresentada: gabarito em destaque, texto
// formatado (negrito/grifo/lista via texto-formatado.js) e, quando o
// comentário é curto e sem marcação, a ideia central em negrito — só
// apresentação, sem inventar conteúdo.
const professorHTML = (q, r) => {
  const gab = q.tipo === 'CE' ? q.alternativas[r.gabarito] : LETRAS[r.gabarito];
  let t = String(r.comentario || '').trim();
  if (t && !/[*=]/.test(t) && !/^\s*[-•]/m.test(t)) {
    const m = t.match(/^.{20,180}?[.!?](?=\s+[A-ZÀ-Ú]|\s*$)/);
    if (m) t = '**' + m[0] + '**' + t.slice(m[0].length);
    t = t.replace(/\s*([A-ZÀ-Ú][^:;\n]{2,40}):\s/g, '\n- **$1:** ');
  }
  return `<div class="explicacao-prof"><p class="gab-destaque">✅ **Gabarito: ${esc(gab)}**${q.tipo !== 'CE' && q.alternativas[r.gabarito] ? ' — ' + esc(q.alternativas[r.gabarito]) : ''}</p>${t ? textoAlunoHTML(t) : '<p>Esta questão ainda não tem comentário do professor.</p>'}${explicacoesHTML(q, r)}</div>`.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
};
function resultadoHTML(q, r) {
  const p = r.placar, g = q.guia || 'prof';
  return `<div class="veredito ${r.branco ? 'b' : r.ok ? 's' : 'n'}" role="status"><b>${r.branco ? `Em branco — gabarito: ${q.tipo === 'CE' ? q.alternativas[r.gabarito] : LETRAS[r.gabarito]}` : r.ok ? 'Você acertou' : `Você errou. Gabarito: ${q.tipo === 'CE' ? q.alternativas[r.gabarito] : LETRAS[r.gabarito]}`}</b>${r.branco ? '<span>Não pontua nem conta como erro — estude a explicação abaixo</span>' : q.travada ? '<span>Questão já respondida — vale a primeira tentativa</span>' : r.treino ? '<span>Treino: não conta no ranking nem no desempenho</span>' : ''}${p?.pessoas ? `<span>${pc(p.acertos, p.pessoas)}% acertaram de primeira</span>` : ''}</div>
  ${q.vitrine ? `<div style="margin:16px 0">${professorHTML(q, r)}</div><a class="bt forte" href="#cadastro">Criar conta grátis e continuar</a>` : `<div class="guias" role="tablist">${[['prof', 'Comentário do professor'], ['numeros', 'Estatísticas']].map(([k, n]) => `<button role="tab" aria-selected="${g === k}" data-c="guia" data-k="${k}">${n}</button>`).join('')}</div>
  ${g === 'prof' ? professorHTML(q, r) : p ? `<div class="numeros"><div><b>${p.pessoas}</b>${p.pessoas === 1 ? 'pessoa resolveu' : 'pessoas resolveram'}</div><div><b>${p.acertos}</b>acertaram</div><div><b>${p.pessoas - p.acertos}</b>erraram</div><div><b>${pc(p.acertos, p.pessoas)}%</b>de acerto</div></div><p class="peq cinza" style="margin-top:14px">Conta a primeira tentativa de cada pessoa.</p>${q.historico.some(h => h.a != null) ? `<h3 style="margin-top:18px">Suas tentativas anteriores</h3>${q.historico.filter(h => h.a != null).map(h => `<div class="item"><span class="bola ${h.ok ? 'v' : 'x'}">${ic(h.ok ? 'certo' : 'x', 16)}</span><span>${h.ok ? 'Acertou' : 'Errou'}, marcou ${q.tipo === 'CE' ? q.alternativas[h.a] : LETRAS[h.a]}</span><span class="cinza peq">${quando(h.t)}</span></div>`).join('')}` : ''}` : (temPro() ? `<div class="vazio">${ic('certo', 28)}<h3>Estatísticas já incluídas no seu plano Pro</h3><p class="cinza">Elas aparecem aqui depois das primeiras respostas.</p></div>` : `<div class="vazio">${ic('cadeado', 28)}<h3>Estatísticas da questão são do plano Pro</h3><p class="cinza">Veja quantos acertaram de primeira e como as respostas se dividem entre as alternativas.</p><a class="bt sol" href="#planos">Conhecer o plano Pro</a></div>`)}`}${proximaQuestaoHTML(q)}<section class="comentarios-alunos" style="margin-top:22px"><h3>Comentários dos alunos (${r.comentarios})</h3>${comentariosHTML(q)}</section>`;
}
const textoAlunoHTML = t => window.BizuTexto ? BizuTexto.html(t, esc) : `<p>${esc(t)}</p>`;
const editorTextoHTML = o => window.BizuTexto ? BizuTexto.editor({ ...o, esc }) : `<textarea name="${o.name || 'texto'}" maxlength="${o.maxlength || 2000}" ${o.required ? 'required' : ''} placeholder="${esc(o.placeholder || '')}"></textarea>`;
// Novidades do site (admin edita na aba Novidades do painel): bloco
// singelo na home, visitante e logado. Sem novidade ativa (ou migration
// ainda não rodada) o bloco simplesmente não aparece.
const novidadesHTML = async () => {
  const r = await api('novidadesListar').catch(() => null);
  const lista = (r?.novidades || []).slice(0, 5);
  if (!lista.length) return '';
  return `<section class="faixa novidades-faixa"><div class="cabeca"><h2>📣 Novidades do site</h2></div><div class="novidades-lista">${lista.map(n => `<article class="novidade"><div class="novidade-cabeca"><b>${esc(n.titulo)}</b><span class="cinza peq">${data(n.data)}</span></div><div class="novidade-texto">${textoAlunoHTML(n.texto)}</div></article>`).join('')}</div></section>`;
};
// Prévia do e-mail em massa (aba E-mails): mesma formatação do envio;
// {nome} vira o primeiro nome de quem recebe e [texto](link) numa
// linha sozinha vira o botão amarelo no e-mail de verdade.
const emailPreviaHTML = (assunto, corpo) => {
  const primeiro = (S.eu?.nome || 'Fernando').trim().split(/\s+/)[0];
  const texto = String(corpo || '').replaceAll('{nome}', primeiro)
    .replace(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/gm, '**▶ $1**')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '**$1** ($2)');
  return `<div class="email-previa"><div class="email-previa-topo"><b>Bizu Militar</b><span>Bizu de quem estuda todo dia.</span></div><div class="email-previa-corpo"><p class="peq cinza">Assunto: <b>${esc(assunto || '(sem assunto)')}</b></p>${textoAlunoHTML(texto) || '<p class="cinza">O texto aparece aqui…</p>'}<p class="peq cinza" style="margin-top:16px">Rodapé automático: link pra não receber mais estes e-mails.</p></div></div>`;
};
const comentarioHTML = (c, respostas) => `<div class="coment"><div class="meta">${BizuFoto.avatar(c.excluido ? '?' : c.nome, c.excluido ? '' : c.foto, 'pequena')}<b>${esc(c.excluido ? 'Comentário excluído' : c.nome)}</b><span>${quando(c.t)}</span></div><div class="coment-texto${c.excluido ? ' cinza' : ''}">${c.excluido ? '<p><i>Este comentário foi excluído.</i></p>' : textoAlunoHTML(c.texto)}</div>${c.excluido ? '' : `<div class="linha"><button class="liso mini" data-c="curtir" data-id="${esc(c.id)}" aria-pressed="${c.curti}">${ic('gosta', 18, c.curti)}${c.curtidas} <span class="peq">Útil</span></button><button class="liso mini" data-c="responderComentario" data-id="${esc(c.id)}" data-nome="${esc(c.nome)}">Responder</button>${c.meu || S.eu?.admin ? `<button class="liso mini" data-c="apagarComentario" data-id="${esc(c.id)}" data-meu="${c.meu ? 1 : ''}">Apagar</button>` : ''}</div><div class="responder-slot" data-slot="${esc(c.id)}"></div>`}${respostas?.length ? `<div class="coment-respostas">${respostas.map(x => comentarioHTML(x, [])).join('')}</div>` : ''}</div>`;
const comentariosHTML = q => !q.comentarios ? '<p>Carregando comentários…</p>' : `<form data-f="comentar"><label>Seu comentário${editorTextoHTML({ id: 'novo-comentario', maxlength: 2000, required: true, placeholder: 'Explique como chegou à resposta ou tire uma dúvida' })}</label><button class="forte" style="justify-self:start">Publicar</button></form><div style="margin-top:18px">${q.comentarios.filter(c => !c.pai).map(c => comentarioHTML(c, q.comentarios.filter(x => x.pai === c.id))).join('') || '<p class="cinza">Ninguém comentou ainda. Comece a conversa.</p>'}</div>`;
const pintarQ = () => { const a = $('.questao'); if (a) a.outerHTML = questaoHTML(Q); if (Q.resposta && !Q.comentarios && !Q.carregandoComentarios) { Q.carregandoComentarios = true; const q = Q; api('comentarios', { id: q.id }).then(r => { q.comentarios = r.itens; if (q === Q) pintarQ(); }).catch(() => { q.comentarios = []; }); } };
const erroAmigavel = e => /null value|violates|constraint|relation|column|duplicate key|syntax error|does not exist|permission denied|invalid input|jwt|postgres|sqlstate/i.test(String(e?.message || '')) ? 'Não foi possível salvar sua resposta agora. Tente de novo em instantes.' : (e?.message || 'Algo deu errado. Tente de novo.');
const erroQ = e => { const p = $('.questao .erro'); if (!p) return avisar(erroAmigavel(e)); p.innerHTML = esc(erroAmigavel(e)) + (['limite', 'plano'].includes(e.codigo) && !temPro() ? ' <a href="#planos">Ver o plano Pro</a>' : ''); };

/* ---------- Assistente Caveira: simulado montado a pedido ---------- */
/* O aluno pede do jeito dele (botões ou texto livre) e o servidor monta o
   simulado do banco real. Grátis: 2 usos por conta no total; Total: ilimitado.
   O uso só é gasto ao tocar em "Gerar simulado" — montar o pedido é livre. */
const cavNovo = () => ({ usuario: S.eu?.id, pedido: { materias: [], quantidade: 20, banca: '', nivel: 0, carreira: '', foco: '' }, texto: '', recado: '', erro: '', status: null, erroStatus: '', gerando: false });
const cavContexto = () => ({ materias: Object.keys(S.materias), bancas: S.bancas.filter(Boolean), carreiras: K.carreiras, orgaos: S.orgaos, cargos: S.cargos });
const cavResumo = p => {
  const car = K.carreiras.find(c => c.id === p.carreira);
  const mats = p.materias.length ? p.materias.join(', ')
    : car ? `matérias de ${car.nome}` : 'todas as matérias';
  return [`${p.quantidade} questões`, mats, p.foco || (car && p.materias.length ? car.nome : ''), p.banca && `estilo ${p.banca}`, p.nivel && `nível ${NIVEL[p.nivel].toLowerCase()}`].filter(Boolean).join(' · ');
};
const cavContador = st => temPro() || st?.total ? 'Ilimitado no seu plano Pro' : !st ? '' : `Usos grátis restantes: ${st.usosRestantes}/2`;
const cavFala = t => `<div class="cav-msg"><img src="img/logo-128.png" alt="" width="40" height="40"><p>${t}</p></div>`;
const cavChip = (acao, valor, rotulo, ativo) => `<button type="button" class="chip" data-c="${acao}" data-id="${esc(valor)}" aria-pressed="${!!ativo}">${rotulo}</button>`;
const cavHistoricoHTML = st => {
  if (!st) return '';
  if (!st.historico?.length) return `<div class="bloco"><h2>Seus simulados do Caveira</h2><p class="cinza" style="margin:6px 0 0">Nenhum simulado salvo por aqui. Gere um novo aqui em cima quando quiser — ele fica guardado em <a href="#simulados">Meu perfil → Meus simulados</a>.</p></div>`;
  return `<div class="bloco"><div class="cabeca" style="margin:0"><h2>Seus simulados do Caveira</h2><a class="bt mini" href="#simulados">Ver todos os meus simulados</a>${st.historico.length > 1 ? '<button class="liso mini" data-c="cavExcluirSimulados">Excluir todos</button>' : ''}</div><p class="cinza" style="margin:6px 0 10px">Reabrir um simulado já gerado não gasta uso. Excluir tira o simulado e o caderno dele da sua lista — as questões continuam no banco.</p>${buscaLista(st.historico.length > 8, { alvo: '#cav-historico', rotulo: 'Pesquisar simulado', placeholder: 'Ex.: português, Vunesp', singular: 'simulado', plural: 'simulados', item: '.item' })}<div id="cav-historico">${st.historico.map(h => { const p = h.pedido || {}, car = K.carreiras.find(c => c.id === p.carreira);
  return `<div class="item"><img class="cav-mini" src="img/logo-128.png" alt="" width="36" height="36"><span><b>${esc(h.titulo || 'Simulado Caveira')}</b><br><span class="peq cinza">${quando(h.criadoEm)} · ${n1(h.total, 'questão', 'questões')}${car ? ' · ' + esc(car.nome) : p.materias?.length ? ' · ' + esc(p.materias.slice(0, 2).join(', ')) + (p.materias.length > 2 ? '…' : '') : ''}${p.banca ? ' · ' + esc(p.banca) : ''}${p.nivel ? ' · ' + NIVEL[p.nivel] : ''}${p.fonte === 'ia' ? ' · ✨ gerado por IA' : ''}</span></span>${h.cadernoId ? `<button class="sol mini" data-c="abrirCaderno" data-id="${esc(h.cadernoId)}" data-n="${esc(h.titulo || 'Simulado Caveira')}">Abrir</button><a class="bt mini" href="#caderno-${esc(h.cadernoId)}">Desempenho</a>` : ''}<button class="liso mini" data-c="cavExcluirSimulado" data-id="${esc(h.id)}" aria-label="Excluir ${esc(h.titulo || 'este simulado')}">Excluir</button></div>`; }).join('')}</div></div>`;
};
const cavPaywallHTML = st => `<div class="cav-paywall"><img src="img/logo-128.png" alt="" width="72" height="72"><h2>Seus 2 simulados grátis acabaram</h2><p>Você já usou os 2 simulados do Assistente Caveira da sua conta. No plano Pro ele monta quantos você quiser, sem limite — e ainda libera questões exclusivas, cadernos e questões sem limite por dia.</p><div class="linha"><a class="bt sol" href="#planos">Conhecer o plano Pro</a><a class="bt cav-claro" href="#questoes">Continuar nas questões</a></div></div>${cavHistoricoHTML(st)}`;

/* interpretarPedido:inicio */
/* O pedido em texto livre é interpretado por regras simples aqui no
   front; quem gera as questões é a Edge Function caveira-ia (Gemini, chave
   só no servidor), com queda para o banco quando a IA não responde.
   Entrada: texto do aluno + contexto { materias, bancas, carreiras, orgaos,
   cargos } com os nomes que existem no banco. Saída: { materias: [],
   quantidade, banca, nivel (1-3), carreira (id), orgao, cargo }, com null
   no que não foi reconhecido. Função pura: não lê a tela nem o estado. */
function interpretarPedido(texto, contexto = {}) {
  const semAcento = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const limpo = t => ' ' + semAcento(t).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const t = limpo(texto);
  const materias = contexto.materias || [], bancas = contexto.bancas || [], carreiras = contexto.carreiras || [];
  const pedido = { materias: [], quantidade: null, banca: null, nivel: null, carreira: null, orgao: null, cargo: null, foco: null };
  if (!t.trim()) return pedido;
  const tem = (base, ...termos) => termos.some(x => base.includes(' ' + x + ' '));

  // carreira/concurso (antes das matérias: "polícia penal" é carreira)
  const regrasCarreira = [
    ['prf', ['prf', 'policia rodoviaria', 'rodoviaria federal']],
    ['bombeiros', ['bombeiros', 'bombeiro', 'cbm', 'corpo de bombeiros']],
    ['policiapenal', ['policia penal', 'policial penal', 'agente penitenciario']],
    ['civil', ['policia civil', 'investigador', 'escrivao', 'delegado']],
    ['guarda', ['guarda municipal', 'guarda civil', 'gcm']],
    ['exercito', ['exercito', 'esa', 'espcex']],
    ['marinha', ['marinha', 'fuzileiro naval', 'fuzileiros navais']],
    ['pm', ['policia militar']],
  ];
  for (const [id, termos] of regrasCarreira) if (tem(t, ...termos) && carreiras.some(c => c.id === id)) { pedido.carreira = id; break; }
  if (!pedido.carreira && / pm[a-z]{0,2} /.test(t) && carreiras.some(c => c.id === 'pm')) pedido.carreira = 'pm';
  // foco/cargo: CFO (oficial) trava o contexto sem expandir as matérias —
  // "CFO só português" é Português no nível/foco do CFO, não a prova toda
  if (tem(t, 'cfo', 'oficial', 'oficiais', 'aluno oficial', 'aspirante')) { pedido.foco = 'CFO'; if (!pedido.carreira && carreiras.some(c => c.id === 'pm')) pedido.carreira = 'pm'; }
  if (tem(t, 'soldado', 'aluno soldado')) pedido.foco = pedido.foco || 'Soldado';

  // matérias: apelidos comuns; compostos viram um termo só para "penal
  // militar"/"processo penal" não contarem também como Direito Penal
  const tm = t.replace(/ policia penal | policial penal /g, ' policia_penal ')
    .replace(/ penal militar /g, ' penal_militar ')
    .replace(/ processual penal | processo penal /g, ' processual_penal ');
  const sinonimos = [
    ['Direito Penal Militar', ['penal_militar']],
    ['Direito Processual Penal', ['processual_penal']],
    ['Língua Portuguesa', ['portugues', 'lingua portuguesa', 'gramatica']],
    ['Raciocínio Lógico e Matemática', ['raciocinio logico', 'matematica', 'rlm', 'logica']],
    ['Legislação de Trânsito (CTB)', ['transito', 'ctb', 'codigo de transito']],
    ['Direito Constitucional', ['constitucional']],
    ['Direito Administrativo', ['administrativo']],
    ['Direitos Humanos', ['direitos humanos']],
    ['Legislação Especial', ['legislacao especial', 'leis especiais', 'legislacao extravagante']],
    ['Informática', ['informatica', 'computacao']],
    ['História do Brasil', ['historia']],
    ['Geografia do Brasil', ['geografia']],
    ['Direito Penal', ['penal', 'codigo penal']],
  ];
  for (const [m, termos] of sinonimos) if (materias.includes(m) && tem(tm, ...termos)) pedido.materias.push(m);
  for (const m of materias) if (!pedido.materias.includes(m) && t.includes(limpo(m))) pedido.materias.push(m);
  // carreira NÃO expande matérias aqui: matéria citada é trava; sem matéria, quem gera usa as da carreira

  // banca/estilo (nome do banco ou apelido conhecido)
  for (const b of bancas) if (b && t.includes(limpo(b))) { pedido.banca = b; break; }
  if (!pedido.banca) for (const [apelido, b] of Object.entries({ cespe: 'Cebraspe', aocp: 'Instituto AOCP' }))
    if (bancas.includes(b) && tem(t, apelido)) { pedido.banca = b; break; }

  // quantidade: número perto de "questões", depois de "quero/com/de", por
  // extenso, ou o primeiro número que não pareça ano; sempre entre 5 e 60
  const porExtenso = { cinco: 5, dez: 10, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60 };
  const achado = t.match(/ (\d{1,4}) (?:questoes|perguntas|itens) /)
    || t.match(/ (?:quero|com|de|simulado|monta|fazer|faca|gera|gerar) (\d{1,4}) /)
    || [...t.matchAll(/ (\d{1,4}) /g)].find(m => +m[1] < 1900 || +m[1] > 2100);
  if (achado) pedido.quantidade = +achado[1];
  else for (const [palavra, n] of Object.entries(porExtenso)) if (tem(t, palavra)) { pedido.quantidade = n; break; }
  if (pedido.quantidade != null) pedido.quantidade = Math.min(60, Math.max(5, pedido.quantidade));

  // dificuldade
  if (tem(t, 'facil', 'faceis', 'basico', 'basica')) pedido.nivel = 1;
  else if (tem(t, 'dificil', 'dificeis', 'avancado', 'avancada')) pedido.nivel = 3;
  else if (tem(t, 'media', 'medio', 'intermediario', 'intermediaria')) pedido.nivel = 2;

  // órgão/cargo, se existirem no banco
  for (const o of contexto.orgaos || []) if (o && limpo(o).trim().length > 2 && t.includes(limpo(o))) { pedido.orgao = o; break; }
  for (const c of contexto.cargos || []) if (c && limpo(c).trim().length > 2 && t.includes(limpo(c))) { pedido.cargo = c; break; }
  return pedido;
}
/* interpretarPedido:fim */

/* ---------- telas ---------- */
const aberto = c => c.classificacao ? c.classificacao === 'aberto' : c.fim >= hoje();
const edital = c => { const h = hoje(), breve = c.inicio && c.inicio > h, dias = Math.round((new Date(c.fim) - new Date(h)) / 864e5), livre = !aberto(c) || temPro();
  return `<article class="cartao edital"><a class="capa" href="#concurso-${esc(c.id)}" tabindex="-1" aria-hidden="true">${fotoConcurso(c)}<span class="selo ${aberto(c) ? '' : 'preto'}">${!aberto(c) ? 'Encerrado' : breve ? 'Abre em ' + data(c.inicio).slice(0, 5) : dias < 0 ? 'Em andamento' : dias ? `Faltam ${n1(dias, 'dia', 'dias')}` : 'Último dia'}</span></a><div class="miolo"><h3>${esc(c.nome)}</h3><span class="cinza">${esc(c.cargo)}</span><dl><div><dt>Vagas</dt><dd>${esc(c.vagas)}</dd></div><div><dt>Salário</dt><dd>${esc(c.salario)}</dd></div><div><dt>Banca</dt><dd>${esc(c.banca)}</dd></div><div><dt>Inscrição até</dt><dd>${data(c.fim)}</dd></div></dl><a class="bt ${livre ? '' : 'sol'}" href="#concurso-${esc(c.id)}">${livre ? 'Estudar' : ic('cadeado', 18) + 'Plano Pro'}</a></div></article>`; };
const TIPO_AULA = { video: 'Vídeo', pdf: 'PDF', lei: 'Texto da lei' };
const ytId = u => /(?:v=|youtu\.be\/|embed\/)([\w-]{11})/.exec(u)?.[1];
const cartaoAula = a => { const yt = a.tipo === 'video' && ytId(a.url), img = yt && !window.PREVIA ? `<img src="https://i.ytimg.com/vi/${yt}/mqdefault.jpg" alt="" loading="lazy">` : fotoMateria(a.materia), dentro = `${img}<span class="play">${ic(a.bloqueada ? 'cadeado' : yt ? 'toca' : 'edital', 26, yt && !a.bloqueada)}</span>`;
  return `<a class="cartao aula" href="${a.bloqueada && !temPro() ? '#planos' : '#aula-' + esc(a.id)}"><div class="capa">${dentro}</div><div class="miolo"><b>${esc(a.titulo)}</b><span class="peq cinza">${TIPO_AULA[a.tipo]} · ${esc(a.autor)}</span></div></a>`; };
const botaoCurso = id => { const s = S.eu.cursos.includes(id); return `<button class="${s ? '' : 'sol'}" data-c="seguirCurso" data-id="${esc(id)}">${s ? ic('certo') + 'Nos meus cursos · Remover' : 'Começar este curso'}</button>`; };
const confirmarRemoverCurso = nome => confirm(`Remover ${nome ? '"' + nome + '" ' : 'este curso '}dos seus cursos? Seu progresso nas questões continua salvo.`);
const cursosVazio = () => `<div class="vazio">${ic('edital', 34)}<h3>Você ainda não começou um curso</h3><p class="cinza">Escolha um edital e toque em "Começar este curso". Ele fica guardado aqui com o seu progresso.</p><a class="bt sol" href="#editais">Ver editais</a></div>`;
const botaoRemoverCurso = c => `<button class="liso mini remover-curso" data-c="removerCurso" data-id="${esc(c.id)}" data-nome="${esc(c.nome)}" aria-label="Remover ${esc(c.nome)} dos meus cursos">${ic('lixo', 16)}Remover</button>`;
const botaoVista = id => { const s = S.eu.vistas.includes(id); return `<button data-c="concluirAula" data-id="${esc(id)}" aria-pressed="${s}">${ic('certo')}${s ? 'Concluída' : 'Marcar como concluída'}</button>`; };
const linhaLei = a => `<a class="item" href="${a.bloqueada && !temPro() ? '#planos' : '#aula-' + esc(a.id)}">${ic(a.bloqueada ? 'cadeado' : 'edital', 24)}<span><b>${esc(a.titulo)}</b><br><span class="peq cinza">${TIPO_AULA[a.tipo]} · ${esc(a.autor)}</span></span>${ic('depois')}</a>`;
const capasNoticia = n => ['capa','mini','imagem'].map(k => n && n[k]).filter(v => /^(data:image\/|https:\/\/)/.test(v || ''));
const capaNoticia = n => capasNoticia(n)[0] || '';
const imgCapa = (n, extra='') => { const c = capasNoticia(n); return c.length ? `<img src="${esc(c[0])}"${c[1] ? ` data-reserva="${esc(c[1])}"` : ''} alt="" ${extra}>` : ''; };
const cartaoNoticia = n => `<a class="cartao noticia" href="#noticia-${esc(n.id)}"><div class="capa">${capaNoticia(n) ? imgCapa(n, 'loading="lazy"') : foto(n.foto) || ic('jornal', 44)}</div><div class="miolo"><span class="peq cinza">${quando(n.t)}</span><h3>${esc(n.titulo)}</h3><span class="cinza">${esc(n.resumo)}</span></div></a>`;
const casca = aba => `<section class="faixa casca"><div class="linha">${BizuFoto.avatar(S.eu.nome, S.eu.foto, 'grande', 'data-fp-eu')}<div><b class="nome">${esc(S.eu.nome)}</b><br><span class="cinza peq">${contadorPlano()}</span></div></div><nav class="guias" aria-label="Meu perfil">${[['perfil', 'Meus cursos'], ['simulados', 'Meus simulados'], ['perfil-favoritas', 'Favoritas'], ['cadernos', 'Cadernos'], ['painel', 'Desempenho'], ['conta', 'Conta']].map(([k, n]) => `<a href="#${k}" ${k === aba ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>${lembrete()}</section>`;
const DIAS = t => Math.ceil((t - Date.now()) / 864e5);
// Contador singelo do plano (perfil e Minha conta): plano, dias restantes
// e data de término. Assinatura ativa conta até a próxima cobrança.
const contadorPlano = () => { const e = S.eu; if (!e) return '';
  if (e.admin) return 'Admin (Pro liberado)';
  const fim = e.renova?.situacao === 'ativa' ? (e.renova.proxima || e.validade) : e.validade;
  if (e.total && fim) { const d = DIAS(fim);
    return e.renova?.situacao === 'ativa'
      ? `Plano Pro · renova em ${n1(Math.max(d, 0), 'dia', 'dias')} (${quando(fim)})`
      : d <= 0 ? `Plano Pro · termina hoje (${quando(fim)})`
      : `Plano Pro · ${d === 1 ? 'falta 1 dia' : `faltam ${d} dias`} · até ${quando(fim)}`; }
  if (!e.total && e.validade && DIAS(e.validade) <= 0) return `Plano Grátis · Pro venceu em ${quando(e.validade)}`;
  return e.total ? 'Plano Pro' : 'Plano Grátis'; };
// lembrete de renovação para quem paga mês a mês (banner no perfil)
const lembrete = () => { const e = S.eu; if (!e || e.admin || !e.validade) return ''; if (e.renova?.situacao === 'pausada') return aviso_('A cobrança no seu cartão falhou e a renovação está pausada.', 'Pagar de novo'); if (e.renova) return ''; const d = DIAS(e.validade); return e.total ? d <= 5 ? aviso_(d <= 1 ? 'Seu plano termina hoje ou amanhã.' : `Seu plano termina em ${d} dias.`, 'Renovar') : '' : d > -30 ? aviso_(`Seu plano venceu em ${quando(e.validade)}.`, 'Renovar') : ''; };
const aviso_ = (t, b) => `<div class="aviso-plano" style="margin:18px 0 0">${ic('relogio')}<span>${t}</span><a class="bt forte mini" href="#pagar">${b}</a></div>`;
/* Pop-up de vencimento: 1x por marco (7 dias, 3 dias e vencimento) por
   conta e por validade — renovou, a validade muda e os marcos voltam.
   Guardado no aparelho; fechar é fácil e não bloqueia o uso. Assinatura
   com renovação automática ativa não recebe (renova sozinha); pausada,
   manual (Pix/admin) e vencida recebem. Grátis que nunca teve Pro, não. */
const popVistos = new Set();
function checarVencimentoPlano() {
  const e = S?.eu; if (!e || e.admin || !e.validade) return;
  if (e.renova?.situacao === 'ativa') return;
  const d = DIAS(e.validade);
  const marco = e.total ? (d <= 3 ? 3 : d <= 7 ? 7 : null)
    : (d <= 0 && d > -30 ? 0 : null);
  if (marco === null) return;
  const chave = `bizu-plano-aviso:${e.id}:${e.validade}:${marco}`;
  if (popVistos.has(chave)) return;
  try { if (localStorage.getItem(chave)) { popVistos.add(chave); return; } } catch {}
  popVistos.add(chave);
  try { localStorage.setItem(chave, '1'); } catch {}
  const titulo = marco === 0 ? 'Seu Pro venceu' : marco === 3 ? 'Faltam só 3 dias do seu Pro' : 'Faltam 7 dias do seu Pro';
  const texto = marco === 0
    ? `Seu plano Pro venceu em ${quando(e.validade)}. Renove pra voltar a ter trilha, questões sem limite e tudo liberado.`
    : `Seu plano Pro ${d <= 1 ? 'termina hoje ou amanhã' : `termina em ${d} dias`}, em ${quando(e.validade)}. Renove agora e não perca o ritmo — o novo período começa depois do atual.`;
  document.querySelector('.plano-pop-fundo')?.remove();
  const fundo = document.createElement('div');
  fundo.className = 'plano-pop-fundo';
  fundo.innerHTML = `<div class="plano-pop" role="dialog" aria-label="${titulo}"><button type="button" class="liso plano-pop-x" aria-label="Fechar aviso">${ic('x', 20)}</button><span class="plano-pop-icone">${ic('relogio', 26)}</span><h2>${titulo}</h2><p class="cinza">${texto}</p><div class="linha"><a class="bt sol" href="#pagar">${marco === 0 ? 'Assinar o Pro' : 'Renovar o Pro'}</a><button type="button" class="plano-pop-fechar">Continuar estudando</button></div></div>`;
  const fechar = () => { fundo.remove(); removeEventListener('keydown', esc); };
  const esc = ev => { if (ev.key === 'Escape') fechar(); };
  fundo.addEventListener('click', ev => { if (ev.target === fundo || ev.target.closest('.plano-pop-x,.plano-pop-fechar,a')) fechar(); });
  addEventListener('keydown', esc);
  document.body.append(fundo);
}
const precisaEntrar = m => `<section class="faixa"><div class="vazio"><h2>${m}</h2><p class="cinza">É grátis e leva menos de um minuto.</p><div class="linha"><a class="bt sol" href="#cadastro">Criar conta grátis</a><a class="bt" href="#entrar">Já tenho conta</a></div></div></section>`;
// botão do Google (logo oficial em SVG) + divisor "ou", nas telas de entrar/cadastro
// aceite dos Termos/Privacidade: checkbox antes do Google e do form de cadastro;
// entrarGoogle e o envio "cadastrar" bloqueiam sem marcar (login por e-mail de
// conta já existente não passa pelo checkbox)
const aceiteTermosHTML = () => `<label class="lado aceite"><input id="aceite-termos" type="checkbox"><span>Li e aceito os <a href="termos.html" target="_blank" rel="noopener">Termos de Uso</a> e a <a href="privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a></span></label>`;
const exigirAceite = () => { const c = $('#aceite-termos'); if (c && !c.checked) { c.focus(); throw new Error('Para continuar, marque que leu e aceita os Termos de Uso e a Política de Privacidade.'); } };
const botaoGoogle = rotulo => `<button type="button" class="bt-google" data-c="entrarGoogle"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>${rotulo}</button><div class="ou" aria-hidden="true"><span>ou</span></div>`;

const telas = {
  async inicio() {
    // Ranking da semana compacto na página inicial, no lugar da caixa de
    // questão de exemplo — visitante (top 5 no hero) e logado (top 10 no
    // painel). Se falhar, a home aparece sem o bloco, sem quebrar.
    const rankingHTML = window.BizuRanking
      ? await window.BizuRanking.compacto({ S, api, esc, ic, n1, avisar }, S.eu ? 10 : 5).catch(() => '')
      : '';
    // logado: painel do aluno (painel-aluno.js); visitante: home de vendas
    const painelAluno = S.eu && window.BizuPainel ? await window.BizuPainel.tela({ S, api, esc, ic, hoje: hoje(), aberto, avatar: BizuFoto.avatar, cartaoNoticia, sliderNoticias: window.BizuNoticias ? n => window.BizuNoticias.html(n, { esc, quando }) : null, rankingHTML, metodo: window.BizuMetodo || null, avisar, estudar, ir }) : '';
    const novidades = await novidadesHTML();
    // logado (aluno ou admin): novidades + painel enxuto — carreiras, aulas,
    // editais e notícias completos moram nas abas próprias, sem repetir aqui.
    if (painelAluno) return novidades + painelAluno;
    // visitante: só o essencial — hero com números e ranking da semana,
    // Caveira, editais abertos em destaque, plano Pro resumido e notícia.
    return `<section class="faixa amarela abre"><div><h1>Bizu de quem estuda todo dia.</h1><p class="hero-apoio">Estude de graça para vestir a farda.</p><p>${n1(S.total, 'questão comentada', 'questões comentadas')} e ${n1(S.concursos.length, 'edital', 'editais')} para polícias, bombeiros, tribunais, Receita e Forças Armadas.</p><div class="linha"><a class="bt forte" href="#cadastro">Criar conta grátis</a><a class="bt" href="#questoes">Ver questões</a></div></div>${rankingHTML}</section>
    ${novidades}
    ${S.noticias.length && window.BizuNoticias ? `<section class="faixa clara"><div class="cabeca"><h2>Notícias em destaque</h2><a href="#noticias">Ver todas</a></div>${window.BizuNoticias.html(S.noticias, { esc, quando })}</section>` : ''}
    <section class="faixa amarela"><div class="cav-card"><img src="img/logo-128.png" alt="" width="84" height="84"><div class="pilha" style="gap:6px"><h2>Assistente Caveira</h2><p class="cinza">Peça o simulado do seu jeito — "20 de português estilo Vunesp difícil" — e ele monta com questões inéditas geradas por IA, com gabarito comentado. Grátis: 2 simulados por conta. No plano Pro, ilimitado.</p></div><a class="bt forte" href="#assistente">Montar meu simulado</a></div></section>
    <section class="faixa clara"><div class="cabeca"><h2>Editais abertos e em andamento</h2><a href="#editais">Ver todos</a></div><div class="cartoes quatro">${S.concursos.filter(aberto).slice(0, 4).map(edital).join('') || '<p>Nenhum edital aberto agora.</p>'}</div></section>
    <section class="faixa amarela"><div class="cabeca" style="margin:0;align-items:center"><div class="pilha" style="max-width:56ch"><h2>Plano Pro: ${reais(S.site.precos.mensal)} por mês${S.site.precos.anual > 0 ? ` ou ${reais(S.site.precos.anual)} por ano` : ''}</h2><p>No gratuito você estuda pelos editais passados. O Pro libera os editais abertos e em andamento, a trilha completa, questões sem limite e o Caveira ilimitado.</p></div><a class="bt forte" href="#planos">Ver como funciona</a></div></section>`;
  },

  async questoes() {
    const car = K.carreiras.find(c => c.id === F.carreira), { carreira, simuladoIds, nomeCaderno, avisoSimulado, voltar, ...f } = F;
    const lista = simuladoIds?.length ? { ids: simuladoIds } : await api('questoes', { filtros: { ...f, materias: car?.materias } });
    ids = lista.ids; feitasPos = new Set(lista.feitas || []); avisoPulo = '';
    // Abrir direto na primeira ainda não respondida (qualquer filtro/matéria/
    // assunto/curso/caderno). As feitas continuam atrás, no botão anterior,
    // travadas com a primeira tentativa. Quem pediu uma questão específica
    // (favorita, número, simulado do Caveira) chega nela: pularFeitas=false.
    if (pularFeitas && S.eu && ids.length && !simuladoIds?.length) {
      if (lista.primeiraNova != null) {
        if (lista.primeiraNova > 0) avisoPulo = `Você já resolveu ${n1(lista.primeiraNova, 'questão', 'questões')} desta lista — começamos na primeira nova. Volte com ‹ pra rever as feitas, ou treine as que errou na <a href="#revisao">revisão de erradas</a>.`;
        pos = lista.primeiraNova;
      } else if (!['erradas', 'certas', 'marcadas'].includes(F.situacao)) {
        pos = 0;
        avisoPulo = `Você já resolveu todas as ${n1(ids.length, 'questão', 'questões')} desta lista. 💀 Pra continuar evoluindo, refaça as que errou na <a href="#revisao">revisão de erradas</a> ou mude o filtro.`;
      }
    }
    pularFeitas = false;
    pos = Math.min(pos, Math.max(0, ids.length - 1));
    const m = S.materias[F.materia];
    const assuntosFiltro = (F.materia ? [F.materia] : Object.keys(S.materias).sort((a, b) => a.localeCompare(b, 'pt-BR'))).flatMap(mat => ordenarAssuntos(mat, Object.entries(S.materias[mat]?.assuntos || {})).map(([a, n]) => ({ mat, a, n })));
    const ativos = Object.entries(F).filter(([k, v]) => v && !['voltar', 'nomeCaderno', 'avisoSimulado'].includes(k)).length;
    setTimeout(abrirQuestao);
    return `<section class="faixa estudo">${voltar ? `<div class="voltar-linha"><a class="bt voltar-questoes" href="${esc(voltar.href)}">${ic('antes', 18)}${esc(voltar.rotulo)}</a></div>` : ''}<div class="titulo cabeca"><h1>${F.caderno || F.simuladoIds ? esc(F.nomeCaderno || 'Caderno') : 'Questões'}</h1><div class="linha">${F.caderno ? `<a class="bt" href="#caderno-${esc(F.caderno)}">Ver desempenho</a>` : `<a class="bt sol" href="#assistente"><img src="img/logo-128.png" alt="" width="22" height="22">Assistente Caveira</a><a class="bt" href="#bancas">Bancas anteriores</a><a class="bt" href="#revisao">Revisão de erradas</a>`}</div></div>${F.avisoSimulado ? `<div class="aviso-plano cav-aviso">${ic('relogio')}<span>${esc(F.avisoSimulado)} <a href="#simulados">Abrir Meus simulados</a></span></div>` : ''}${F.caderno ? `<aside class="filtros"><form data-f="filtrar"><label>Mostrar<select id="cad-situacao" data-m="situacaoCaderno">${opcoes([['novas', 'Por fazer'], ['erradas', 'Que errei'], ['certas', 'Que acertei']], F.situacao, 'Todas')}</select></label></form><button class="liso" data-c="limparFiltros">Sair do caderno</button></aside>` : ''}<details class="filtros" ${F.caderno ? 'hidden' : ''} ${innerWidth > 1024 ? 'open' : ''}><summary>${ic('filtro')}Filtros${ativos ? ` (${ativos})` : ''}</summary>
      <form data-f="filtrar" id="filtros">
      <label>Buscar<input id="f-busca" name="busca" type="search" value="${esc(F.busca)}" placeholder="Palavra ou número"></label>
      ${campoFiltro({ nome: 'carreira', rotulo: 'Carreira', placeholder: 'Pesquisar carreira', atual: F.carreira, vazio: 'Todas', lista: K.carreiras.map(c => [c.id, c.nome, n1(c.materias.length, 'matéria', 'matérias')]) })}
      ${campoFiltro({ nome: 'materia', rotulo: 'Matéria', placeholder: 'Pesquisar matéria', atual: F.materia, vazio: 'Todas', lista: (car ? car.materias.filter(m => S.materias[m]) : Object.keys(S.materias)).map(m => [m, m, n1(S.materias[m].questoes, 'questão', 'questões')]) })}
      <div class="busca-assunto"><span class="rotulo-filtro">Assunto</span><input id="f-assunto-busca" type="search" data-m="buscaAssunto" placeholder="Pesquisar assunto" autocomplete="off" aria-label="Pesquisar assunto"><input type="hidden" id="f-assunto" name="assunto" value="${esc(F.assunto || '')}">${F.assunto ? `<p class="assunto-atual">Assunto: <b>${esc(F.assunto)}${m?.assuntos[F.assunto] ? ` (${m.assuntos[F.assunto]})` : ''}</b> <button type="button" class="liso mini" data-c="escolherAssunto" data-m="${esc(F.materia || '')}" data-a="">Limpar</button></p>` : ''}<div class="lista-assuntos" hidden><button type="button" data-c="escolherAssunto" data-m="${esc(F.materia || '')}" data-a="" data-busca="todos os assuntos"><span>Todos os assuntos</span></button>${assuntosFiltro.map(x => `<button type="button" data-c="escolherAssunto" data-m="${esc(x.mat)}" data-a="${esc(x.a)}" data-busca="${esc(semAcento(x.mat + ' ' + x.a))}" ${F.materia === x.mat && F.assunto === x.a ? 'aria-current="true"' : ''}><span>${esc(x.a)}${F.materia ? '' : `<small>${esc(x.mat)}</small>`}</span><small>${n1(x.n, 'questão', 'questões')}</small></button>`).join('')}<p class="cinza peq nenhum-assunto" hidden>Nenhum assunto com esse nome. Tente outra palavra.</p></div></div>
      ${campoFiltro({ nome: 'banca', rotulo: 'Banca', placeholder: 'Pesquisar banca', atual: F.banca, vazio: 'Todas', lista: [...new Set([...K.bancas, ...S.bancas])] })}
      ${S.orgaos.length ? campoFiltro({ nome: 'orgao', rotulo: 'Órgão', placeholder: 'Pesquisar órgão', atual: F.orgao, vazio: 'Todos', lista: S.orgaos }) : ''}${S.cargos.length ? campoFiltro({ nome: 'cargo', rotulo: 'Cargo', placeholder: 'Pesquisar cargo', atual: F.cargo, vazio: 'Todos', lista: S.cargos }) : ''}${campoFiltro({ nome: 'origem', rotulo: 'Origem', placeholder: 'Pesquisar origem', atual: F.origem, vazio: 'Todas', lista: [['provas', 'Provas anteriores'], ['ineditas', 'Inéditas']] })}<div class="duas" style="grid-template-columns:1fr 1fr">${campoFiltro({ nome: 'ano', rotulo: 'Ano', placeholder: 'Pesquisar ano', atual: F.ano, vazio: 'Todos', lista: S.anos })}${campoFiltro({ nome: 'nivel', rotulo: 'Dificuldade', placeholder: 'Pesquisar nível', atual: F.nivel, vazio: 'Todas', lista: [[1, 'Fácil'], [2, 'Média'], [3, 'Difícil']] })}</div>${campoFiltro({ nome: 'tipo', rotulo: 'Tipo', placeholder: 'Pesquisar tipo', atual: F.tipo, vazio: 'Todos', lista: [['ME', 'Múltipla escolha', '', 'ME alternativas'], ['CE', 'Certo ou errado', '', 'CE']] })}
      ${S.eu ? campoFiltro({ nome: 'situacao', rotulo: 'Situação', placeholder: 'Pesquisar situação', atual: F.situacao, vazio: 'Todas', lista: [['novas', 'Não resolvidas'], ['erradas', 'Que errei'], ['certas', 'Que acertei'], ['marcadas', 'Favoritas']] }) : ''}
      ${ativos ? '<button type="button" class="liso" data-c="limparFiltros">Limpar filtros</button>' : ''}</form>
      <button class="mini" style="width:100%;margin-top:12px" data-c="novoCaderno">${ic('lista', 18)}Criar caderno com estes filtros</button></details>
      ${avisoPulo ? `<div class="aviso-plano">${ic('certo')}<span>${avisoPulo}</span></div>` : ''}<div id="palco">${ids.length ? '<p>Carregando questão…</p>' : '<div class="vazio"><h3>Nenhuma questão com esses filtros</h3><p class="cinza">Tire um dos filtros para ver mais.</p><button data-c="limparFiltros">Limpar filtros</button></div>'}</div></section>`;
  },

  // Bancas anteriores (bancas-anteriores.js): questões reais de provas já
  // aplicadas, só plano Pro (premium=true no banco; servidor barra free).
  bancas() {
    return window.BizuBancas ? window.BizuBancas.tela({ S, esc, ic, n1, estudar, api, avisar, garantirCpf })
      : `<section class="faixa"><div class="vazio"><h3>Bancas anteriores</h3><a class="bt sol" href="#questoes">Ver questões</a></div></section>`;
  },
  provas() { return telas.bancas(); },

  // Método (metodo.js): simulado cronometrado formato de prova e revisão
  // espaçada das erradas. Regras free/Total e cota são do servidor.
  async simulado() {
    if (!S.eu) return precisaEntrar('Entre para fazer o simulado cronometrado');
    return window.BizuMetodo ? window.BizuMetodo.telaSimulado({ S, api, esc, ic, n1, avisar, estudar, ir })
      : `<section class="faixa"><div class="vazio"><h3>Simulado cronometrado</h3><p class="cinza">Recurso carregando. Tente de novo em instantes.</p></div></section>`;
  },
  async revisao() {
    if (!S.eu) return precisaEntrar('Entre para revisar as questões que errou');
    return window.BizuMetodo ? window.BizuMetodo.telaRevisao({ S, api, esc, ic, n1, avisar, estudar, ir })
      : `<section class="faixa"><div class="vazio"><h3>Revisão de erradas</h3><p class="cinza">Recurso carregando. Tente de novo em instantes.</p></div></section>`;
  },
  async ranking() {
    return window.BizuRanking ? window.BizuRanking.tela({ S, api, esc, ic, n1, avisar })
      : `<section class="faixa"><div class="vazio"><h3>Ranking da semana</h3><p class="cinza">Recurso carregando. Tente de novo em instantes.</p></div></section>`;
  },
  // Trilha Bizurada (Pro) + Fórum (trilha-forum.js)
  async trilha() {
    return window.BizuTrilhaForum ? window.BizuTrilhaForum.telaTrilha({ S, api, esc, ic, n1, avisar, estudar, ir, temPro, reais, quando, avatar: BizuFoto.avatar })
      : `<section class="faixa"><div class="vazio"><h3>Trilha Bizurada</h3><p class="cinza">Recurso carregando. Tente de novo em instantes.</p></div></section>`;
  },
  async forum(id) {
    return window.BizuTrilhaForum ? window.BizuTrilhaForum.telaForum({ S, api, esc, ic, n1, avisar, estudar, ir, temPro, reais, quando, avatar: BizuFoto.avatar }, id)
      : `<section class="faixa"><div class="vazio"><h3>Fórum</h3><p class="cinza">Recurso carregando. Tente de novo em instantes.</p></div></section>`;
  },
  // Meu Mapa (mapa.js): mapa mental/cronograma do aluno. Gratis 1 mapa
  // + 1 PDF; Pro ilimitado; PDF sempre com marca d'agua (servidor manda).
  async mapa(id) {
    return window.BizuMapa ? window.BizuMapa.tela({ S, api, esc, ic, n1, avisar, estudar, ir, garantirCpf, materias: Object.keys(S.materias) }, id)
      : `<section class="faixa"><div class="vazio"><h3>Meu Mapa</h3><p class="cinza">Recurso carregando. Tente de novo em instantes.</p></div></section>`;
  },
  aulas(id) {
    const todas = materiasTodas(), m = todas.find(x => slug(x) === id), b = buscaAula.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const passa = a => (!tipoAula || (tipoAula === 'video') === (a.tipo === 'video')) && (!b || slug(a.titulo + ' ' + a.assunto + ' ' + a.materia).includes(slug(b)));
    const filtros = (extra = '') => `<form class="barra-filtro" data-f="buscarAula"><label>Pesquisar assunto ou aula<input id="aula-busca" name="busca" type="search" data-m="buscaAula" value="${esc(buscaAula)}" placeholder="Ex.: crase, infrações" autocomplete="off"></label><label>Matéria<select id="aula-materia" data-m="aulaMateria">${opcoes(todas.map(x => [slug(x), x]), id, 'Todas')}</select></label>${extra}<label>Formato<select id="aula-tipo" data-m="aulaTipo">${opcoes([['video', 'Vídeos'], ['pdf', 'PDFs e leis']], tipoAula, 'Todos')}</select></label><button class="sol">Buscar</button></form>`;
    if (!m) { const achou = b || tipoAula ? S.aulas.filter(passa) : null, grupos = achou && todas.map(x => [x, achou.filter(a => a.materia === x)]).filter(x => x[1].length);
      const assuntosAchados = b ? Object.keys(S.materias).sort((x, y) => x.localeCompare(y, 'pt-BR')).flatMap(mat => ordenarAssuntos(mat, Object.entries(S.materias[mat]?.assuntos || {})).filter(([a]) => casaAssunto(mat + ' ' + a, buscaAula)).map(([a, n]) => ({ mat, a, n }))) : [];
      const blocoAssuntos = assuntosAchados.length ? `<div class="bloco"><div class="cabeca"><h2>Assuntos encontrados</h2><span class="cinza peq">Toque pra resolver as questões do assunto</span></div><div class="indice">${assuntosAchados.map(x => `<button class="mini" data-c="treinar" data-m="${esc(x.mat)}" data-s="${esc(x.a)}">${esc(x.a)} · ${esc(x.mat)} (${x.n})</button>`).join('')}</div></div>` : '';
      return `<section class="faixa amarela"><div class="pilha"><h1>Aulas e PDFs</h1><p>Escolha a matéria e estude assunto por assunto.</p></div></section><section class="faixa">${filtros()}
      ${blocoAssuntos}${grupos ? grupos.map(([x, l]) => `<div class="bloco"><div class="cabeca"><h2>${esc(x)}</h2><a href="#aulas-${slug(x)}">Abrir matéria</a></div><div class="cartoes quatro">${l.map(cartaoAula).join('')}</div></div>`).join('') || (assuntosAchados.length ? '' : '<div class="vazio"><h3>Nada encontrado</h3><button data-c="limparAulas">Limpar busca</button></div>') : `<div class="bloco"><h2>Matérias</h2><div class="fotos">${todas.map(cartaoMateria).join('')}</div></div><div class="bloco"><h2>Por carreira</h2>${buscaLista(K.carreiras.length > 8, { alvo: '#lista-carreiras', rotulo: 'Pesquisar carreira', placeholder: 'Ex.: PRF, Polícia Militar, tribunais', singular: 'carreira', plural: 'carreiras', item: 'a.foto' })}<div class="fotos carreiras" id="lista-carreiras">${K.carreiras.map(cartaoCarreira).join('')}</div></div>`}</section>`; }
    const aulas = S.aulas.filter(a => a.materia === m), qs = S.materias[m]?.assuntos || {}, assuntos = ordenarAssuntos(m, [...new Set([...aulas.map(a => a.assunto), ...Object.keys(qs)])]).filter(a => aulas.some(x => x.assunto === a && passa(x)) || (!tipoAula && (!b || slug(a).includes(slug(b)))));
    return `<section class="topo-foto">${fotoMateria(m)}<div class="faixa"><a href="#aulas">Todas as matérias</a><h1>${esc(m)}</h1><div class="linha"><span>${n1(assuntos.length, 'assunto', 'assuntos')} · ${n1(aulas.length, 'aula', 'aulas')}</span>${S.materias[m] ? `<button class="sol" data-c="treinar" data-m="${esc(m)}">Resolver ${n1(S.materias[m].questoes, 'questão', 'questões')}</button>` : ''}</div></div></section>
    <section class="faixa">${filtros()}<div class="indice">${assuntos.map((a, i) => `<button class="mini" data-c="rolar" data-i="${i}">${esc(a)}${qs[a] ? ` (${qs[a]})` : ''}</button>`).join('')}</div>
    ${assuntos.map((a, i) => { const l = aulas.filter(x => x.assunto === a && passa(x)), v = l.filter(x => x.tipo === 'video'), d = l.filter(x => x.tipo !== 'video'); return `<div class="bloco assunto" id="a${i}"><div class="cabeca"><h2>${esc(a)}</h2>${qs[a] ? `<button class="mini" data-c="treinar" data-m="${esc(m)}" data-s="${esc(a)}">${n1(qs[a], 'questão', 'questões')}</button>` : ''}</div>${v.length ? `<div class="cartoes quatro">${v.map(cartaoAula).join('')}</div>` : ''}${d.map(linhaLei).join('')}${l.length ? '' : '<p class="cinza">Treine este assunto pelas questões comentadas.</p>'}</div>`; }).join('') || '<div class="vazio"><h3>Nada encontrado</h3><button data-c="limparAulas">Limpar busca</button></div>'}</section>`;
  },

  aula(id) {
    const a = S.aulas.find(x => x.id === id); if (!a) return telas.aulas(); const volta = '#aulas-' + slug(a.materia);
    if (a.bloqueada) return `<section class="faixa"><a href="${volta}">${esc(a.materia)}</a><div class="vazio" style="margin-top:16px">${temPro() ? `${ic('certo', 30)}<h2>${esc(a.titulo)}</h2><p class="cinza">Material exclusivo do Pro — já incluído no seu plano. Recarregue a página para abrir.</p>` : `${ic('cadeado', 30)}<h2>${esc(a.titulo)}</h2><p class="cinza">Este material faz parte do plano Pro.</p><a class="bt sol" href="#planos">Ver plano</a>`}</div></section>`;
    const v = ytId(a.url), l = S.aulas.filter(x => x.materia === a.materia), i = l.indexOf(a), qs = S.materias[a.materia]?.assuntos[a.assunto];
    if (a.tipo !== 'video') setTimeout(() => carregarMaterial(a));
    const player = a.tipo !== 'video' ? '<div id="leitor"><p>Abrindo…</p></div>' : v && !window.PREVIA ? `<div class="player"><iframe src="https://www.youtube-nocookie.com/embed/${v}?autoplay=1&rel=0&playsinline=1&hl=pt-BR" title="${esc(a.titulo)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>` : v ? `<div class="player">${fotoMateria(a.materia)}<div class="nota"><span class="play">${ic('toca', 30, 1)}</span><b>No site hospedado, o vídeo toca aqui</b><span>Esta prévia não permite carregar o YouTube.</span></div></div>` : '<p class="erro">O link deste vídeo não é do YouTube. Corrija em Administração, Aulas e PDFs.</p>';
    return `<section class="faixa sala"><div class="pilha"><a href="${volta}">${esc(a.materia)}</a><h1>${esc(a.titulo)}</h1><p class="cinza">${esc(a.assunto)} · ${TIPO_AULA[a.tipo]} · ${esc(a.autor)}</p>${player}<div class="linha">${S.eu ? botaoVista(a.id) : ''}${l[i - 1] && !l[i - 1].bloqueada ? `<a class="bt" href="#aula-${esc(l[i - 1].id)}">${ic('antes')}Anterior</a>` : ''}${l[i + 1] && !l[i + 1].bloqueada ? `<a class="bt forte" href="#aula-${esc(l[i + 1].id)}">Próxima${ic('depois')}</a>` : ''}${qs ? `<button class="sol" data-c="treinar" data-m="${esc(a.materia)}" data-s="${esc(a.assunto)}">Resolver ${n1(qs, 'questão', 'questões')}</button>` : ''}</div></div>
    <aside><h2>Nesta matéria</h2>${buscaLista(l.length > 10, { alvo: '#lista-aulas-materia', rotulo: 'Pesquisar aula nesta matéria', placeholder: 'Ex.: crase, infrações', singular: 'aula', plural: 'aulas', item: '.item' })}<div class="lista-aulas" id="lista-aulas-materia">${l.map(x => `<a class="item" href="${x.bloqueada && !temPro() ? '#planos' : '#aula-' + esc(x.id)}" ${x === a ? 'aria-current="page"' : ''}>${ic(x.bloqueada ? 'cadeado' : x.tipo === 'video' ? 'toca' : 'edital', 20)}<span><b>${esc(x.titulo)}</b><br><span class="peq cinza">${esc(x.assunto)}${S.eu?.vistas.includes(x.id) ? ' · concluída' : ''}</span></span></a>`).join('')}</div></aside></section>`;
  },

  carreira(id) {
    const c = K.carreiras.find(x => x.id === id); if (!c) return telas.aulas(); const e = S.concursos.filter(x => x.carreira === id).sort((a, b) => aberto(b) - aberto(a));
    return `<section class="topo-foto">${foto(id)}<div class="faixa"><a href="#aulas">Todas as aulas</a><h1>${esc(c.nome)}</h1><div class="linha"><button class="sol" data-c="porCarreira" data-id="${id}">Resolver questões da carreira</button></div></div></section><section class="faixa"><div class="cabeca"><h2>O que estudar</h2></div>${buscaLista(c.materias.length > 8, { alvo: '#carreira-materias', rotulo: 'Pesquisar matéria', placeholder: 'Ex.: português, direito penal', singular: 'matéria', plural: 'matérias', item: 'a.foto' })}<div class="fotos" id="carreira-materias">${c.materias.filter(m => materiasTodas().includes(m)).map(cartaoMateria).join('')}</div></section>${e.length ? `<section class="faixa clara"><div class="cabeca"><h2>Editais desta carreira</h2></div>${buscaLista(e.length > 6, { alvo: '#carreira-editais', rotulo: 'Pesquisar edital desta carreira', placeholder: 'Ex.: CFO, 2026', singular: 'edital', plural: 'editais', item: '.cartao' })}<div class="cartoes quatro" id="carreira-editais">${e.map(edital).join('')}</div></section>` : ''}`;
  },

  editais() {
    const GRUPOS = [['', 'Todas'], ['policial', 'Policial'], ['tribunais', 'Tribunais'], ['fiscal', 'Fiscal'], ['bancario', 'Bancário'], ['administrativo', 'Administrativo'], ['militar', 'Militar']];
    const grupoDe = c => ({ pm: 'policial', civil: 'policial', bombeiros: 'policial', prf: 'policial', pf: 'policial', policiapenal: 'policial', guarda: 'policial', tribunais: 'tribunais', fiscal: 'fiscal', bancario: 'bancario', administrativo: 'administrativo', exercito: 'militar', marinha: 'militar' }[c.carreira] || 'administrativo');
    const termos = semAcento(buscaEdital).split(/[^a-z0-9]+/).filter(Boolean);
    const casaBusca = c => { if (!termos.length) return true;
      const carreira = K.carreiras.find(x => x.id === c.carreira)?.nome || '';
      const texto = semAcento([c.nome, c.cargo, carreira, GRUPOS.find(([k]) => k === grupoDe(c))?.[1], c.banca, c.nivel, c.id, c.inicio, c.fim, c.prova].filter(Boolean).join(' '));
      const junto = texto.replace(/[^a-z0-9]/g, ''); // "PMES" acha "PM-ES"
      return termos.every(t => texto.includes(t) || junto.includes(t)); };
    const daAba = S.concursos.filter(c => (abaEdital === 'abertos' ? aberto(c) : !aberto(c)) && casaBusca(c));
    const ab = S.concursos.filter(aberto), pa = S.concursos.filter(c => !aberto(c)).reverse();
    const outraAba = S.concursos.filter(c => (abaEdital === 'abertos' ? !aberto(c) : aberto(c)) && casaBusca(c) && (!grupoEdital || grupoDe(c) === grupoEdital)).length;
    const l = daAba.filter(c => !grupoEdital || grupoDe(c) === grupoEdital);
    const chips = `<div class="cav-chips" style="margin:0 0 20px">${GRUPOS.map(([k, n]) => `<button class="chip" aria-pressed="${grupoEdital === k}" data-c="grupoEdital" data-k="${k}">${n} <small>${daAba.filter(c => !k || grupoDe(c) === k).length}</small></button>`).join('')}</div>`;
    const busca = `<form class="busca-edital" data-f="buscarEdital" role="search"><label>Buscar edital<input id="edital-busca" name="busca" type="search" data-m="buscaEdital" value="${esc(buscaEdital)}" placeholder="Ex.: CFO PMES, PRF, Receita 2026" autocomplete="off"></label>${buscaEdital ? '<button type="button" data-c="limparBuscaEdital">Limpar</button>' : ''}</form>${termos.length ? `<p class="cinza peq" role="status" style="margin:0 0 14px">${n1(l.length, 'edital encontrado', 'editais encontrados')} para “${esc(buscaEdital.trim())}” nos ${abaEdital}.</p>` : ''}`;
    const vazio = `<div class="vazio">${ic('edital', 34)}<h3>Nenhum edital encontrado</h3><p class="cinza">${termos.length ? `Nada para “${esc(buscaEdital.trim())}” nos editais ${abaEdital}${grupoEdital ? ' desta carreira' : ''}.` : 'Nenhum edital aqui por enquanto.'}</p><div class="linha">${termos.length && outraAba ? `<button class="sol" data-c="abaEdital" data-k="${abaEdital === 'abertos' ? 'passados' : 'abertos'}">Ver ${n1(outraAba, 'resultado', 'resultados')} nos ${abaEdital === 'abertos' ? 'passados' : 'abertos'}</button>` : ''}${termos.length || grupoEdital ? '<button data-c="limparBuscaEdital">Limpar busca e filtros</button>' : ''}</div></div>`;
    return `<section class="faixa amarela"><div class="pilha"><h1>Editais</h1><p>${temPro() ? 'Editais abertos, em andamento e passados — tudo liberado no seu plano Pro.' : abaEdital === 'abertos' ? 'Editais abertos e em andamento são do plano Pro. No gratuito você estuda pelos editais passados — um gostinho de como é o pago.' : 'Estude de graça pelos editais passados. Editais abertos e em andamento são do plano Pro.'}</p></div></section><section class="faixa"><div class="alterna" role="tablist"><button role="tab" aria-selected="${abaEdital === 'abertos'}" data-c="abaEdital" data-k="abertos">Abertos (${ab.length})</button><button role="tab" aria-selected="${abaEdital !== 'abertos'}" data-c="abaEdital" data-k="passados">Passados (${pa.length})</button></div>
    ${abaEdital === 'abertos' && !temPro() ? `<div class="aviso-plano">${ic('cadeado')}<span>Assine por ${reais(S.site.precos.mensal)} por mês para liberar os editais abertos e em andamento.</span><a class="bt forte mini" href="#planos">Ver plano</a></div>` : ''}${busca}${chips}<div class="cartoes">${l.map(edital).join('') || vazio}</div></section>`;
  },

  async concurso(id) {
    const c = S.concursos.find(x => x.id === id); if (!c) return telas.editais();
    const livre = !aberto(c) || temPro(); let t = null; if (livre && S.eu) t = await api('trilha', { id });
    return `<section class="topo-foto">${fotoConcurso(c)}<div class="faixa"><a href="#editais">Todos os editais</a><h1>${esc(c.nome)}</h1><p>${esc([c.cargo, c.banca, c.nivel && 'Nível ' + c.nivel.toLowerCase()].filter(Boolean).join(' · '))}</p>${livre && S.eu ? botaoCurso(c.id) : ''}</div></section>
    <section class="faixa amarela resumo"><div class="numeros">${[[c.vagas, 'vagas'], [c.salario, 'salário'], [data(c.fim), 'fim das inscrições'], [c.prova ? data(c.prova) : 'Ver edital', 'prova']].map(x => `<div><b>${esc(x[0])}</b>${x[1]}</div>`).join('')}</div></section>
    <section class="faixa"><div class="cabeca"><div class="pilha"><h2>Trilha de estudo</h2><p class="cinza">Matérias sugeridas. Confira o conteúdo do edital oficial antes de montar seu plano.</p></div>${c.fonte ? `<a href="${esc(c.fonte)}" target="_blank" rel="noopener">Fonte das informações</a>` : ''}</div>
    ${livre ? '' : `<div class="vazio" style="margin-bottom:24px">${ic('cadeado', 30)}<h3>Curso do plano Pro</h3><p class="cinza">Libere a trilha com seu progresso em cada matéria por ${reais(S.site.precos.mensal)} por mês.</p><a class="bt sol" href="#planos">Ver plano</a></div>`}${livre && !S.eu ? `<div class="vazio" style="margin-bottom:24px"><h3>Este curso é grátis</h3><p class="cinza">Entre para acompanhar seu progresso.</p><a class="bt sol" href="#cadastro">Criar conta grátis</a></div>` : ''}
    <div class="trilha">${c.materias.map((m, i) => { const e = t?.etapas[i]; return `<div class="etapa ${livre ? '' : 'fechada'}">${fotoMateria(m)}<div class="pilha"><h3>${i + 1}. ${esc(m)}</h3>${e ? `<div class="pista"><i class="v" style="width:${pc(e.certas, e.questoes)}%"></i><i class="x" style="width:${pc(e.feitas - e.certas, e.questoes)}%"></i></div><div class="linha"><button class="sol mini" data-c="treinar" data-m="${esc(m)}">Resolver (${e.feitas} de ${e.questoes})</button>${e.aulas.length ? `<a class="bt mini" href="#aulas-${slug(m)}">${n1(e.aulas.length, 'aula', 'aulas')}</a>` : ''}</div>` : `<p class="cinza peq">${[[S.materias[m]?.questoes, 'questão', 'questões'], [S.aulas.filter(a => a.materia === m).length, 'aula', 'aulas']].filter(x => x[0]).map(x => n1(...x)).join(' e ')}</p>`}</div></div>`; }).join('')}</div></section>`;
  },

  noticias() { return `<section class="faixa amarela"><h1>Notícias</h1></section><section class="faixa">${buscaLista(S.noticias.length > 6, { alvo: '#lista-noticias', rotulo: 'Pesquisar notícia', placeholder: 'Ex.: PMES, edital, idade', singular: 'notícia', plural: 'notícias', item: '.noticia' })}<div class="cartoes" id="lista-noticias">${S.noticias.map(cartaoNoticia).join('') || '<p>Nenhuma notícia publicada ainda.</p>'}</div></section>`; },
  async noticia(id) {
    const n = await api('noticia', { id }), img = capaNoticia(n) ? imgCapa(n) : foto(n.foto);
    return `<article class="faixa artigo"><a href="#noticias">Todas as notícias</a><h1>${esc(n.titulo)}</h1><p class="cinza">${quando(n.t)}</p>${img}<div class="artigo-texto">${window.BizuTexto ? BizuTexto.artigo(n.texto, { esc, fotos: n.fotos }) : `<p>${esc(n.texto)}</p>`}</div>${n.fonte ? `<a href="${esc(n.fonte)}" target="_blank" rel="noopener">Ver a fonte</a>` : ''}</article>`;
  },
  menu() { const secoes = [
      ['Estudar', [...MENU_GRUPOS[0].itens.map(x => [x[0], x[1], x[2]]),
        ['simulados', 'Meus simulados', 'relogio'], ['cadernos', 'Meus cadernos', 'lista'],
        ['perfil-favoritas', 'Questões favoritas', 'marca'], ['painel', 'Meu desempenho', 'painel']]],
      ['Concursos', MENU_GRUPOS[1].itens.map(x => [x[0], x[1], x[2]])],
      ['Comunidade', [['forum', 'Fórum — dúvidas e papo com alunos', 'forum'], ['ranking', 'Ranking da semana', 'painel']]],
      ['Planos', [['planos', 'Planos', 'estrela']]],
      ['Minha conta', [...(S.eu?.admin ? [['admin', 'Administração', 'cadeado']] : []),
        ['perfil', 'Meu perfil e cursos', 'pessoa'],
        ...(S.eu ? [] : [['entrar', 'Entrar ou criar conta', 'pessoa']])]]];
    return `<section class="faixa"><h1>Menu</h1>${secoes.map(([titulo, itens]) =>
      `<h2 class="menu-secao">${titulo}</h2><div>${itens.map(x => `<a class="item grande" href="#${x[0]}">${ic(x[2], 24)}<b>${x[1]}</b>${ic('depois')}</a>`).join('')}</div>`).join('')}</section>`; },
  creditos() { return `<section class="faixa artigo"><h1>Créditos das fotos</h1><p>Fotos recortadas para o site; autor e licença de cada uma abaixo.</p>${buscaLista(K.creditos.length > 8, { alvo: '#lista-creditos', rotulo: 'Pesquisar crédito', placeholder: 'Ex.: PRF, bombeiros', singular: 'crédito', plural: 'créditos', item: '.item' })}<div id="lista-creditos">${K.creditos.map(c => `<div class="item"><b>${c[0]}</b><span>${c[1]}</span><span class="cinza peq">${c[2]}</span></div>`).join('')}</div></section>`; },

  async assistente() {
    const cabeca = `<div class="cav-topo"><img src="img/logo-128.png" alt="" width="76" height="76"><div class="pilha" style="gap:6px"><h1>Assistente Caveira</h1><p class="cinza">Peça o simulado do seu jeito — matéria, quantidade, banca e dificuldade — e eu monto com questões inéditas geradas por IA — se a IA estiver fora do ar, monto do banco de questões. Gabarito comentado ao responder.</p></div></div>`;
    if (!S.eu) return `<section class="faixa cav">${cabeca}<div class="vazio" style="margin-top:24px"><h2>Entre para montar seu simulado</h2><p class="cinza">Com a conta grátis você ganha <b>2 simulados do Caveira</b> para usar quando quiser. No plano Pro, é ilimitado.</p><div class="linha"><a class="bt sol" href="#cadastro">Criar conta grátis</a><a class="bt" href="#entrar">Já tenho conta</a></div></div></section>`;
    if (!CAV || CAV.usuario !== S.eu.id) CAV = cavNovo();
    if (!CAV.status && !CAV.erroStatus) {
      try { CAV.status = await api('assistenteStatus'); }
      catch (e) { if (e.codigo === 'entrar') return precisaEntrar('Entre para usar o Assistente Caveira'); CAV.erroStatus = e.message; }
    }
    const st = CAV.status, p = CAV.pedido, acabou = st && !st.total && !temPro() && st.usosRestantes <= 0;
    if (CAV.erroStatus) return `<section class="faixa cav">${cabeca}<div class="vazio" style="margin-top:24px"><h2>O Caveira não respondeu</h2><p class="cinza">${esc(CAV.erroStatus)}</p><button class="sol" data-c="cavTentar">Tentar de novo</button></div></section>`;
    if (acabou) return `<section class="faixa cav">${cabeca}<p class="cav-contador">${cavContador(st)}</p>${cavPaywallHTML(st)}</section>`;
    const bancas = [...new Set([...K.bancas, ...S.bancas])].filter(b => S.bancas.includes(b));
    return `<section class="faixa cav">${cabeca}
    <p class="cav-contador">${cavContador(st)}${st?.total || temPro() ? '' : ' · o uso só é gasto ao gerar'}</p>
    <div class="cav-chat">
      ${cavFala(`Fala, ${esc(S.eu.nome.split(' ')[0])}! Escreve o simulado do seu jeito ou toca nas opções. Montar o pedido não gasta uso — só o botão <b>Gerar simulado</b>, lá embaixo. Depois de gerar, você cai direto nele e ele fica salvo em <b>Meu perfil → Meus simulados</b>.`)}
      <form data-f="cavTexto" class="cav-form"><label class="cav-rotulo" for="cav-texto">Pedir escrevendo</label><div class="cav-linha"><input id="cav-texto" name="texto" maxlength="300" value="${esc(CAV.texto)}" placeholder="Ex.: quero 20 de português estilo Vunesp difícil"><button class="forte">Interpretar</button></div></form>
      ${CAV.recado ? cavFala(esc(CAV.recado)) : ''}
      ${cavFala('É para alguma carreira? <span class="cinza">(opcional — sem marcar matéria, vem das matérias dela; marcando matéria, vem SÓ dela)</span>')}
      <div class="cav-chips">${K.carreiras.map(c => cavChip('cavCarreira', c.id, esc(c.nome), p.carreira === c.id)).join('')}</div>
      ${cavFala('Quais matérias? <span class="cinza">Pode marcar várias — ou nenhuma, para vir de todas.</span>')}
      <div class="cav-chips">${Object.keys(S.materias).map(m => cavChip('cavMateria', m, `${esc(m)} <small>${S.materias[m].questoes}</small>`, p.materias.includes(m))).join('')}</div>
      ${cavFala('Quantas questões?')}
      <div class="cav-chips">${[10, 20, 30, 50].map(n => cavChip('cavQtd', n, n, p.quantidade === n)).join('')}</div>
      ${cavFala('Alguma banca ou estilo de prova?')}
      <div class="cav-chips">${cavChip('cavBanca', '', 'Tanto faz', !p.banca)}${bancas.map(b => cavChip('cavBanca', b, esc(b), p.banca === b)).join('')}</div>
      ${cavFala('E a dificuldade?')}
      <div class="cav-chips">${cavChip('cavNivel', 0, 'Tanto faz', !p.nivel)}${[1, 2, 3].map(n => cavChip('cavNivel', n, NIVEL[n], p.nivel === n)).join('')}</div>
    </div>
    <div class="caixa cav-resumo"><div class="pilha" style="gap:4px"><b>Vai gerar: ${esc(cavResumo(p))}</b><span class="peq cinza">${st?.total || temPro() ? 'Ilimitado no seu plano Pro. ' : `Ao gerar, você usa 1 dos seus ${st.usosRestantes} usos grátis restantes. `}As questões são inéditas, geradas por IA na hora (máximo de 30 por simulado); se a IA estiver fora do ar, monto do banco real, preferindo as que você ainda não respondeu${st?.total || temPro() ? ', incluindo as exclusivas do Pro' : ''}.${temPro() ? '' : ' A cota diária de respostas do plano grátis continua valendo ao responder.'}</span></div>
    ${CAV.erro ? `<p class="erro" role="alert">${esc(CAV.erro)}</p>` : ''}
    <div class="linha"><button class="sol cav-gerar" data-c="cavGerar" ${CAV.gerando ? 'disabled' : ''}><img src="img/logo-128.png" alt="" width="24" height="24">${CAV.gerando ? 'Montando…' : 'Gerar simulado'}</button><button class="liso" data-c="cavLimpar">Limpar pedido</button></div></div>
    ${cavHistoricoHTML(st)}</section>`;
  },

  async simulados() {
    if (!S.eu) return precisaEntrar('Entre para ver seus simulados');
    const [cav, cron] = await Promise.all([
      api('assistenteStatus').catch(() => null),
      api('simuladoStatus').catch(() => null),
    ]);
    const itens = [];
    for (const h of cav?.historico || []) { const p = h.pedido || {}, car = K.carreiras.find(c => c.id === p.carreira);
      itens.push({ quando: h.criadoEm, tipo: 'Caveira', titulo: h.titulo || 'Simulado Caveira',
        sub: [n1(h.total, 'questão', 'questões'), p.materias?.length ? p.materias.slice(0, 2).join(', ') + (p.materias.length > 2 ? '…' : '') : car?.nome, p.foco, p.banca, p.fonte === 'ia' ? '✨ IA' : '📚 banco'].filter(Boolean).join(' · '),
        acao: `${h.cadernoId ? `<button class="sol mini" data-c="abrirCaderno" data-id="${esc(h.cadernoId)}" data-n="${esc(h.titulo || 'Simulado Caveira')}">Abrir</button><a class="bt mini" href="#caderno-${esc(h.cadernoId)}">Desempenho</a>` : ''}<button class="liso mini" data-c="cavExcluirSimulado" data-id="${esc(h.id)}" aria-label="Excluir ${esc(h.titulo || 'este simulado')}">Excluir</button>` }); }
    if (cron?.aberto) itens.push({ quando: Date.now(), tipo: 'Cronometrado', titulo: cron.aberto.titulo || 'Simulado em andamento', sub: 'Em andamento — continue de onde parou', acao: `<a class="bt sol mini" href="#simulado">Continuar</a><button class="liso mini" data-c="cronExcluirSimulado" data-id="${esc(cron.aberto.id)}" data-aberto="1" aria-label="Excluir ${esc(cron.aberto.titulo || 'este simulado')}">Excluir</button>` });
    for (const h of cron?.historico || []) itens.push({ quando: h.entregueEm || h.criadoEm || 0, tipo: 'Cronometrado', titulo: h.titulo || 'Simulado cronometrado',
      sub: [`${h.certas || 0}/${h.total || 0} certas`, h.percentual != null ? h.percentual + '%' : '', h.nota != null ? 'nota ' + Number(h.nota).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '', h.situacao && h.situacao !== 'entregue' ? h.situacao : 'entregue'].filter(Boolean).join(' · '),
      acao: `<a class="bt mini" href="#simulado">Ver</a><button class="liso mini" data-c="cronExcluirSimulado" data-id="${esc(h.id)}" aria-label="Excluir ${esc(h.titulo || 'este simulado')}">Excluir</button>` });
    itens.sort((a, b) => (b.quando || 0) - (a.quando || 0));
    return `${casca('simulados')}<section class="faixa"><div class="cabeca"><div class="pilha"><h1>Meus simulados</h1><p class="cinza">Tudo num lugar só: os do Assistente Caveira e os cronometrados, do mais novo pro mais antigo.</p></div><div class="linha"><a class="bt sol" href="#assistente">Novo com o Caveira</a><a class="bt" href="#simulado">Novo cronometrado</a></div></div>
      ${itens.length ? `${buscaLista(itens.length > 8, { alvo: '#meus-simulados', rotulo: 'Pesquisar simulado', placeholder: 'Ex.: Caveira, cronometrado, português', singular: 'simulado', plural: 'simulados', item: '.item' })}<div class="bloco" id="meus-simulados">${itens.map(i => `<div class="item"><span><b>${esc(i.titulo)}</b> <span class="selo preto">${i.tipo}</span><br><span class="peq cinza">${i.quando ? quando(i.quando) + ' · ' : ''}${esc(i.sub)}</span></span>${i.acao}</div>`).join('')}</div>`
        : '<div class="vazio"><h3>Nenhum simulado ainda</h3><p class="cinza">Gere um com o Assistente Caveira ou faça um cronometrado — eles ficam guardados aqui.</p></div>'}</section>`;
  },

  planos() {
    const p = S.site.precos, s = S.site, li = (t, ok = 1) => `<li class="${ok ? '' : 'cinza'}">${ic(ok ? 'certo' : 'x')}<span>${t}</span></li>`;
    return `<section class="faixa"><div class="pilha" style="margin-bottom:26px"><h1>Planos</h1><p class="cinza">${temPro() ? 'Você já tem o plano Pro ativo — tudo liberado. 💀' : 'No gratuito você prova o método pelos editais passados. O Pro é pra encarar um edital aberto com tudo: ponto fraco, revisão completa e simulado de verdade.'}</p></div><div class="planos"><div class="caixa"><h2>Grátis</h2><p class="preco">R$ 0</p><p class="cinza peq">Um gostinho pra começar</p><ul>${li(`${s.limiteDiario} questões por dia, com gabarito comentado`)}${li('Cursos dos editais passados')}${li('Videoaulas e PDFs gratuitos')}${li('Meta do dia e sequência de dias')}${li('Revisão das erradas: até 5 por dia')}${li('1 simulado cronometrado por semana (até 20 questões, com nota)')}${li('2 simulados do Assistente Caveira')}${li('1 mapa de estudos (Meu Mapa) com 1 PDF')}${s.cadernosGratis > 0 ? li(n1(s.cadernosGratis, 'caderno de questões', 'cadernos de questões')) : ''}${li('Trilha Bizurada: estudo ordenado dia a dia', 0)}${li('Seu ponto fraco por matéria e tópico', 0)}${li('Mapa de progresso e estatísticas detalhadas', 0)}${li('Revisão completa separada por curso e caderno', 0)}${li('Editais abertos e em andamento', 0)}${li('Questões exclusivas e Bancas anteriores com PDF', 0)}${s.cadernosGratis > 0 ? '' : li('Criar cadernos', 0)}</ul>${S.eu ? `<span class="cinza">${temPro() ? 'Incluído no seu plano' : 'Seu plano atual'}</span>` : '<a class="bt" href="#cadastro">Criar conta grátis</a>'}</div>
    <div class="caixa amarela"><h2>Pro</h2><div><p class="preco">${reais(p.mensal)}</p><p>por mês${p.anual > 0 ? `, ou ${reais(p.anual)} por ano` : ''}</p></div><p class="peq"><b>Tudo do grátis, sem teto — e o método completo:</b></p><ul>${li('Seu ponto fraco por matéria e tópico, com treino direto nele')}${li('Mapa completo de progresso e estatísticas detalhadas')}${li('Revisão das erradas completa, separada por curso, caderno e simulado')}${li('Meta diária ajustável e histórico de 14 dias')}${li('Simulados ilimitados: treino rápido e prova completa de 80 a 120 questões, até 5 horas e com redação, desempenho por matéria e revisão comentada')}${li('Trilha Bizurada de 90 dias: apostila completa do dia, vídeos e questões, com edital verticalizado')}${li('Editais abertos e em andamento, com a trilha completa')}${li('Questões sem limite diário')}${li('Questões exclusivas')}${li('Bancas anteriores com prova e gabarito em PDF')}${li('Assistente Caveira ilimitado')}${li('Meu Mapa ilimitado: cronogramas e trilhas com PDF')}${li('Cadernos com filtro por banca, ano, órgão, cargo e matéria')}</ul>${S.eu?.renova ? `<b>${S.eu.renova.situacao === 'ativa' ? 'Ativo, com renovação automática' : 'Renovação pausada'}</b><a class="bt" href="#conta">Ver minha conta</a>` : temPro() && !S.eu.validade ? '<b>Ativo na sua conta</b>' : `${S.eu?.total ? `<b>Ativo até ${quando(S.eu.validade)}</b>` : ''}${S.eu?.admin ? '' : `<div class="linha"><button class="forte" data-c="irPagar" data-p="mensal">${S.eu?.total ? 'Renovar' : 'Assinar'}</button>${p.anual > 0 ? `<button data-c="irPagar" data-p="anual">${S.eu?.total ? 'Renovar por um ano' : 'Assinar anual'}</button>` : ''}</div>`}`}</div></div>
    <div class="bloco"><h2>Como funciona</h2><div class="dupla" style="margin-top:16px">${S.pagamento.ativo ? '<div><h3>Pix</h3><p class="cinza">Cada pagamento libera 30 dias. Não renova sozinho: quando acabar, você paga de novo se quiser.</p></div><div><h3>Cartão</h3><p class="cinza">No crédito, você pode ligar a renovação automática e cancelar quando quiser. Também dá para pagar um mês só, no crédito ou no débito aceito pelo Mercado Pago.</p></div>' : `<div><h3>Como pago?</h3><p class="cinza">Toque em Assinar e pague pela opção que aparecer. O acesso é liberado depois que o pagamento é conferido.</p></div><div><h3>Renova sozinho?</h3><p class="cinza">Não. Cada pagamento libera 30 dias${p.anual > 0 ? ' no plano mensal ou 365 no anual' : ''}. Para continuar, é só assinar de novo.</p></div>`}</div></div></section>`;
  },

  async perfil(aba) {
    if (!S.eu) return precisaEntrar('Entre para ver seus cursos e questões favoritas');
    const p = await api('perfil'), barra = (a, b) => `<div class="pista" style="width:100%"><i class="am" style="width:${pc(a, b)}%"></i></div>`;
    if (aba === 'favoritas') { const ms = [...new Set(p.favoritas.map(q => q.materia))]; return `${casca('perfil-favoritas')}<section class="faixa"><div class="cabeca"><div class="pilha"><h1>Questões favoritas</h1><p class="cinza">${p.favoritas.length ? n1(p.favoritas.length, 'questão salva', 'questões salvas') : 'Toque na estrela de uma questão para guardar aqui.'}</p></div>${p.favoritas.length ? '<button class="sol" data-c="situacao" data-s="marcadas">Resolver todas</button>' : '<a class="bt sol" href="#questoes">Ir para as questões</a>'}</div>
      ${buscaLista(p.favoritas.length > 8, { alvo: '#lista-favoritas', rotulo: 'Pesquisar questão favorita', placeholder: 'Ex.: crase, Q123, português', singular: 'questão favorita', plural: 'questões favoritas', item: '.fav', grupo: '.bloco' })}<div id="lista-favoritas">${ms.map(m => { const l = p.favoritas.filter(q => q.materia === m); return `<div class="bloco"><h2>${esc(m)}</h2>${l.map(q => `<div class="fav" data-busca-texto="${esc(q.materia + ' ' + q.assunto + ' Q' + q.id + ' ' + q.enunciado)}"><button class="estrela" data-c="desfavoritar" data-id="${esc(q.id)}" aria-label="Retirar das favoritas">${ic('marca', 22, 1)}</button><button class="abre-fav" data-c="abrirFavorita" data-id="${esc(q.id)}"><span class="peq cinza">${esc(q.assunto)} · Q${esc(q.id)}</span><b>${esc(q.enunciado)}${q.enunciado.length >= 160 ? '…' : ''}</b></button><span class="selo ${q.resultado === null ? '' : q.resultado ? 'ok' : 'nao'}">${q.resultado === null ? 'Não resolvida' : q.resultado ? 'Acertou' : 'Errou'}</span></div>`).join('')}</div>`; }).join('')}</div></section>`; }
    return `${casca('perfil')}<section class="faixa"><div class="cabeca"><h1>Meus cursos</h1><a class="bt" href="#editais">Escolher curso</a></div>
      ${p.cursos.length ? `${buscaLista(p.cursos.length > 6, { alvo: '#meus-cursos', rotulo: 'Pesquisar curso', placeholder: 'Ex.: CFO PMES, PRF', singular: 'curso', plural: 'cursos', item: '.cartao' })}<div class="cartoes" id="meus-cursos">${p.cursos.map(c => `<article class="cartao" data-curso="${esc(c.id)}" data-busca-texto="${esc(c.nome + ' ' + c.id + ' ' + (c.carreira || ''))}"><a class="capa" href="#concurso-${esc(c.id)}" tabindex="-1" aria-hidden="true">${fotoConcurso(c)}${c.prova && c.prova >= hoje() ? `<span class="selo">Prova ${data(c.prova)}</span>` : ''}</a><div class="miolo"><h3>${esc(c.nome)}</h3><span class="peq cinza">${c.feitas} de ${n1(c.questoes, 'questão', 'questões')} · ${c.vistas} de ${n1(c.aulas, 'aula', 'aulas')}</span>${barra(c.feitas + c.vistas, c.questoes + c.aulas)}${c.bloqueado && !temPro() ? `<p class="peq">Seu acesso a este curso terminou. Assine para continuar.</p><div class="linha"><a class="bt sol mini" href="#planos">Ver plano</a>${botaoRemoverCurso(c)}</div>` : `<div class="linha">${c.proxima ? `<button class="sol mini" data-c="treinar" data-m="${esc(c.proxima)}">Continuar</button>` : ''}<a class="bt mini" href="#concurso-${esc(c.id)}">Abrir curso</a>${botaoRemoverCurso(c)}</div>${c.proxima ? `<span class="peq cinza">Próximo passo: ${esc(c.proxima)}</span>` : ''}`}</div></article>`).join('')}</div>` : cursosVazio()}
      ${p.materias.length ? `<div class="bloco"><h2>Matérias em andamento</h2>${buscaLista(p.materias.length > 8, { alvo: '#materias-andamento', rotulo: 'Pesquisar matéria em andamento', placeholder: 'Ex.: português, penal', singular: 'matéria', plural: 'matérias', item: '.etapa' })}<div class="trilha" id="materias-andamento">${p.materias.map(m => `<div class="etapa">${fotoMateria(m.materia)}<div class="pilha"><h3>${esc(m.materia)}</h3><span class="peq cinza">${m.feitas} de ${m.questoes} questões${m.aulas ? ` · ${m.vistas} de ${n1(m.aulas, 'aula', 'aulas')}` : ''}</span>${barra(m.feitas + m.vistas, m.questoes + m.aulas)}<div class="linha"><button class="sol mini" data-c="treinar" data-m="${esc(m.materia)}">Questões</button>${m.aulas ? `<a class="bt mini" href="#aulas-${slug(m.materia)}">Aulas</a>` : ''}</div></div></div>`).join('')}</div></div>` : ''}
      ${p.favoritas.length ? `<div class="bloco"><div class="cabeca"><h2>Favoritas recentes</h2><a href="#perfil-favoritas">Ver todas (${p.favoritas.length})</a></div>${p.favoritas.slice(0, 3).map(q => `<div class="fav"><span class="estrela">${ic('marca', 22, 1)}</span><button class="abre-fav" data-c="abrirFavorita" data-id="${esc(q.id)}"><span class="peq cinza">${esc(q.materia)} · ${esc(q.assunto)}</span><b>${esc(q.enunciado)}${q.enunciado.length >= 160 ? '…' : ''}</b></button></div>`).join('')}</div>` : ''}</section>`;
  },

  async painel() {
    if (!S.eu) return precisaEntrar('Entre para ver seu desempenho');
    const p = await api('painel'), metodo = window.BizuMetodo ? await api('metodoResumo').catch(() => null) : null, max = Math.max(1, ...p.semana.map(d => d.certas + d.erradas));
    return `${casca('painel')}<section class="faixa amarela"><div class="cabeca"><h1>Meu desempenho</h1><div class="linha"><a class="bt forte" href="#questoes" data-c="limparFiltros">Resolver questões</a></div></div><div class="caixa resumo-rosca">${rosca(p.certas, p.erradas, p.total, 200)}<div><h2>${n1(p.total, 'questão resolvida', 'questões resolvidas')}</h2>${legenda(p.certas, p.erradas, p.total)}</div></div></section>
    ${p.pedido ? `<section class="faixa" style="padding-bottom:0"><div class="caixa linha entre"><span><b>Pagamento em análise.</b> Plano ${p.pedido.periodo}, ${reais(p.pedido.valor)}.</span><button class="mini" data-c="assinar" data-p="${p.pedido.periodo}">Ver como pagar</button></div></section>` : ''}
    <section class="faixa dupla"><div><h2>${p.historicoBloqueado ? 'Hoje' : 'Últimos 14 dias'}</h2><p class="cinza" style="margin:6px 0 18px">${p.sequencia ? `${n1(p.sequencia, 'dia seguido', 'dias seguidos')} estudando` : 'Resolva uma questão hoje para começar uma sequência'}${p.cota ? ` · ${p.cota.usadas} de ${p.cota.limite} questões grátis hoje` : ''}</p><div class="dias" role="img" aria-label="Questões por dia: ${p.semana.map(d => `${data(d.dia).slice(0, 5)}, ${d.certas} certas e ${d.erradas} erradas`).join('; ')}">${p.semana.map(d => `<div>${d.certas + d.erradas || ''}<i class="x" style="height:${d.erradas / max * 74}%"></i><i class="v" style="height:${d.certas / max * 74}%"></i><span>${d.dia.slice(8)}</span></div>`).join('')}</div><div class="linha peq cinza" style="margin-top:10px"><i class="v" style="width:12px;height:12px;border-radius:3px"></i>certas<i class="x" style="width:12px;height:12px;border-radius:3px"></i>erradas</div></div>
    <div><h2>Por matéria</h2>${p.materiasBloqueadas && !temPro() ? `<div class="vazio">${ic('cadeado', 28)}<h3>Seu ponto fraco está pronto — desbloqueie no Pro</h3><p class="cinza">Desempenho por matéria e tópico, histórico de 14 dias e estatísticas detalhadas são do plano Pro.</p><a class="bt sol" href="#planos">Desbloquear meu ponto fraco</a></div>` : p.materiasBloqueadas ? `<div class="vazio">${ic('certo', 28)}<h3>Ponto fraco já incluído no seu plano Pro</h3><p class="cinza">Responda algumas questões e seu desempenho por matéria aparece aqui.</p></div>` : `<div class="mats uma">${Object.entries(p.materias).map(([m, x]) => ({ materia: m, ...x, total: x.certas + x.erradas })).sort((a, b) => pc(a.certas, a.total) - pc(b.certas, b.total)).map(m => linhaMateria(m, `<button class="mini" data-c="treinar" data-m="${esc(m.materia)}">Treinar</button>`)).join('') || '<p class="cinza">Suas matérias aparecem aqui depois da primeira resposta.</p>'}</div>`}</div></section>
    ${metodo ? window.BizuMetodo.secaoPainelHTML(metodo, { S, api, esc, ic, n1, avisar, estudar, ir }) : ''}
    <section class="faixa junto dupla"><div><h2>Continuar de onde faz falta</h2><div style="margin-top:10px">${[['erradas', 'Refazer as que errei', p.refazer], ['marcadas', 'Questões favoritas', p.marcadas], ['novas', 'Ainda não resolvidas', p.banco - p.diferentes]].map(x => `<a class="item" href="#questoes" data-c="situacao" data-s="${x[0]}"><b style="font-size:24px;min-width:44px">${x[2]}</b><span>${x[1]}</span>${ic('depois')}</a>`).join('')}<a class="item" href="#cadernos"><b style="min-width:44px">${ic('lista', 24)}</b><span>Meus cadernos</span>${ic('depois')}</a></div></div>
    <div><h2>Últimas respostas</h2><div style="margin-top:10px">${p.recentes.map(r => `<a class="item" href="#questoes" data-c="abrirNumero" data-id="${esc(r.id)}"><span class="bola ${r.ok ? 'v' : 'x'}" aria-label="${r.ok ? 'Certa' : 'Errada'}">${ic(r.ok ? 'certo' : 'x', 16)}</span><span>${esc(r.assunto)}<br><span class="peq cinza">${esc(r.materia)}</span></span><span class="peq cinza">${quando(r.t).slice(0, 5)}</span></a>`).join('') || '<p class="cinza">Nada por aqui ainda.</p>'}</div></div></section>`;
  },

  async cadernos() {
    if (!S.eu) return precisaEntrar('Entre para criar cadernos');
    const { itens, pode: podeServidor } = await api('cadernos'); const pode = podeServidor || temPro();
    return `${casca('cadernos')}<section class="faixa"><div class="cabeca"><div class="pilha"><h1>Meus cadernos</h1><p class="cinza">Monte listas de questões com os filtros que quiser e acompanhe cada uma.</p></div><button class="sol" data-c="novoCaderno">Novo caderno</button></div>
      ${itens.length ? `${buscaLista(itens.length > 6, { alvo: '#meus-cadernos', rotulo: 'Pesquisar caderno', placeholder: 'Ex.: português, simulado', singular: 'caderno', plural: 'cadernos', item: '.cartao' })}<div class="cartoes" id="meus-cadernos">${itens.map(c => `<article class="cartao"><div class="miolo caderno"><h3><a href="#caderno-${esc(c.id)}">${esc(c.nome)}</a></h3><div class="linha">${rosca(c.certas, c.erradas, c.total, 104)}<div class="peq"><b>${c.certas + c.erradas} de ${n1(c.total, 'questão', 'questões')}</b><br><span class="cv">${n1(c.certas, 'acerto', 'acertos')}</span><br><span class="cx">${n1(c.erradas, 'erro', 'erros')}</span></div></div><div class="linha"><button class="sol mini" data-c="abrirCaderno" data-id="${esc(c.id)}" data-n="${esc(c.nome)}">${c.proxima && c.certas + c.erradas ? 'Continuar' : 'Estudar'}</button><a class="bt mini" href="#caderno-${esc(c.id)}">Desempenho</a></div></div></article>`).join('')}</div>` : `<div class="vazio">${ic(pode ? 'lista' : 'cadeado', 32)}<h3>${pode ? 'Você ainda não tem cadernos' : 'Cadernos fazem parte do plano Pro'}</h3><p class="cinza">Escolha matérias, assuntos, bancas, anos, órgãos e cargos, e o site monta a lista para você.</p>${pode ? '<button class="sol" data-c="novoCaderno">Criar o primeiro</button>' : '<a class="bt sol" href="#planos">Ver plano</a>'}</div>`}</section>`;
  },

  async caderno(id) {
    if (!S.eu) return precisaEntrar('Entre para ver seu caderno');
    const c = await api('caderno', { id }), feitas = c.certas + c.erradas;
    return `${casca('cadernos')}<section class="faixa"><a href="#cadernos">Meus cadernos</a><div class="cabeca" style="margin-top:8px"><h1>${esc(c.nome)}</h1><div class="linha"><button class="sol" data-c="abrirCaderno" data-id="${esc(c.id)}" data-n="${esc(c.nome)}">${!feitas ? 'Começar' : c.proxima ? 'Continuar' : 'Rever questões'}</button>${c.erradas ? `<button data-c="abrirCaderno" data-id="${esc(c.id)}" data-n="${esc(c.nome)}" data-s="erradas">Refazer erradas</button>` : ''}</div></div>
      <div class="resumo-rosca">${rosca(c.certas, c.erradas, c.total, 220)}<div><h2>${feitas} de ${n1(c.total, 'questão resolvida', 'questões resolvidas')}</h2>${legenda(c.certas, c.erradas, c.total)}</div></div>
      <div class="bloco"><h2>Desempenho por matéria</h2><div class="mats">${c.materias.map(m => linhaMateria(m)).join('')}</div></div>
      <details class="bloco ajustes"><summary>Ajustes do caderno</summary><form data-f="renomearCaderno" data-id="${esc(c.id)}"><label>Nome<input id="cad-nome" name="nome" maxlength="60" value="${esc(c.nome)}" required></label><button class="mini" style="justify-self:start">Salvar nome</button></form><div class="linha" style="margin-top:14px"><button class="mini" data-c="reiniciarCaderno" data-id="${esc(c.id)}">Zerar desempenho</button><button class="liso mini" data-c="apagarCaderno" data-id="${esc(c.id)}">Apagar caderno</button></div></details></section>`;
  },

  async novocaderno() {
    if (!S.eu) return precisaEntrar('Entre para criar cadernos');
    const { pode: podeServidor } = await api('cadernos'), pode = podeServidor || temPro(), car = K.carreiras.find(c => c.id === F.carreira), marcas = v => new Set([].concat(v || []).map(String)), pre = F.caderno ? {} : F;
    const grupo = (nome, titulo, itens, sel) => { const m = marcas(sel); return itens.length ? `<details class="grupo" ${m.size ? 'open' : ''}><summary>${titulo}<span class="conta"></span></summary>${itens.length > 12 ? '<input type="search" class="acha" placeholder="Procurar" aria-label="Procurar em ' + titulo + '">' : ''}<div class="checks">${itens.map(([v, t]) => `<label class="lado"><input type="checkbox" name="${nome}" value="${esc(v)}" ${m.has(String(v)) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></details>` : ''; };
    setTimeout(contarCaderno);
    return `<section class="faixa"><a href="#cadernos">Meus cadernos</a><h1 style="margin:8px 0 20px">Novo caderno</h1>${pode ? '' : `<div class="aviso-plano">${ic('cadeado')}<span>Monte os filtros à vontade. Para salvar o caderno, assine por ${reais(S.site.precos.mensal)} por mês.</span><a class="bt forte mini" href="#planos">Ver plano</a></div>`}
    <form data-f="salvarCaderno" id="monta" class="monta"><div class="pilha">
      <details class="grupo" open><summary>Matérias e assuntos<span class="conta"></span></summary><div class="arvore">${Object.entries(S.materias).map(([m, x]) => { const toda = pre.materia ? pre.materia === m && !pre.assunto : !!car?.materias.includes(m); return `<details ${pre.materia === m ? 'open' : ''}><summary><label class="lado"><input type="checkbox" name="mat" value="${esc(m)}" ${toda ? 'checked' : ''}><span>${esc(m)}</span></label><span class="peq cinza">${x.questoes}</span></summary>${Object.keys(x.assuntos).length > 8 ? '<input type="search" class="acha" placeholder="Pesquisar assunto" aria-label="Pesquisar assunto em ' + esc(m) + '">' : ''}<div class="checks">${ordenarAssuntos(m, Object.entries(x.assuntos)).map(([a, n]) => `<label class="lado"><input type="checkbox" name="ass" value="${esc(JSON.stringify([m, a]))}" ${pre.materia === m && pre.assunto === a ? 'checked' : ''}><span>${esc(a)} <span class="cinza peq">${n}</span></span></label>`).join('')}</div></details>`; }).join('')}</div></details>
      ${grupo('banca', 'Bancas', [...new Set([...K.bancas, ...S.bancas])].map(b => [b, b]), pre.banca)}${grupo('ano', 'Anos', S.anos.map(a => [a, a]), pre.ano)}${grupo('orgao', 'Órgãos', S.orgaos.map(a => [a, a]), pre.orgao)}${grupo('cargo', 'Cargos', S.cargos.map(a => [a, a]), pre.cargo)}${grupo('nivel', 'Dificuldade', [[1, 'Fácil'], [2, 'Média'], [3, 'Difícil']], pre.nivel)}${grupo('tipo', 'Tipo', [['ME', 'Múltipla escolha'], ['CE', 'Certo ou errado']], pre.tipo)}</div>
      <aside class="caixa resumo-monta"><p class="conta-q"><b id="qtd-total">–</b><span>questões encontradas</span></p><p class="peq cinza" id="qtd-aviso"></p><label>Palavra no enunciado<input id="nc-busca" name="busca" type="search" value="${esc(pre.busca)}"></label><label>Origem<select id="nc-origem" name="origem">${opcoes([['provas', 'Só provas anteriores'], ['ineditas', 'Só inéditas']], pre.origem, 'Todas')}</select></label><label>Situação<select id="nc-situacao" name="situacao">${opcoes([['novas', 'Que ainda não resolvi'], ['erradas', 'Que errei'], ['certas', 'Que acertei'], ['marcadas', 'Favoritas']], pre.situacao, 'Todas')}</select></label><div class="duas" style="grid-template-columns:1fr 1fr"><label>Quantidade<input id="nc-quantidade" name="quantidade" type="number" min="1" max="500" value="50"></label><label>Ordem<select id="nc-ordem" name="ordem"><option value="aleatoria">Misturada</option><option value="ordem">Por matéria</option></select></label></div><label>Nome do caderno<input id="nc-nome" name="nome" maxlength="60" required placeholder="Ex.: Revisão PM SP"></label><p class="erro" role="alert"></p><button class="sol">${pode ? 'Criar caderno' : ic('cadeado', 18) + 'Criar caderno'}</button></aside></form></section>`;
  },

  pagar() {
    if (!S.eu) { depoisDeEntrar.para = 'pagar'; return precisaEntrar('Crie sua conta para assinar'); }
    if (S.eu.renova?.situacao === 'ativa') return `<section class="faixa"><div class="vazio"><h2>Sua renovação automática já está ativa</h2><a class="bt" href="#conta">Ver minha conta</a></div></section>`;
    const valor = S.site.precos[periodo], tempo = periodo === 'anual' ? '365 dias' : '30 dias', cartao = m => window.PREVIA ? `href="#pagarcartao-${m}"` : `href="cartao.html?modo=${m}&periodo=${periodo}"`;
    return `<section class="faixa"><div class="pagar"><a href="#planos">Planos</a><h1>Como você quer pagar?</h1><p class="cinza">Plano Pro, <b>${reais(valor)}</b> por ${periodo === 'anual' ? 'ano' : 'mês'}. ${S.eu.total && S.eu.validade ? `Seu acesso vai até ${quando(S.eu.validade)} e o novo período começa depois disso.` : 'O acesso é liberado assim que o Mercado Pago aprova.'}</p>
      <button class="forma" data-c="pagarPix">${ic('pix', 26)}<span><b>Pix</b><span>Libera ${tempo}. Você renova quando quiser.</span></span>${ic('depois')}</button>
      <button class="forma" data-c="pagarCartao" data-href="${window.PREVIA ? '#pagarcartao-auto' : `cartao.html?modo=auto&periodo=${periodo}`}">${ic('renova', 26)}<span><b>Crédito com renovação automática</b><span>${reais(valor)} por ${periodo === 'anual' ? 'ano' : 'mês'} no cartão. Cancele quando quiser.</span></span>${ic('depois')}</button>
      <button class="forma" data-c="pagarCartao" data-href="${window.PREVIA ? '#pagarcartao-uma' : `cartao.html?modo=uma&periodo=${periodo}`}">${ic('cartao', 26)}<span><b>Crédito ou débito, uma vez</b><span>Libera ${tempo}. Não renova sozinho.</span></span>${ic('depois')}</button>
      <p class="peq cinza">Pagamento processado pelo Mercado Pago. O site não vê nem guarda o número do cartão.</p></div></section>`;
  },
  pagarcartao(modo) { // só na prévia: no site hospedado, quem abre é cartao.html
    if (!window.PREVIA || !S.eu) return telas.pagar();
    return `<section class="faixa"><div class="pagar"><a href="#pagar">Formas de pagamento</a><h1>${modo === 'auto' ? 'Renovação automática' : 'Pagar uma vez'}</h1><div class="vazio">${ic('cartao', 34)}<h3>Aqui entra o formulário do Mercado Pago</h3><p class="cinza">Na prévia não há cobrança. Teste o que acontece depois do pagamento.</p><button class="sol" data-c="simular" data-m="${modo === 'auto' ? 'auto' : 'cartao'}">Simular pagamento aprovado</button></div></div></section>`;
  },
  pago() { return S.eu ? `<section class="faixa"><div class="vazio pago">${ic('certo', 44)}<h1>${temPro() ? 'Acesso liberado' : 'Pagamento em análise'}</h1><p>${!temPro() ? 'Assim que o Mercado Pago aprovar, seu acesso é liberado sozinho.' : S.eu.renova ? `Seu plano Pro está ativo e renova sozinho por ${reais(S.eu.renova.valor)}. ${S.eu.renova.proxima > Date.now() + 864e5 ? `Próxima cobrança em ${quando(S.eu.renova.proxima)}.` : 'A cobrança pode levar cerca de uma hora para aparecer.'}` : `Seu plano Pro vale até ${quando(S.eu.validade)}.`}</p><div class="linha"><a class="bt forte" href="#editais">Ver cursos liberados</a><a class="bt" href="#novocaderno">Criar caderno</a></div></div></section>` : telas.inicio(); },
  entrar() {
    if (window.PREVIA) return window.PREVIA.entrada;
    return `<section class="faixa"><div class="entrada"><h1>Entrar</h1>${aceiteTermosHTML()}${botaoGoogle('Entrar com Google')}<form data-f="entrar"><label>E-mail<input id="email" name="email" type="email" autocomplete="email" required></label><label>Senha<input id="senha" name="senha" type="password" autocomplete="current-password" required></label><p class="erro" role="alert"></p><button class="sol">Entrar</button></form><p>Ainda não tem conta? <a href="#cadastro">Criar conta grátis</a></p><p class="peq"><a href="#esqueci">Esqueci minha senha</a></p></div></section>`;
  },
  cadastro() {
    if (window.PREVIA) return window.PREVIA.entrada;
    return `<section class="faixa"><div class="entrada"><h1>Criar conta grátis</h1>${aceiteTermosHTML()}${botaoGoogle('Criar conta com Google')}<form data-f="cadastrar"><label>Nome<input id="nome" name="nome" autocomplete="name" maxlength="60" required></label><label>E-mail<input id="email" name="email" type="email" autocomplete="email" required></label><label>Senha, com pelo menos 8 caracteres<input id="senha" name="senha" type="password" autocomplete="new-password" minlength="8" required></label><p class="erro" role="alert"></p><button class="sol">Criar conta</button></form><p>Já tem conta? <a href="#entrar">Entrar</a></p></div></section>`;
  },
  esqueci() {
    return `<section class="faixa"><div class="entrada"><h1>Esqueci minha senha</h1><p class="cinza">Digite o e-mail da conta e enviamos um link para você definir uma nova senha.</p><form data-f="esqueciSenha"><label>E-mail<input id="email" name="email" type="email" autocomplete="email" required></label><p class="erro" role="alert"></p><button class="sol">Enviar link</button></form><p><a href="#entrar">Voltar para entrar</a></p></div></section>`;
  },
  redefinir() {
    return `<section class="faixa"><div class="entrada"><h1>Definir nova senha</h1><p class="cinza">Escolha a nova senha da sua conta. Os outros aparelhos serão desconectados.</p><form data-f="definirNovaSenha"><label>Nova senha, com pelo menos 8 caracteres<input id="nova" name="nova" type="password" autocomplete="new-password" minlength="8" required></label><p class="erro" role="alert"></p><button class="sol">Salvar nova senha</button></form></div></section>`;
  },
  conta() {
    if (!S.eu) return precisaEntrar('Entre para ver sua conta');
    return `${casca('conta')}<section class="faixa"><div class="entrada"><h1>Minha conta</h1><div class="caixa pilha"><div><b>${esc(S.eu.nome)}</b><br><span class="cinza">${esc(S.eu.email)}</span></div><div><b>${contadorPlano()}</b>${S.eu.renova ? `<br><span class="cinza">${S.eu.renova.situacao === 'ativa' ? `Renova sozinho por ${reais(S.eu.renova.valor)}${S.eu.renova.proxima ? `. Próxima cobrança em ${quando(S.eu.renova.proxima)}` : ''}.` : 'Renovação pausada porque a cobrança no cartão falhou.'}</span>` : ''}</div><div class="linha">${S.eu.renova ? '<button data-c="cancelarRenovacao">Cancelar renovação</button>' : temPro() ? S.eu.total && S.eu.validade && !S.eu.admin ? '<a class="bt sol" href="#pagar">Renovar</a>' : '' : '<a class="bt sol" href="#planos">Assinar o Pro</a>'}${S.eu.admin ? '<a class="bt" href="#admin">Administração</a>' : ''}<button data-c="sair">Sair</button><button data-c="sairTodos">Sair de todos os aparelhos</button></div></div>
    <h2>Meu nome</h2><form data-f="trocarNome"><label>Nome que aparece no ranking e nos arquivos que você baixar<input id="nome-conta" name="nome" autocomplete="name" minlength="2" maxlength="60" required value="${esc(S.eu.nome)}"></label><p class="erro" role="alert"></p><button>Salvar nome</button></form>
    ${BizuFoto.blocoConta(S.eu)}
    ${window.BizuCpf ? window.BizuCpf.blocoContaHTML(S.eu) : ''}
    ${window.BizuRanking ? (window.BizuRanking._ctx({ S, api, esc, ic, n1, avisar }), window.BizuRanking.blocoContaHTML(S.eu.rankingOculto)) : ''}
    ${window.PREVIA ? '' : `<h2>Trocar senha</h2><form data-f="trocarSenha"><label>Senha atual<input id="atual" name="atual" type="password" autocomplete="current-password" required></label><label>Nova senha<input id="nova" name="nova" type="password" autocomplete="new-password" minlength="8" required></label><p class="erro" role="alert"></p><button>Trocar senha</button></form>`}
    ${S.eu.admin ? '' : '<button class="liso" style="color:var(--errado);justify-self:start" data-c="excluirConta">Excluir minha conta e meus dados</button>'}</div></section>`;
  },

  /* ---------- administração ---------- */
  async admin() {
    if (!S.eu?.admin) return `<section class="faixa"><div class="vazio"><h2>Área do administrador</h2><a class="bt" href="#entrar">Entrar</a></div></section>`;
    ADM = { ...ADM, ...await api('admin') }; // preserva busca/período/estado das abas entre re-renders
    if (abaAdmin === 'novidades') ADM.novidades = (await api('adminNovidades').catch(() => null))?.novidades ?? null;
    if (abaAdmin === 'emails') { ADM.emails = await api('adminEmailResumo').catch(() => null); ADM.emailStatus = await api('adminEmailStatus').catch(() => null); }
    // Painel admin (admin-painel.js): faixa escura, abas e dashboard de
    // métricas; as telas de edição abaixo continuam as mesmas. Se o módulo
    // não carregar, volta a casca antiga. Métricas falhando (migration não
    // rodada) não quebram: a Visão geral usa os números de api('admin').
    if (window.BizuAdmin) {
      ADM.metricas = abaAdmin === 'visao' ? await api('adminMetricas').catch(() => null) : ADM.metricas;
      if (abaAdmin === 'visitas') { ADM.visitasIp = await api('adminVisitasIp', { dias: ADM.diasVisitas || 30, busca: ADM.buscaIp || '' }).catch(() => null); ADM.dispositivos = await api('adminDispositivos').catch(() => null); }
      if (abaAdmin === 'pedidos') ADM.pagMetricas = await api('adminPagamentosMetricas', ADM.periodoPag || {}).catch(() => null);
      if (abaAdmin === 'provaspdf') ADM.provasPdf = await api('adminProvasPdf').catch(() => null);
      if (abaAdmin === 'ranking') ADM.rankingSuspeitos = await api('adminRankingSuspeitos').catch(() => null);
      return `${BizuAdmin.topo(esc)}<section class="faixa"><div class="guias adm-guias" style="margin-top:0">${BizuAdmin.abas(abaAdmin, ADM.pedidos.length, esc)}</div>${admin[abaAdmin]()}</section>`;
    }
    const n = ADM.numeros;
    const guia = [['visao', 'Visão geral'], ['noticias', 'Notícias'], ['novidades', 'Novidades'], ['emails', 'E-mails'], ['alunos', 'Pessoas cadastradas'], ['pedidos', ADM.pedidos.length ? `Pagamentos (${ADM.pedidos.length})` : 'Pagamentos'], ['questoes', 'Questões'], ['prova', 'Importar prova'], ['importar', 'Importar planilha'], ['aulas', 'Aulas e PDFs'], ['concursos', 'Editais'], ['config', 'Configurações']];
    return `<section class="faixa amarela"><h1 style="margin-bottom:20px">Administração</h1><div class="numeros">${[[n.alunos, 'pessoas cadastradas'], [n.novos, 'novas em 7 dias'], [n.ativos, 'estudaram em 7 dias'], [n.assinantes, 'assinantes']].map(x => `<div><b>${x[0]}</b>${x[1]}</div>`).join('')}</div></section><section class="faixa"><div class="guias" style="margin-top:0">${guia.map(([k, r]) => `<button aria-selected="${abaAdmin === k}" data-c="abaAdmin" data-k="${k}">${r}</button>`).join('')}</div>${admin[abaAdmin]()}</section>`;
  },
};
const campo = (n, r, v, mais = '') => `<label>${r}<input id="c-${n}" name="${n}" value="${esc(v)}" ${mais}></label>`;
const linhaAdmin = (c, i, t, s) => `<div class="item" data-busca-texto="${esc([t, s, i.materia, i.assunto, i.autor, i.nome, i.cargo, i.banca, i.resumo].filter(Boolean).join(' '))}"><span class="selo">${esc(s)}</span><span>${esc(t)}</span><button class="mini" data-c="editar" data-id="${esc(i.id)}" data-k="${c}">Editar</button><button class="liso mini" data-c="apagarItem" data-id="${esc(i.id)}" data-k="${c}">Apagar</button></div>`;
const listaMaterias = () => `<datalist id="materias">${Object.keys(S.materias).map(m => `<option value="${esc(m)}">`).join('')}</datalist>`;
const pe = `<p class="erro" role="alert"></p><div class="linha"><button class="sol">Salvar</button><button type="button" class="liso" data-c="cancelar">Cancelar</button></div>`;
const admin = {
  visao: () => window.BizuAdmin ? BizuAdmin.montar(ADM, ADM.metricas, { esc, reais, quando, n1, avatar: BizuFoto.avatar })
    : `<div class="bloco linha"><button class="sol" data-c="novaNoticia">Escrever notícia</button><span class="cinza">${n1(ADM.numeros.questoes, 'questão', 'questões')} · ${n1(ADM.numeros.respostas, 'resposta', 'respostas')} · ${n1(ADM.numeros.noticias, 'notícia', 'notícias')}</span></div>`,
  noticias: () => { const x = editando; if (!x) return `<button class="sol" data-c="editar" data-k="noticias">Escrever notícia</button>${buscaLista(S.noticias.length > 8, { alvo: '#adm-noticias', rotulo: 'Pesquisar notícia', placeholder: 'Título ou palavra', singular: 'notícia', plural: 'notícias', item: '.item' })}<div id="adm-noticias" style="margin-top:12px">${S.noticias.map(i => linhaAdmin('noticias', i, i.titulo, quando(i.t))).join('') || '<p>Nenhuma notícia ainda.</p>'}</div>`;
    return `<form data-f="guardar" data-k="noticias" style="max-width:760px"><h2>${x.id ? 'Editar notícia' : 'Nova notícia'}</h2>${campo('titulo', 'Título', x.titulo, 'required maxlength="160"')}${campo('resumo', 'Resumo, aparece no cartão', x.resumo, 'maxlength="300"')}<div><label for="c-texto">Texto</label>${editorTextoHTML({ name: 'texto', id: 'c-texto', maxlength: 30000, required: true, rows: 14, subtitulo: true, foto: true, valor: x.texto || '', placeholder: 'Escreva a notícia…' })}<p class="peq cinza">Use a barra pra negrito, itálico, grifo, lista e subtítulo. Linha em branco separa parágrafos.</p><div class="foto-texto" id="foto-texto"><b>Foto no meio do texto</b><span class="peq cinza">Entra onde o cursor estiver no texto, com legenda.</span><div class="duas"><label>Enviar foto<input id="c-foto-texto" type="file" accept="image/*" data-m="fotoTexto"></label>${campo('fotoLink', 'Ou cole o link da foto (https)', '', 'type="url" placeholder="https://…"')}</div>${campo('fotoLegenda', 'Legenda da foto', '', 'maxlength="160" placeholder="Ex.: Viatura da PRF em operação"')}<button type="button" class="mini" data-c="inserirFotoTexto">Inserir foto do link no texto</button></div></div><div class="duas"><label>Foto pronta do cartão<select id="c-foto" name="foto">${opcoes([...K.carreiras.map(c => [c.id, c.nome]), ...Object.entries(K.materias).filter(([, v]) => !K.carreiras.some(c => c.id === v)).map(([m, v]) => [v, m])], x.foto, 'Sem foto')}</select></label><label>Ou envie a foto de capa (cartão + artigo)<input id="c-imagem" type="file" accept="image/*" data-m="imagem"></label></div>${campo('capa', 'Ou cole o link da foto de capa (https)', x.capa, 'type="url" placeholder="https://…"')}<p class="peq cinza">A foto de capa aparece no cartão da lista, na home e no topo do artigo. Sem foto, fica o fundo amarelo.</p><div id="mini-imagem">${x.capa || x.imagem ? `<img src="${esc(x.capa || x.imagem)}" alt="Capa escolhida">` : ''}</div>${campo('fonte', 'Link da fonte (opcional)', x.fonte, 'type="url"')}${pe.replace('>Salvar<', '>Publicar<')}</form>`; },
  // Novidades do site: o que você escrever aqui aparece na home pra
  // visitante e logado (só as ligadas). Ordem = ordem na home.
  novidades: () => { const x = editando;
    if (ADM.novidades == null) return '<p>Novidades ainda não ligadas no servidor. Rode a migration-novidades-site.sql no Supabase.</p>';
    if (!x) return `<p class="cinza">Estas novidades aparecem na página inicial, antes e depois do login. Desligada = ninguém vê.</p><button class="sol" data-c="editarNovidade">Nova novidade</button><div style="margin-top:12px">${ADM.novidades.map((n, i) => `<div class="item"><span class="selo ${n.ativa ? 'ok' : 'nao'}">${n.ativa ? 'No ar' : 'Desligada'}</span><span><b>${esc(n.titulo)}</b><br><span class="peq cinza">${data(n.data)} · ${esc(window.BizuTexto ? BizuTexto.plano(n.texto).slice(0, 90) : n.texto.slice(0, 90))}</span></span><button class="mini" data-c="moverNovidade" data-id="${esc(n.id)}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button class="mini" data-c="moverNovidade" data-id="${esc(n.id)}" data-d="1" ${i === ADM.novidades.length - 1 ? 'disabled' : ''} aria-label="Descer">↓</button><button class="mini" data-c="alternarNovidade" data-id="${esc(n.id)}" data-ativa="${n.ativa ? 0 : 1}">${n.ativa ? 'Desligar' : 'Ligar'}</button><button class="mini" data-c="editarNovidade" data-id="${esc(n.id)}">Editar</button><button class="liso mini" data-c="apagarNovidade" data-id="${esc(n.id)}">Apagar</button></div>`).join('') || '<p>Nenhuma novidade ainda. Escreva a primeira.</p>'}</div>`;
    return `<form data-f="guardarNovidade" style="max-width:760px"><h2>${x.id ? 'Editar novidade' : 'Nova novidade'}</h2>${campo('titulo', 'Título', x.titulo, 'required maxlength="120" placeholder="Ex.: Fórum com bate-papo chegou!"')}<div><label for="c-texto">Texto</label>${editorTextoHTML({ name: 'texto', id: 'c-texto', maxlength: 2000, required: true, rows: 5, valor: x.texto || '', placeholder: 'Conte a novidade em poucas linhas…' })}<p class="peq cinza">Use a barra pra negrito, itálico, grifo e lista. Aparece na home pra visitante e logado.</p></div><div class="duas">${campo('data', 'Data que aparece', x.data || hoje(), 'type="date" required')}${campo('ordem', 'Ordem na home (menor = primeiro)', x.ordem ?? '', 'type="number" placeholder="automática"')}</div><label class="lado"><input id="c-ativa" type="checkbox" name="ativa" ${x.ativa === false ? '' : 'checked'}>Ligada — aparece na home</label>${pe}</form>`; },
  // E-mail pra todos os cadastrados: rascunho/modelo, prévia, teste
  // pro seu e-mail e envio com confirmação. Quem clicou em "não quero
  // mais receber" sai da lista sozinho (servidor confere).
  emails: () => { const E = ADM.emails, x = ADM.editandoEmail;
    if (!E) return '<p>E-mails ainda não ligados no servidor. Rode a migration-email-massa.sql no Supabase e publique a Edge Function <code>email-massa</code>.</p>';
    const st = ADM.emailStatus;
    const provedor = st?.provedor
      ? `<p><span class="selo ok">Provedor ligado: ${esc(st.provedor)}</span> <span class="peq cinza">Remetente: ${esc(st.remetente)}</span></p>`
      : `<div class="caixa pilha" style="margin-bottom:16px"><h3>Falta ligar o provedor de e-mail (grátis)</h3><p class="cinza">1. Crie a conta grátis no <b>Brevo</b> (brevo.com) — 300 e-mails/dia sem cartão.<br>2. Em <b>Senders, Domains &amp; IPs</b>, verifique o remetente <b>contato.bizumilitar@gmail.com</b> (ou autentique o domínio bizumilitar.com).<br>3. Em <b>SMTP &amp; API → API Keys</b>, gere a chave e cole no Supabase em <b>Edge Functions → Secrets</b> com o nome <code>BREVO_API_KEY</code>. Nunca mande a chave por chat.</p><p class="peq cinza">Enquanto isso dá pra escrever, salvar e ver a prévia — só o envio espera a chave.</p></div>`;
    const cabeca = `${provedor}<div class="numeros" style="margin-bottom:20px">${[[E.destinatarios, 'recebem o e-mail'], [E.cadastrados, 'cadastrados confirmados'], [E.descadastrados, 'pediram pra sair'], [`${E.enviadosHoje}/${E.limiteDia}`, 'enviados hoje (limite do dia)']].map(v => `<div><b>${v[0]}</b>${v[1]}</div>`).join('')}</div>`;
    if (x) return `${cabeca}<form data-f="guardarEmail" style="max-width:760px"><h2>${x.id ? 'Editar e-mail' : 'Novo e-mail pra todos'}</h2>${campo('assunto', 'Assunto', x.assunto, 'required maxlength="160" placeholder="Ex.: 💀 Novidade no Bizu Militar"')}<div><label for="c-corpo">Texto</label>${editorTextoHTML({ name: 'corpo', id: 'c-corpo', maxlength: 20000, required: true, rows: 12, subtitulo: true, valor: x.corpo || '', placeholder: 'Fala, {nome}! …' })}<p class="peq cinza">{nome} vira o primeiro nome de cada aluno. Linha só com [texto do botão](https://…) vira botão amarelo. O rodapé com o link de descadastro entra sozinho.</p></div><h3>Prévia</h3><div id="email-previa">${emailPreviaHTML(x.assunto, x.corpo)}</div><p class="erro" role="alert"></p><div class="linha" style="margin-top:14px"><button class="sol">Salvar rascunho</button><button type="button" data-c="testarEmail">Enviar teste pra mim</button>${x.id ? `<button type="button" class="forte" data-c="enviarEmailTodos" data-id="${esc(x.id)}">Enviar pra todos (${E.destinatarios})</button>` : '<span class="peq cinza">Salve o rascunho pra liberar o envio pra todos.</span>'}<button type="button" class="liso" data-c="cancelarEmail">Voltar</button></div></form>`;
    const SIT = { rascunho: ['Rascunho', ''], enviando: ['Enviando…', ''], enviada: ['Enviada', 'ok'], parcial: ['Enviada com falhas', 'nao'], erro: ['Falhou', 'nao'] };
    return `${cabeca}<p class="cinza">Escreva uma vez e envie pra todos os cadastrados de uma vez — novidade, aviso ou captura de leads. Quem descadastrou não recebe.</p><button class="sol" data-c="novoEmail">Novo e-mail</button><div style="margin-top:12px">${(E.campanhas || []).map(c => { const s = SIT[c.situacao] || [c.situacao, '']; return `<div class="item"><span class="selo ${s[1]}">${s[0]}</span><span><b>${esc(c.assunto)}</b><br><span class="peq cinza">${c.enviadoEm ? `Enviado em ${new Date(c.enviadoEm).toLocaleString('pt-BR')} · ${c.enviados} entregues${c.falhas ? ` · ${c.falhas} falhas` : ''} de ${c.totalDestinatarios}` : `Criado em ${quando(c.criadoEm)}`}</span></span>${['rascunho', 'erro'].includes(c.situacao) ? `<button class="mini" data-c="editarEmail" data-id="${esc(c.id)}">Editar</button>` : ''}${['rascunho', 'erro', 'parcial'].includes(c.situacao) ? `<button class="mini" data-c="enviarEmailTodos" data-id="${esc(c.id)}">${c.situacao === 'parcial' ? 'Reenviar' : 'Enviar'} pra todos (${E.destinatarios})</button>` : ''}${['rascunho', 'erro'].includes(c.situacao) ? `<button class="liso mini" data-c="apagarEmail" data-id="${esc(c.id)}">Apagar</button>` : ''}</div>`; }).join('') || '<p>Nenhum e-mail ainda. Escreva o primeiro.</p>'}</div>`; },
visitas: () => window.BizuAdmin ? BizuAdmin.montarVisitas(ADM.visitasIp, { esc, reais, quando, mostrarRecentes: mostrarRecentesVisitas }) + (BizuAdmin.montarDispositivos ? BizuAdmin.montarDispositivos(ADM.dispositivos, { esc }) : '') : '<p>Visitas e IPs</p>',
  provaspdf: () => window.BizuAdmin ? BizuAdmin.montarProvasPdf(ADM.provasPdf, ADM.editandoProvaPdf, { esc }) : '<p>Provas anteriores</p>',
pedidos: () => { const g = ADM.pagamento, FORMA = { pix: 'Pix', cartao: 'Cartão', auto: 'Renovação' }, n = ADM.numeros, NOMES = { MP_ACCESS_TOKEN: 'Access Token', MP_PUBLIC_KEY: 'Public Key', MP_WEBHOOK_SECRET: 'Assinatura secreta dos avisos', SITE_URL: 'Endereço do site com https' };
    return `${window.BizuAdmin ? BizuAdmin.montarPagamentos(ADM.pagMetricas, { esc, reais, quando }) : ''}<div class="numeros" style="margin-bottom:26px"><div><b>${reais(n.recebido)}</b>recebido em 30 dias</div><div><b>${n.renovacoes}</b>${n.renovacoes === 1 ? 'renovação automática ativa' : 'renovações automáticas ativas'}</div></div>
    <div class="caixa pilha" style="margin-bottom:28px"><h2>Mercado Pago ${g.ativo ? `<span class="selo ok">${g.teste ? 'Ligado em modo de teste' : 'Ligado'}</span>` : '<span class="selo nao">Falta configurar</span>'}</h2>${g.itens ? `<ul class="config-mp">${Object.entries(g.itens).map(([k, v]) => `<li class="${v ? 'cv' : 'cx'}">${ic(v ? 'certo' : 'x')}<span>${NOMES[k]} <code>${k}</code></span></li>`).join('')}</ul>` : ''}${g.ativo ? `<p class="cinza">${g.ultimoAviso ? 'Último aviso recebido em ' + new Date(g.ultimoAviso).toLocaleString('pt-BR') + '.' : 'Nenhum aviso recebido desde que o site ligou.'}</p>` : '<p class="cinza">Coloque os itens que faltam nas variáveis de ambiente da hospedagem. O passo a passo está no README.</p>'}${g.endereco ? `<label>Endereço para cadastrar em Webhooks<code>${esc(g.endereco)}</code></label>` : ''}</div>
    ${ADM.pedidos.length ? `<h2>Conferir à mão</h2>${buscaLista(ADM.pedidos.length > 8, { alvo: '#adm-conferir', rotulo: 'Pesquisar pedido para conferir', placeholder: 'Nome ou e-mail', singular: 'pedido', plural: 'pedidos', item: '.item' })}<div id="adm-conferir">${ADM.pedidos.map(p => `<div class="item"><span class="selo">${esc(p.periodo)}</span><span><b>${esc(p.nome)}</b>, ${reais(p.valor)}<br><span class="peq cinza">${esc(p.email)} · ${quando(p.t)}</span></span><button class="sol mini" data-c="decidir" data-id="${esc(p.id)}" data-ok="1">Pagou, liberar</button><button class="liso mini" data-c="decidir" data-id="${esc(p.id)}">Recusar</button></div>`).join('')}</div>` : ''}
    <h2 style="margin-top:28px">Pagamentos recebidos</h2>${buscaLista(ADM.recebidos.length > 8, { alvo: '#adm-recebidos', rotulo: 'Pesquisar pagamento recebido', placeholder: 'Nome ou número do pagamento', singular: 'pagamento', plural: 'pagamentos', item: '.item' })}<div id="adm-recebidos">${ADM.recebidos.map(p => `<div class="item"><span class="selo">${FORMA[p.forma] || esc(p.forma)}</span><span><b>${esc(p.nome)}</b>, ${reais(p.valor)}<br><span class="peq cinza">${quando(p.t)} · nº ${esc(p.id)}</span></span><span class="selo ${p.situacao === 'aprovado' ? 'ok' : 'nao'}">${{ aprovado: 'Liberado', estornado: 'Devolvido', conferir: 'Conferir valor ou conta' }[p.situacao]}</span></div>`).join('') || '<p class="cinza">Nenhum pagamento ainda.</p>'}</div>`; },
  questoes: () => { const q = editando; if (!q) { setTimeout(listarQuestoes); return `<div class="linha"><button class="sol" data-c="editar" data-k="questoes">Nova questão</button><button data-c="abaAdmin" data-k="prova">Importar prova</button><button data-c="abaAdmin" data-k="importar">Importar planilha</button></div><label style="margin:16px 0 6px">Buscar<input id="busca-adm" type="search" data-m="buscaAdm" placeholder="Número, matéria, banca, órgão ou palavra"></label><p class="cinza peq" id="total-adm"></p><div id="lista-adm"></div>`; }
    return `<form data-f="guardar" data-k="questoes" style="max-width:760px"><h2>${q.id ? 'Editar Q' + esc(q.id) : 'Nova questão'}</h2>${listaMaterias()}<div class="duas">${campo('materia', 'Matéria', q.materia, 'required list="materias"')}${campo('assunto', 'Assunto', q.assunto)}</div><div class="duas">${campo('banca', 'Banca', q.banca)}${campo('orgao', 'Órgão', q.orgao)}${campo('cargo', 'Cargo', q.cargo)}${campo('ano', 'Ano', q.ano || new Date().getFullYear(), 'type="number"')}<label>Dificuldade<select id="c-nivel" name="nivel">${opcoes([[1, 'Fácil'], [3, 'Difícil']], q.nivel, 'Média')}</select></label></div><label>Texto de apoio (opcional)<textarea id="c-apoio" name="apoio" rows="3">${esc(q.apoio)}</textarea></label><label>Figura (opcional)<input id="c-imagem" type="file" accept="image/*" data-m="imagem"></label><div id="mini-imagem">${q.imagem ? `<img src="${esc(q.imagem)}" alt="Figura">` : ''}</div><label>Enunciado<textarea id="c-enunciado" name="enunciado" rows="5" required>${esc(q.enunciado)}</textarea></label><label>Tipo<select id="c-tipo" name="tipo">${opcoes([['CE', 'Certo ou errado']], q.tipo, 'Múltipla escolha')}</select></label><div class="pilha">${[0, 1, 2, 3, 4].map(i => campo('alt' + i, 'Alternativa ' + LETRAS[i], q.tipo === 'CE' ? '' : q.alternativas?.[i])).join('')}</div><p class="peq cinza">Em questões de certo ou errado, deixe as alternativas em branco.</p><label>Gabarito<select id="c-gabarito" name="gabarito" required>${opcoes(['A (ou Certo)', 'B (ou Errado)', 'C', 'D', 'E'].map((x, i) => [i, x]), q.gabarito, 'Escolha')}</select></label><label>Comentário do professor<textarea id="c-comentario" name="comentario" rows="4">${esc(q.comentario)}</textarea></label><label class="lado"><input id="c-inedita" type="checkbox" name="inedita" ${q.inedita ? 'checked' : ''}>Questão inédita, escrita no estilo da banca</label><label class="lado"><input id="c-premium" type="checkbox" name="premium" ${q.premium ? 'checked' : ''}>Só para o plano Pro</label>${pe}</form>`; },
  prova: () => { const p = PV; if (!p.qs) return `<div class="dupla"><form data-f="lerProva"><h2>Importar prova anterior</h2><p>Envie o PDF da prova e o do gabarito. O site separa as questões e você confere antes de salvar.</p><div class="duas">${campo('orgao', 'Órgão', p.orgao, 'required placeholder="Ex.: PM SP"')}${campo('cargo', 'Cargo', p.cargo, 'required placeholder="Ex.: Soldado"')}</div><div class="duas"><label>Banca<input id="c-banca" name="banca" value="${esc(p.banca)}" list="bancas" required></label><datalist id="bancas">${K.bancas.map(b => `<option value="${esc(b)}">`).join('')}</datalist>${campo('ano', 'Ano', p.ano, 'type="number" min="1990" max="2100" required')}</div>
      <label>PDF da prova<input id="c-prova" type="file" accept="application/pdf"></label><label>ou link do PDF da prova<input id="c-urlprova" name="urlProva" value="${esc(p.prova)}" placeholder="https://"></label><label>PDF do gabarito<input id="c-gab" type="file" accept="application/pdf"></label><label>ou link do PDF do gabarito<input id="c-urlgab" name="urlGabarito" value="${esc(p.gabarito)}" placeholder="https://"></label><label>ou digite o gabarito<textarea id="c-texto-gab" name="textoGabarito" rows="3" placeholder="1 A 2 C 3 B..."></textarea></label><p class="erro" role="alert"></p><button class="sol">Ler prova</button></form>
      <div><h2>Provas oficiais para começar</h2><p class="cinza">Toque para preencher banca, órgão, cargo e ano; depois envie o PDF da prova (baixado do site da banca) ou cole o link.</p>${window.FONTES.map((f, i) => `<button class="item fonte" data-c="usarFonte" data-i="${i}">${ic('edital', 24)}<span><b>${esc(f.nome)}</b><br><span class="peq cinza">${esc(f.banca)}. ${esc(f.dica)}</span></span></button>`).join('')}<p class="peq cinza" style="margin-top:16px">Confira as condições de uso indicadas na capa de cada prova. O nome da banca, o órgão e o ano aparecem em toda questão.</p></div></div>`;
    const bons = p.qs.filter(q => q.usar).length; return `<div class="cabeca"><div><h2>${esc(p.orgao)}, ${esc(p.cargo)}, ${esc(p.ano)}</h2><p class="cinza">${n1(p.qs.length, 'questão encontrada', 'questões encontradas')}. Confira a matéria, o texto e o gabarito.</p></div><button data-c="descartarProva">Voltar</button></div>
      ${p.gabs.length > 1 ? `<label style="max-width:520px;margin-bottom:16px">Qual gabarito é o desta prova?<select id="qual-gab" data-m="qualGab">${p.gabs.map((g, i) => `<option value="${i}" ${i === p.gab ? 'selected' : ''}>${i + 1}. ${esc(g.nome.slice(0, 80))} (${Object.keys(g.mapa).length})</option>`).join('')}</select></label>` : ''}<datalist id="materias">${[...new Set([...Object.keys(K.materias), ...Object.keys(S.materias)])].map(m => `<option value="${esc(m)}">`).join('')}</datalist>
      ${buscaLista(p.qs.length > 15, { alvo: '#revisao', rotulo: 'Pesquisar questão importada', placeholder: 'Matéria, assunto ou palavra do enunciado', singular: 'questão', plural: 'questões', item: '.rev' })}<div id="revisao">${p.qs.map(revisaoHTML).join('')}</div><div class="fixo"><span><b id="n-usar">${bons}</b> selecionadas</span><label class="lado"><input id="prova-premium" type="checkbox" ${p.premium ? 'checked' : ''}>Só assinantes</label><button class="sol" data-c="salvarProva">Salvar no banco</button></div>`; },
  importar: () => `<form data-f="importar" style="max-width:760px"><h2>Importar várias questões</h2><p>Monte uma planilha com estas colunas, nesta ordem, copie as linhas (sem o cabeçalho) e cole abaixo:</p><p><code>Matéria | Assunto | Banca | Órgão | Ano | Enunciado | A | B | C | D | E | Gabarito | Comentário | Pro</code></p><p class="cinza peq">No gabarito use A a E. Em questões de certo ou errado, deixe A a E em branco e use C ou E. Na última coluna, escreva "sim" para restringir ao plano Pro.</p><label>Linhas copiadas da planilha<textarea id="c-linhas" name="linhas" rows="8" required></textarea></label><p class="erro" role="alert"></p><button class="sol" style="justify-self:start">Importar</button></form>`,
  aulas: () => { const a = editando; if (!a) return `<button class="sol" data-c="editar" data-k="aulas">Nova aula ou PDF</button>${buscaLista(S.aulas.length > 8, { alvo: '#adm-aulas', rotulo: 'Pesquisar aula ou PDF', placeholder: 'Matéria, assunto, título ou autor', singular: 'aula', plural: 'aulas', item: '.item' })}<div id="adm-aulas" style="margin-top:12px">${S.aulas.map(a => linhaAdmin('aulas', a, `${a.materia} · ${a.titulo}`, a.tipo === 'video' ? 'Vídeo' : 'PDF')).join('')}</div>`;
    return `<form data-f="guardar" data-k="aulas" style="max-width:760px"><h2>${a.id ? 'Editar aula' : 'Nova aula ou PDF'}</h2>${listaMaterias()}${campo('titulo', 'Título', a.titulo, 'required')}<div class="duas">${campo('materia', 'Matéria', a.materia, 'required list="materias"')}${campo('assunto', 'Assunto', a.assunto)}</div>${campo('url', 'Link do YouTube, do PDF ou da lei', a.url, 'required')}<label>Ou envie um PDF seu, até 60 MB<input id="c-pdf" type="file" accept="application/pdf" data-m="pdf"></label><p class="peq cinza">Vídeos e PDFs abrem dentro do site. Para vídeo, use um que permita incorporação no YouTube.</p><div class="duas">${campo('autor', 'Autor ou canal', a.autor)}<label>Formato<select id="c-tipo" name="tipo">${[['video', 'Vídeo'], ['pdf', 'PDF'], ['lei', 'Texto da lei']].map(x => `<option value="${x[0]}" ${a.tipo === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></label></div><label class="lado"><input id="c-premium" type="checkbox" name="premium" ${a.premium ? 'checked' : ''}>Só para o plano Pro (use apenas em material seu)</label>${pe}</form>`; },
  concursos: () => { const c = editando; if (!c) return `<button class="sol" data-c="editar" data-k="concursos">Novo edital</button>${buscaLista(S.concursos.length > 8, { alvo: '#adm-concursos', rotulo: 'Pesquisar edital', placeholder: 'Órgão, cargo ou banca', singular: 'edital', plural: 'editais', item: '.item' })}<div id="adm-concursos" style="margin-top:12px">${S.concursos.map(c => linhaAdmin('concursos', c, `${c.nome} · ${c.cargo}`, 'até ' + data(c.fim))).join('')}</div>`;
    return `<form data-f="guardar" data-k="concursos" style="max-width:760px"><h2>${c.id ? 'Editar edital' : 'Novo edital'}</h2><div class="duas">${campo('nome', 'Órgão', c.nome, 'required')}${campo('cargo', 'Cargo', c.cargo)}<label>Carreira (define a foto)<select id="c-carreira" name="carreira">${opcoes(K.carreiras.map(x => [x.id, x.nome]), c.carreira, 'Nenhuma')}</select></label></div><div class="duas">${campo('banca', 'Banca', c.banca)}${campo('vagas', 'Vagas', c.vagas)}${campo('salario', 'Remuneração', c.salario)}${campo('nivel', 'Escolaridade', c.nivel)}</div><div class="duas">${campo('inicio', 'Início das inscrições', c.inicio, 'type="date"')}${campo('fim', 'Fim das inscrições', c.fim, 'type="date" required')}${campo('prova', 'Data da prova', c.prova, 'type="date"')}</div>${campo('fonte', 'Link do edital', c.fonte, 'type="url"')}${campo('materias', 'Matérias da trilha, separadas por vírgula', c.materias?.join(', '))}${pe}</form>`; },
  ranking: () => { const r = ADM.rankingSuspeitos; if (!r) return '<p>Não deu para carregar o relatório.</p>';
    const flags = x => [x.percentual >= 95 && x.pontuaveis >= 50 ? '⚠️ % altíssimo com volume' : '', x.max_por_hora >= 60 ? '⚠️ velocidade alta (' + x.max_por_hora + '/h)' : '', x.contas_mesmo_aparelho ? '⚠️ ' + x.contas_mesmo_aparelho + ' conta(s) no mesmo aparelho' : '', x.contas_mesmo_ip ? '⚠️ ' + x.contas_mesmo_ip + ' conta(s) no mesmo IP' : '', !x.tem_cpf ? 'sem CPF' : '', Date.now() - new Date(x.desde).getTime() < 14 * 864e5 ? 'conta nova' : '', x.repetidas >= 20 ? x.repetidas + ' repetidas tentadas' : ''].filter(Boolean).join(' · ');
    return `<h2>Ranking da semana — conferência anti-fraude</h2><p class="cinza">Semana de ${esc(r.semanaInicio)}. Só a primeira resposta de cada questão pontua; questões do Caveira IA não valem ponto; teto de 300 pontuáveis/dia. Confira os ⚠️ antes de premiar sorteio.</p>` + buscaLista(r.alunos.length > 8, { alvo: '#adm-ranking', rotulo: 'Pesquisar aluno no ranking', placeholder: 'Nome ou e-mail', singular: 'aluno', plural: 'alunos', item: '.item' }) + '<div id="adm-ranking">' + (r.alunos.map(x => `<div class="item"><span><b>${esc(x.nome)}</b> ${x.admin ? '<span class="selo preto">Admin</span>' : x.pro ? '<span class="selo">Pro</span>' : ''}<br><span class="peq cinza">${esc(x.email)} · ${x.certas}/${x.pontuaveis} certas (${x.percentual}%) · máx ${x.max_por_hora}/h fora de simulado${flags(x) ? '<br>' + esc(flags(x)) : ''}</span></span></div>`).join('') || '<p>Ninguém pontuou esta semana.</p>') + '</div>'; },
  alunos: () => buscaLista(ADM.alunos.length > 8, { alvo: '#adm-alunos', rotulo: 'Pesquisar usuário', placeholder: 'Nome ou e-mail', singular: 'usuário', plural: 'usuários', item: '.item' }) + '<div id="adm-alunos">' + ADM.alunos.map(a => `<div class="item"><span class="linha">${BizuFoto.avatar(a.nome, a.foto, 'pequena')}<span class="selo ${a.total ? 'preto' : ''}">${a.admin ? 'Admin' : a.total ? 'Pro' : 'Grátis'}</span></span><span><b>${esc(a.nome)}</b><br><span class="peq cinza">${esc(a.email)} · ${n1(a.resolvidas, 'resposta', 'respostas')}${a.total && a.validade && !a.renova ? ' · Pro até ' + quando(a.validade) : ''}</span></span>${a.admin ? '' : a.renova ? `<button class="mini" data-c="cancelarRenovacaoDe" data-id="${esc(a.id)}">Cancelar renovação</button><button class="liso mini" data-c="novaSenha" data-id="${esc(a.id)}">Nova senha</button>` : `<button class="mini" data-c="mudarPlano" data-id="${esc(a.id)}" data-t="1" data-dias="7">${a.total ? '+7 dias' : 'Dar 7 dias'}</button><button class="mini" data-c="mudarPlano" data-id="${esc(a.id)}" data-t="1" data-dias="30">${a.total ? '+30 dias' : 'Dar 30 dias'}</button>${a.total ? `<button class="liso mini" data-c="mudarPlano" data-id="${esc(a.id)}" data-t="">Voltar ao grátis</button>` : ''}<button class="liso mini" data-c="novaSenha" data-id="${esc(a.id)}">Nova senha</button>`}</div>`).join('') + '</div>',
  config: () => { const c = ADM.config; return `<form data-f="configurar" style="max-width:760px"><div class="duas">${campo('nome', 'Nome do site', c.nome, 'required')}${campo('contato', 'E-mail ou WhatsApp de suporte', c.contato)}</div><div class="duas">${campo('mensal', 'Preço mensal (R$)', c.precos.mensal, 'inputmode="decimal"')}${campo('anual', 'Preço anual (0 esconde)', c.precos.anual, 'inputmode="decimal"')}${campo('limiteDiario', 'Questões grátis por dia', c.limiteDiario, 'type="number"')}${campo('cadernosGratis', 'Cadernos no plano grátis', c.cadernosGratis, 'type="number"')}</div>${campo('pix', 'Chave Pix manual, só sem o Mercado Pago', c.pix)}${campo('linkPagamento', 'Link de pagamento manual, só sem o Mercado Pago', c.linkPagamento, 'type="url"')}<p class="erro" role="alert"></p><button class="sol" style="justify-self:start">Salvar configurações</button></form>`; },
};

/* ---------- leitor de PDF e de leis, dentro do site ---------- */
const leitor = { zoom: 1 }; let pdfjs;
function fecharLeitor() { leitor.olho?.disconnect(); leitor.doc?.loadingTask.destroy(); Object.assign(leitor, { doc: null, olho: null, aula: null, ps: null, zoom: 1, toda: false }); }
async function carregarMaterial(a) {
  fecharLeitor(); leitor.aula = a; const cx = $('#leitor'); if (!cx) return; cx.innerHTML = '<p>Abrindo…</p>'; const vale = () => leitor.aula === a && cx.isConnected;
  // material premium: CPF na 1a vez (marca d'agua nome+CPF+data no servidor)
  if (a.premium && S.eu && !window.PREVIA && !(await garantirCpf('baixar'))) {
    if (vale()) cx.innerHTML = `<div class="vazio"><h3>Falta seu CPF</h3><p class="cinza">Pra abrir o material do Pro, informe o CPF uma única vez — ele vai na marca d'água contra cópia e revenda.</p><button data-c="tentarMaterial">Informar CPF e abrir</button></div>`;
    return;
  }
  try {
    if (window.PREVIA) { const m = window.PREVIA.material(a); if (!m) return cx.innerHTML = '<div class="vazio"><h3>No site hospedado, este material abre aqui</h3><p class="cinza">A prévia traz completos os PDFs "Crase sem medo" e "CTB: números que caem" e a Lei de Tortura.</p></div>', undefined; if (m.imagens) return montarPaginas(cx, m.imagens.map(src => ({ src, r: 1123 / 794 }))); leitor.ps = m.lei; return pintarLei(); }
    const r = (!a.premium && a.url?.startsWith('/pdf/')) ? await fetch(a.url) : await buscarMaterial('?id=' + encodeURIComponent(a.id)); // premium sempre pelo servidor: trava CPF + marca nome/CPF/data if (!vale()) return; if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || 'Não foi possível abrir.');
    if (a.tipo === 'lei') { const ps = await r.json(); if (!vale()) return; leitor.ps = ps; return pintarLei(); }
    const dados = await r.arrayBuffer(); if (!vale()) return;
    await carregarPdfjs();
    const doc = await pdfjs.getDocument({ data: dados, wasmUrl: '/pdfjs/wasm/', standardFontDataUrl: '/pdfjs/standard_fonts/', isEvalSupported: false }).promise; if (!vale()) return doc.loadingTask.destroy();
    leitor.doc = doc; const p = await doc.getPage(1); if (!vale()) return; const v = p.getViewport({ scale: 1 }); montarPaginas(cx, Array.from({ length: doc.numPages }, () => ({ r: v.height / v.width })));
  } catch (e) { if (vale()) cx.innerHTML = `<div class="vazio"><h3>Não deu para abrir agora</h3><p class="cinza">${esc(e.message)}</p><button data-c="tentarMaterial">Tentar de novo</button></div>`; }
}
function montarPaginas(cx, ps) {
  cx.innerHTML = `<div class="barra-pdf"><span id="pg">Página 1 de ${ps.length}</span><button data-c="zoom" data-z="-0.5" aria-label="Diminuir">−</button><button data-c="zoom" data-z="0.5" aria-label="Aumentar">+</button></div><div class="folhas" tabindex="0" aria-label="Páginas do PDF">${ps.map((p, i) => `<div class="folha" data-p="${i + 1}">${p.src ? `<img src="${esc(p.src)}" alt="Página ${i + 1}">` : ''}</div>`).join('')}</div>`;
  leitor.paginas = ps; const fs = $('.folhas'); medirPaginas();
  fs.addEventListener('scroll', () => { const y = fs.scrollTop + fs.clientHeight / 2, a = [...fs.children].filter(f => f.offsetTop - fs.offsetTop <= y).pop(); if (a) $('#pg').textContent = `Página ${a.dataset.p} de ${ps.length}`; }, { passive: true });
  if (!leitor.doc) return;
  leitor.olho = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? desenhar(e.target) : e.target.replaceChildren()), { root: fs, rootMargin: '100% 0px' }); [...fs.children].forEach(f => leitor.olho.observe(f));
}
function medirPaginas() { const fs = $('.folhas'); if (!fs) return; const w = (fs.clientWidth - 24) * leitor.zoom, y = fs.scrollTop / fs.scrollHeight; [...fs.children].forEach((f, i) => { f.style.width = w + 'px'; f.style.height = w * leitor.paginas[i].r + 'px'; if (leitor.doc && f.firstChild) desenhar(f); }); fs.scrollTop = y * fs.scrollHeight; }
async function desenhar(f) {
  const doc = leitor.doc, w = parseFloat(f.style.width), i = +f.dataset.p, marca = f.marca = {}; if (!doc) return;
  try { const p = await doc.getPage(i); if (f.marca !== marca || leitor.doc !== doc) return; const b = p.getViewport({ scale: 1 }), r = b.height / b.width; if (Math.abs(r - leitor.paginas[i - 1].r) > .01) { leitor.paginas[i - 1].r = r; f.style.height = w * r + 'px'; }
    const v = p.getViewport({ scale: Math.min(w * Math.min(devicePixelRatio || 1, 2), 2400) / b.width }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Página ' + i);
    await p.render({ canvasContext: c.getContext('2d'), canvas: c, viewport: v }).promise; if (f.marca === marca && leitor.doc === doc) f.replaceChildren(c); } catch (e) { console.warn(e); }
}
function pintarLei() {
  const cx = $('#leitor'), a = leitor.aula, ps = leitor.ps; if (!cx || !ps) return; const m = /arts?\.\s*(.+)$/i.exec(a.titulo), ns = m ? (m[1].match(/\d+/g) || []).map(Number) : [], faixa = / a /.test(m?.[1] || ''); let l = ps;
  if (ns.length && !leitor.toda) { l = []; let ant = 0; for (const p of ps) { if (p.n && p.a < ant - 30) break; if (p.n) ant = Math.max(ant, p.a); if (faixa ? p.a >= ns[0] && p.a <= ns[1] : ns.includes(p.a)) l.push(p); } if (!l.length) l = ps; }
  cx.innerHTML = `<div class="barra-pdf"><span>${l === ps ? 'Lei completa' : esc(m[0])}</span>${ns.length ? `<button data-c="leiToda">${leitor.toda ? 'Só este assunto' : 'Ver lei completa'}</button>` : ''}</div><div class="folhas lei" tabindex="0">${l.map(p => { const t = p.n ? /^(Art\s*\.?\s*[\d.]+\s*[ºo°]?(?:-[A-Z]+)?\.?)(.*)$/s.exec(p.t) : null; return `<p>${t ? `<b>${esc(t[1])}</b>${esc(t[2])}` : esc(p.t)}</p>`; }).join('')}<p class="peq cinza">Texto do Planalto, sem os trechos riscados na fonte. Não substitui a publicação oficial. <a href="${esc(a.url)}" target="_blank" rel="noopener">Conferir na fonte</a></p></div>`;
}
addEventListener('resize', () => { clearTimeout(medirPaginas.t); medirPaginas.t = setTimeout(medirPaginas, 200); });

/* ---------- Pix: mostra o código e espera a confirmação ---------- */
function telaPix(p) {
  const minha = ++vez, copia = `<button class="forte" data-c="copiar" data-t="${esc(p.qr)}">Copiar código Pix</button>`;
  tela.innerHTML = `<section class="faixa"><div class="pagar pix"><a href="#pagar" data-c="tentar">Formas de pagamento</a><h1>Pague ${reais(p.valor)} com Pix</h1><p class="cinza">Copie o código e cole no aplicativo do seu banco, ou leia o QR Code.</p>${copia}${p.imagem ? `<img src="${esc(p.imagem)}" width="240" height="240" alt="QR Code do Pix">` : ''}<code>${esc(p.qr)}</code><p class="esperando" role="status"><i></i><span>Esperando o pagamento. Esta tela muda sozinha.</span></p><p class="peq cinza">O código vale até ${new Date(p.vence).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Se você sair daqui depois de pagar, o acesso é liberado do mesmo jeito.</p>${window.PREVIA ? `<button class="sol" data-c="simular" data-m="pix" data-id="${esc(p.pedido)}">Simular pagamento aprovado</button>` : ''}</div></section>`; scrollTo(0, 0);
  if (window.PREVIA) return;
  const olhar = async () => { if (minha !== vez) return; let r; try { r = await api('conferirPagamento', { pedido: p.pedido }); } catch {} if (minha !== vez) return;
    if (r?.situacao === 'aprovado') { await recarregar(); return ir('pago'); }
    if (r?.situacao === 'recusado' || Date.now() > p.vence + 6e4) { $('.esperando').outerHTML = `<p class="erro">Este código venceu. Se você já pagou, o acesso é liberado em alguns minutos.</p><button class="sol" data-c="pagarPix">Gerar novo código</button>`; return; }
    setTimeout(olhar, 4000); };
  setTimeout(olhar, 4000);
}

/* ---------- montagem do caderno ---------- */
function filtrosDoCaderno() { const f = new FormData($('#monta')), l = n => f.getAll(n), inteiras = l('mat'); return { topicos: [...inteiras.map(m => [m]), ...l('ass').map(JSON.parse).filter(([m]) => !inteiras.includes(m))], banca: l('banca'), ano: l('ano'), orgao: l('orgao'), cargo: l('cargo'), nivel: l('nivel'), tipo: l('tipo'), busca: f.get('busca'), origem: f.get('origem'), situacao: f.get('situacao') }; }
async function contarCaderno() {
  if (!$('#monta')) return; const v = contarCaderno.v = (contarCaderno.v || 0) + 1;
  for (const g of $('#monta').querySelectorAll('.grupo')) { const n = g.querySelectorAll('input[type=checkbox]:checked').length; $('.conta', g).textContent = n || ''; }
  try { const r = await api('contar', { filtros: filtrosDoCaderno() }); if (v !== contarCaderno.v || !$('#qtd-total')) return; $('#qtd-total').textContent = r.total.toLocaleString('pt-BR'); $('#qtd-aviso').textContent = r.exclusivas ? `${n1(r.exclusivas, 'é exclusiva', 'são exclusivas')} de assinantes.` : ''; } catch (e) { avisar(e.message); }
}

/* ---------- administração: busca de questões e importação de provas ---------- */
async function listarQuestoes() { const c = $('#busca-adm'); if (!c) return; const r = await api('buscarQuestoes', { busca: c.value }); if (!$('#lista-adm') || c.value !== $('#busca-adm').value) return; $('#total-adm').textContent = `${n1(r.total, 'questão', 'questões')}${r.total > 100 ? ', mostrando as 100 mais recentes' : ''}`; $('#lista-adm').innerHTML = r.itens.map(q => linhaAdmin('questoes', q, `Q${q.id} · ${q.materia} · ${q.enunciado}`, q.premium ? 'Pro' : q.inedita ? 'Inédita' : 'Prova')).join('') || '<p>Nada encontrado.</p>'; }
const revisaoHTML = (q, i) => `<details class="rev ${q.usar ? '' : 'fora'}" data-i="${i}" data-busca-texto="${esc(q.numero + ' ' + (q.materia || '') + ' ' + (q.assunto || '') + ' ' + q.enunciado)}" ${q.problema ? 'open' : ''}><summary><input type="checkbox" data-m="rev" data-k="usar" aria-label="Usar questão ${q.numero}" ${q.usar ? 'checked' : ''}><b>${q.numero}</b><span class="rev-t">${esc(q.enunciado.slice(0, 80))}</span>${q.problema ? `<span class="selo nao">${esc(q.problema)}</span>` : `<span class="selo ok">${q.tipo === 'CE' ? ['Certo', 'Errado'][q.gabarito] : LETRAS[q.gabarito]}</span>`}</summary><div class="rev-c"><div class="duas"><label>Matéria<input data-m="rev" data-k="materia" list="materias" value="${esc(q.materia)}"></label><label>Assunto<input data-m="rev" data-k="assunto" value="${esc(q.assunto)}"></label><label>Gabarito<select data-m="rev" data-k="gabarito">${opcoes((q.tipo === 'CE' ? ['Certo', 'Errado'] : q.alternativas.map((_, k) => LETRAS[k])).map((t, k) => [k, t]), q.gabarito < 0 ? '' : q.gabarito, 'Escolha')}</select></label></div><button type="button" class="mini" data-c="repetirMateria" data-i="${i}">Repetir matéria nas seguintes</button>${q.apoio ? `<label>Texto de apoio<textarea data-m="rev" data-k="apoio" rows="4">${esc(q.apoio)}</textarea></label>` : ''}<label>Enunciado<textarea data-m="rev" data-k="enunciado" rows="4">${esc(q.enunciado)}</textarea></label>${q.tipo === 'CE' ? '' : q.alternativas.map((a, k) => `<label>${LETRAS[k]}<textarea data-m="rev" data-k="alt${k}" rows="1">${esc(a)}</textarea></label>`).join('')}<label>Figura<input type="file" accept="image/*" data-m="rev" data-k="imagem"></label></div></details>`;
async function carregarPdfjs() { if (!pdfjs) { const b = new URL(window.PREVIA ? 'pdfjs/' : '/pdfjs/', document.baseURI).href; pdfjs = await import(b + (window.PREVIA ? 'pdf.min.js' : 'pdf.min.mjs')); pdfjs.GlobalWorkerOptions.workerSrc = b + (window.PREVIA ? 'pdf.worker.min.js' : 'pdf.worker.min.mjs'); } return pdfjs; }
async function linhasDoPdf(dados, colunas) { const lib = await carregarPdfjs(), doc = await lib.getDocument({ data: dados, isEvalSupported: false, ...(window.PREVIA ? {} : { wasmUrl: '/pdfjs/wasm/', standardFontDataUrl: '/pdfjs/standard_fonts/' }) }).promise, ps = []; for (let i = 1; i <= doc.numPages; i++) { const p = await doc.getPage(i), c = await p.getTextContent(); v = p.getViewport({ scale: 1 }); ps.push({ itens: c.items, largura: v.width, altura: v.height }); } doc.loadingTask.destroy(); const ls = PROVAS.lerPaginas(ps, colunas); if (!ls.length) throw new Error('Este PDF é só imagem, sem texto para ler. Procure a versão original no site da banca.'); return ls; }
async function pegarPdf(campo, url) { const f = $(campo).files[0]; if (f) return f.arrayBuffer(); if (!url) return null; if (window.PREVIA) throw new Error('Na prévia, envie o arquivo do PDF. O link funciona no site hospedado.'); const r = await buscarMaterial('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) }); if (!r.ok) throw new Error((await r.json()).erro); return r.arrayBuffer(); }
function porGabarito(i) { PV.gab = i; PV.qs = PROVAS.aplicarGabarito(PV.qs, PV.gabs[i]?.mapa).map(q => ({ ...q, assunto: q.assunto || '', usar: !!q.materia && q.gabarito >= 0 && q.problema !== 'Gabarito não combina com as alternativas' })); for (const q of PV.qs) if (!q.materia && !q.problema) q.problema = 'Escolha a matéria'; }

/* ---------- navegação ---------- */
async function abrir() {
  fecharLeitor();
  const minha = ++vez, [r, ...resto] = (location.hash.slice(1) || 'inicio').split('-');
  try { const html = await (r === 'concursos' ? telas.editais() : Object.hasOwn(telas, r) ? telas[r](resto.join('-')) : telas.inicio()); if (minha !== vez) return; tela.innerHTML = html; }
  catch (e) { if (minha !== vez) return; tela.innerHTML = `<section class="faixa"><div class="vazio"><h2>Não deu para abrir</h2><p>${esc(e.message)}</p><button data-c="tentar">Tentar de novo</button></div></section>`; }
  moldura();
  const g = $('main .guias'), at = g && $('[aria-current],[aria-selected=true]', g); if (at) g.scrollLeft = at.offsetLeft - g.offsetLeft - 16;
}
async function abrirQuestao() {
  if (!ids.length || !$('#palco')) return; const id = ids[pos];
  try { const q = await api('questao', { id }); if (ids[pos] !== id || !$('#palco')) return; Q = { ...q, riscos: new Set() };
    // Anti-burla: ja respondeu = travada com gabarito/comentario, sem
    // Responder de novo. Excecao: sessao de revisao/caderno, onde refazer
    // e treino (servidor marca pontua=false, nao conta ranking/desempenho).
    if (Q.respostaAnterior && !F.caderno && !F.simuladoIds) {
      Q.escolha = Q.respostaAnterior.alternativa;
      Q.resposta = Q.respostaAnterior; Q.travada = true;
    } } catch (e) { return avisar(e.message); }
  $('#palco').innerHTML = `<div class="navq"><button data-c="anterior" aria-label="Questão anterior" ${pos ? '' : 'disabled'}>${ic('antes')}</button><span><b>${pos + 1}</b> de ${ids.length}</span><div class="linha">${S.eu ? `<button class="liso" data-c="marcar" aria-pressed="${Q.marcada}" aria-label="Favoritar questão">${ic('marca', 22, Q.marcada)}<span class="so-largo">Favoritar</span></button>` : ''}${pos < ids.length - 1 ? `<button class="forte" data-c="proxima">Próxima${ic('depois')}</button>` : F.caderno ? `<a class="bt sol" href="#caderno-${esc(F.caderno)}">Ver desempenho</a>` : `<a class="bt sol" href="#painel">Ver desempenho</a>`}</div></div><div class="caixa">${questaoHTML(Q)}</div>`; pintarQ();
}
const passo = d => { let p = pos + d; if (p < 0 || p >= ids.length) return;
  if (d > 0 && !F.simuladoIds && !['erradas', 'certas', 'marcadas'].includes(F.situacao))
    while (p < ids.length - 1 && feitasPos.has(p)) p++;
  pos = p; abrirQuestao(); scrollTo({ top: 0 }); };
// De onde o aluno entrou nas questões: o botão de voltar aponta pra tela
// anterior (trilha do curso, matéria, caderno...). Resposta dada já fica
// salva no servidor ao responder, então voltar não perde nada.
const origemQuestoes = () => {
  const h = location.hash.slice(1), rota = h.split('-')[0];
  if (!h || rota === 'questoes') return F.voltar || null; // já estava nas questões: mantém a origem
  const rotulos = { concurso: 'Voltar para as matérias', aulas: h.includes('-') ? 'Voltar para os assuntos' : 'Voltar para as matérias', aula: 'Voltar para a aula', carreira: 'Voltar para a carreira', editais: 'Voltar para os editais', bancas: 'Voltar para bancas anteriores', provas: 'Voltar para bancas anteriores', caderno: 'Voltar para o caderno', cadernos: 'Voltar para meus cadernos', simulados: 'Voltar para meus simulados', simulado: 'Voltar para simulados', revisao: 'Voltar para a revisão', assistente: 'Voltar para o Caveira', mapa: 'Voltar para o meu mapa', trilha: 'Voltar para a Trilha Bizurada', painel: 'Voltar para meu desempenho', perfil: h === 'perfil-favoritas' ? 'Voltar para as favoritas' : 'Voltar para meu perfil', inicio: S?.eu ? 'Voltar para meu painel' : 'Voltar para o início' };
  return rotulos[rota] ? { href: '#' + h, rotulo: rotulos[rota] } : null;
};
const estudar = (f, exata) => { F = { ...f, voltar: f.voltar || origemQuestoes() }; pos = 0; pularFeitas = !exata; ir('questoes'); };
// botões que apagam pedem um segundo toque
const confirmar = b => { if (b.dataset.sim) return true; const t = b.innerHTML; b.dataset.sim = 1; b.textContent = 'Toque de novo para confirmar'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sim; b.innerHTML = t; } }, 3500); return false; };

const cliques = {
  tentar: abrir, anterior: () => passo(-1), proxima: () => passo(1),
  escolher: b => { if (!Q || Q.resposta) return; Q.escolha = +b.dataset.i; Q.riscos?.delete(Q.escolha); pintarQ(); $(`[data-c=escolher][data-i="${Q.escolha}"]`)?.focus(); },
  riscar: b => { if (!Q || Q.resposta) return; const i = +b.dataset.i; Q.riscos ??= new Set(); Q.riscos.has(i) ? Q.riscos.delete(i) : Q.riscos.add(i); if (Q.escolha === i) Q.escolha = null; pintarQ(); $(`[data-c=riscar][data-i="${i}"]`)?.focus(); },
  async responder(b) {
    if (!Q || Q.resposta || Q.escolha == null || pediu) return;
    if (!S.eu && !Q.vitrine) return ir('cadastro');
    pediu = true; const q = Q;
    if (b) { b.disabled = true; b.textContent = 'Salvando…'; }
    try { q.resposta = await api(q.vitrine ? 'provar' : 'responder', { id: q.id, alternativa: q.escolha, ...(F.caderno && !q.vitrine ? { caderno: F.caderno } : {}) }); if (!q.vitrine) feitasPos.add(pos); if (q === Q) pintarQ(); } catch (e) { erroQ(e); if (q === Q && !q.resposta) pintarQ(), erroQ(e); } finally { pediu = false; }
  },
  async verExplicacao(b) {
    if (!Q || Q.resposta || pediu) return;
    if (!S.eu) return ir('cadastro');
    if (!confirm('Abrir a explicação conta como branco: não pontua, não vira erro, mas depois não dá pra responder valendo. Abrir a explicação do professor e os comentários dos alunos?')) return;
    pediu = true; const q = Q;
    if (b) { b.disabled = true; b.textContent = 'Abrindo…'; }
    try { q.resposta = await api('verExplicacao', { id: q.id }); q.travada = true; feitasPos.add(pos); if (q === Q) pintarQ(); }
    catch (e) { if (q === Q && !q.resposta) pintarQ(); erroQ(e); }
    finally { pediu = false; }
  },
  async guia(b) { Q.guia = b.dataset.k; pintarQ(); if (Q.guia === 'alunos' && !Q.comentarios) { const q = Q; q.comentarios = (await api('comentarios', { id: q.id })).itens; if (q === Q) pintarQ(); } },
  async curtir(b) { const c = await api('curtir', { id: b.dataset.id }); Q.comentarios = Q.comentarios.map(x => x.id === c.id ? c : x); b.innerHTML = `${ic('gosta', 18, c.curti)}${c.curtidas} <span class="peq">Útil</span>`; b.setAttribute('aria-pressed', c.curti); },
  responderComentario(b) { const slot = document.querySelector(`[data-slot="${b.dataset.id}"]`); if (slot) { slot.innerHTML = `<form class="responder-form" data-f="responderComentario" data-pai="${esc(b.dataset.id)}"><label>Responder a ${esc(b.dataset.nome)}${editorTextoHTML({ maxlength: 2000, required: true, placeholder: 'Escreva sua resposta' })}</label><div class="linha"><button class="forte mini">Publicar resposta</button><button type="button" class="liso mini" data-c="cancelarResposta">Cancelar</button></div></form>`; slot.querySelector('textarea').focus(); } },
  cancelarResposta(b) { b.closest('.responder-slot').innerHTML = ''; },
  async apagarComentario(b) { const temRespostas = Q.comentarios.some(x => x.pai === b.dataset.id); if (!confirm(temRespostas ? 'Excluir este comentário? As respostas dos outros alunos continuam aparecendo.' : 'Excluir este comentário?')) return; const r = await api('apagarComentario', { id: b.dataset.id }); if (r?.excluido) { Q.comentarios = Q.comentarios.map(x => x.id === b.dataset.id ? { ...x, excluido: true, texto: '' } : x); } else { const removidos = Q.comentarios.filter(x => x.id === b.dataset.id || x.pai === b.dataset.id).length; Q.comentarios = Q.comentarios.filter(x => x.id !== b.dataset.id && x.pai !== b.dataset.id); Q.resposta.comentarios -= removidos; } pintarQ(); avisar('Comentário excluído'); },
  async marcar(b) { const r = await api('marcar', { id: Q.id }); Q.marcada = r.marcada; b.innerHTML = `${ic('marca', 22, r.marcada)}<span class="so-largo">Favoritar</span>`; b.setAttribute('aria-pressed', r.marcada); avisar(r.marcada ? 'Salva em Meu perfil, Favoritas' : 'Retirada das favoritas'); },
  async seguirCurso(b) { const id = b.dataset.id, seguindo = S.eu.cursos.includes(id); if (seguindo && !confirmarRemoverCurso(S.concursos.find(c => c.id === id)?.nome)) return; b.disabled = true; try { const r = await api('seguirCurso', { id }); S.eu.cursos = r.cursos; b.outerHTML = botaoCurso(id); avisar(r.cursos.includes(id) ? 'Curso salvo em Meus cursos' : 'Curso removido dos seus cursos. Seu progresso continua salvo.'); } catch (e) { b.disabled = false; throw e; } },
  async removerCurso(b) { const id = b.dataset.id; if (!confirmarRemoverCurso(b.dataset.nome)) return; b.disabled = true; try { if (S.eu.cursos.includes(id)) { const r = await api('seguirCurso', { id }); S.eu.cursos = r.cursos; } avisar('Curso removido dos seus cursos. Seu progresso continua salvo.'); if (b.dataset.painel) return abrir(); const cartao = b.closest('[data-curso]'), grade = $('#meus-cursos'); cartao?.remove(); if (grade && !grade.children.length) grade.outerHTML = cursosVazio(); } catch (e) { b.disabled = false; throw e; } },
  async concluirAula(b) { const r = await api('concluirAula', { id: b.dataset.id }); S.eu.vistas = r.vistas; b.outerHTML = botaoVista(b.dataset.id); },
  async desfavoritar(b) { await api('marcar', { id: b.dataset.id }); avisar('Retirada das favoritas'); abrir(); },
  async abrirFavorita(b) { F = { situacao: 'marcadas', voltar: { href: '#perfil-favoritas', rotulo: 'Voltar para as favoritas' } }; pos = Math.max(0, (await api('questoes', { filtros: { ...F, voltar: undefined } })).ids.indexOf(b.dataset.id)); pularFeitas = false; ir('questoes'); },
  limparFiltros: () => estudar({}), situacao: b => estudar({ situacao: b.dataset.s }), abrirNumero: b => estudar({ busca: b.dataset.id }, true),
  escolherFiltro(b) { const form = b.closest('form'), hid = form && $('#f-' + b.dataset.nome, form); if (!hid) return; hid.value = b.dataset.v || ''; hid.dispatchEvent(new Event('change', { bubbles: true })); },
  escolherAssunto(b) { const form = b.closest('form'); if (!form) return estudar({ materia: b.dataset.m || undefined, assunto: b.dataset.a || undefined }); const sel = $('#f-materia', form), hid = $('#f-assunto', form); if (b.dataset.m && sel && [...form.querySelectorAll('button[data-nome="materia"]')].some(x => x.dataset.v === b.dataset.m)) sel.value = b.dataset.m; if (hid) { hid.value = b.dataset.a || ''; hid.dispatchEvent(new Event('change', { bubbles: true })); } },
  treinar: b => estudar({ materia: b.dataset.m, assunto: b.dataset.s || '' }), porCarreira: b => estudar({ carreira: b.dataset.id }), limparAulas: () => { buscaAula = tipoAula = ''; abrir(); }, rolar: b => $('#a' + b.dataset.i).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }),
  async periodoDesempenho(b) { const el = $('#pa-desempenho'); if (!el || b.disabled) return; b.disabled = true; try { const d = await api('desempenho', { dias: +b.dataset.dias }); el.innerHTML = window.BizuPainel.desempenhoHTML(d, esc, null, S.eu); } catch (e) { b.disabled = false; throw e; } },
  graficoDesempenho(b) { const el = $('#pa-desempenho'); if (el) el.innerHTML = window.BizuPainel.redesenharDesempenho(b.dataset.tipo, esc); },
  abaEdital: b => { abaEdital = b.dataset.k; abrir(); }, limparBuscaEdital: () => { buscaEdital = grupoEdital = ''; abrir().then(() => $('#edital-busca')?.focus()); }, grupoEdital: b => { grupoEdital = b.dataset.k; abrir(); }, novaNoticia: () => { abaAdmin = 'noticias'; editando = {}; abrir().then(() => scrollTo(0, 0)); }, inserirFotoTexto: () => { const link = ($('#c-fotoLink')?.value || '').trim(); if (!/^https:\/\/[^\s"'<>]+$/.test(link)) return avisar('Cole um link https válido da foto, ou envie o arquivo.'); inserirFotoNoTexto(link); },
  abrirCaderno(b) { F = { caderno: b.dataset.id, nomeCaderno: b.dataset.n, voltar: { href: '#caderno-' + b.dataset.id, rotulo: 'Voltar para o caderno' }, ...(b.dataset.s ? { situacao: b.dataset.s } : {}) }; pos = 0; pularFeitas = true; ir('questoes'); },
  novoCaderno: () => ir('novocaderno'), abrirProva: b => { const { total, ...p } = S.provas[+b.dataset.i]; estudar({ ...p, origem: 'provas' }); },
  async reiniciarCaderno(b) { if (!confirmar(b)) return; await api('editarCaderno', { id: b.dataset.id, reiniciar: true }); avisar('Desempenho zerado'); abrir(); },
  async apagarCaderno(b) { if (confirmar(b)) { await api('apagarCaderno', { id: b.dataset.id }); if (F.caderno === b.dataset.id) F = {}; avisar('Caderno apagado'); ir('cadernos'); } },
zoom: b => { leitor.zoom = Math.min(3, Math.max(1, leitor.zoom + +b.dataset.z)); medirPaginas(); }, leiToda: () => { leitor.toda = !leitor.toda; pintarLei(); }, tentarMaterial: () => carregarMaterial(leitor.aula),
  async irPagar(b) { periodo = b.dataset.p; if (S.eu && !(await garantirCpf('assinar'))) return; if (S.pagamento.ativo) return ir('pagar'); return cliques.assinar(b); },
  async pagarCartao(b) { if (!(await garantirCpf('assinar'))) return; location.href = b.dataset.href; },
  async informarCpf() { if (await garantirCpf('conta')) { avisar('CPF salvo. Obrigado! 💀'); abrir(); } },
  async pagarPix(b) { if (!(await garantirCpf('assinar'))) return; b.disabled = true; try { telaPix(await api('pagarPix', { periodo })); } finally { b.disabled = false; } },
  async simular(b) { const p = await window.PREVIA.simular(b.dataset.m, b.dataset.id, periodo); await recarregar(); ir('pago'); },
  async cancelarRenovacao(b) { if (!confirmar(b)) return; const r = await api('cancelarRenovacao'); await recarregar(); await abrir(); avisar(`Renovação cancelada. Seu acesso continua até ${quando(r.validade)}`); },
  async cancelarRenovacaoDe(b) { if (!confirmar(b)) return; await api('cancelarRenovacaoDe', { id: b.dataset.id }); avisar('Renovação cancelada'); abrir(); },
  async assinar(b) {
    if (!S.eu) return ir('cadastro'); if (!(await garantirCpf('assinar'))) return; const r = await api('assinar', { periodo: b.dataset.p }); vez++;
    tela.innerHTML = `<section class="faixa"><div class="entrada"><h1>Falta só o pagamento</h1><div class="caixa amarela"><p>Plano Pro ${r.pedido.periodo}</p><p class="preco">${reais(r.pedido.valor)}</p></div>${r.linkPagamento ? `<a class="bt forte" href="${esc(r.linkPagamento)}" target="_blank" rel="noopener">Pagar agora</a>` : ''}${r.pix ? `<div class="pilha"><h3>Pagar com Pix</h3><code>${esc(r.pix)}</code><button data-c="copiar" data-t="${esc(r.pix)}">Copiar chave Pix</button></div>` : ''}${!r.pix && !r.linkPagamento ? '<p class="erro">O pagamento ainda não foi configurado. O administrador define a chave Pix ou o link em Administração, Configurações.</p>' : ''}<p class="cinza">Seu acesso é liberado assim que o pagamento for conferido. Acompanhe pelo painel.</p><a class="bt" href="#painel">Ir para o painel</a></div></section>`; scrollTo(0, 0);
  },
  async copiar(b) { try { await navigator.clipboard.writeText(b.dataset.t); avisar('Copiado'); } catch { avisar('Selecione o texto e copie manualmente'); } },
  async sair() { await api('sair'); F = {}; await recarregar(); ir('inicio'); },
  async sairTodos(b) { if (!confirmar(b)) return; await api('sairTodos'); F = {}; await recarregar(); avisar('Você saiu de todos os aparelhos'); ir('inicio'); },
  async entrarGoogle(b) { exigirAceite(); b.disabled = true; try { await api('entrarComGoogle', { destino: 'perfil' }); } catch (e) { b.disabled = false; throw e; } },
  async reenviarConfirmacao(b) { b.disabled = true; try { await api('reenviarConfirmacao', { email: b.dataset.email }); avisar('Link reenviado. Confira seu e-mail (e a caixa de spam).'); } finally { b.disabled = false; } },
  async excluirConta(b) { if (!confirmar(b)) return; const senha = prompt('Para excluir a conta, digite sua senha atual:'); if (!senha) return; await api('excluirConta', { senha }); await recarregar(); avisar('Conta excluída'); ir('inicio'); },
  async previaEntrar(b) { window.PREVIA.entrar(b.dataset.u); F = {}; editando = null; abaAdmin = 'visao'; await recarregar(); ir(S.eu.admin ? 'admin' : 'perfil'); },
  // Assistente Caveira: montar o pedido é livre; só cavGerar gasta uso
  cavTentar() { if (CAV) { CAV.status = null; CAV.erroStatus = ''; } abrir(); },
  cavCarreira(b) { const id = b.dataset.id; CAV.pedido.carreira = CAV.pedido.carreira === id ? '' : id; CAV.recado = ''; abrir(); },
  cavMateria(b) { const m = b.dataset.id, l = CAV.pedido.materias; CAV.pedido.materias = l.includes(m) ? l.filter(x => x !== m) : [...l, m]; abrir(); },
  cavQtd: b => { CAV.pedido.quantidade = +b.dataset.id; abrir(); },
  cavBanca: b => { CAV.pedido.banca = b.dataset.id; abrir(); },
  cavNivel: b => { CAV.pedido.nivel = +b.dataset.id; abrir(); },
  cavLimpar() { CAV.pedido = cavNovo().pedido; CAV.texto = ''; CAV.recado = ''; CAV.erro = ''; abrir(); },
  async cavExcluirSimulado(b) {
    if (!confirm('Excluir este simulado? Não dá pra desfazer. O caderno dele também sai da sua lista; as questões continuam no banco.')) return;
    b.disabled = true;
    try {
      const r = await api('assistenteExcluirSimulado', { id: b.dataset.id });
      if (F.caderno && r.cadernoId === F.caderno) F = {};
      if (CAV) CAV.status = await api('assistenteStatus');
      avisar('Simulado excluído');
      abrir();
    } catch (e) { b.disabled = false; throw e; }
  },
  async cavExcluirSimulados(b) {
    if (!confirm('Excluir todos os seus simulados do Caveira? Não dá pra desfazer. Os cadernos deles também saem da sua lista; as questões continuam no banco.')) return;
    if (!confirm('Tem certeza mesmo? Todos os simulados salvos serão excluídos.')) return;
    b.disabled = true;
    try {
      const r = await api('assistenteExcluirSimulados');
      CAV.status = await api('assistenteStatus');
      avisar(r.excluidos ? `${n1(r.excluidos, 'simulado excluído', 'simulados excluídos')}` : 'Nenhum simulado para excluir');
      abrir();
    } catch (e) { b.disabled = false; throw e; }
  },
  async cronExcluirSimulado(b) {
    const aberto = b.dataset.aberto === '1';
    if (!confirm(aberto
      ? 'Excluir este simulado em andamento? Você perde o progresso e as respostas salvas dele, e não dá pra desfazer. Excluir não devolve o simulado grátis da semana.'
      : 'Excluir este simulado? Não dá pra desfazer. Ele sai da sua lista; suas respostas e seu desempenho continuam contando, e excluir não devolve o simulado grátis da semana.')) return;
    b.disabled = true;
    try {
      await api('simuladoExcluir', { id: b.dataset.id });
      avisar('Simulado excluído');
      abrir();
    } catch (e) { b.disabled = false; throw e; }
  },
  async cavGerar(b) {
    if (!CAV || CAV.gerando) return;
    CAV.gerando = true; CAV.erro = ''; b.disabled = true; b.textContent = 'Montando seu simulado…';
    try {
      // Texto digitado vale mesmo sem tocar em "Interpretar": interpreta
      // agora e a matéria citada TRAVA o pedido (não vem aleatório).
      const digitado = ($('#cav-texto')?.value ?? CAV.texto ?? '').trim();
      if (digitado) {
        CAV.texto = digitado;
        const r = interpretarPedido(digitado, cavContexto());
        if (r.materias.length) CAV.pedido.materias = r.materias;
        if (r.quantidade) CAV.pedido.quantidade = r.quantidade;
        if (r.banca) CAV.pedido.banca = r.banca;
        if (r.nivel) CAV.pedido.nivel = r.nivel;
        if (r.carreira) CAV.pedido.carreira = r.carreira;
        if (r.foco) CAV.pedido.foco = r.foco;
      }
      const p = CAV.pedido;
      const car = K.carreiras.find(c => c.id === p.carreira);
      const materiasEfetivas = p.materias.length ? p.materias : (car ? car.materias.filter(m => S.materias[m]) : []);
      const pedido = { materias: materiasEfetivas, quantidade: p.quantidade, banca: p.banca || null, nivel: p.nivel || null, carreira: p.carreira || null, foco: p.foco || null, texto: CAV.texto || null };
      // Primeiro tenta a IA (questões inéditas do Gemini, chave só no
      // servidor). Sem chave, cota estourada ou função ainda não publicada,
      // cai no gerador do banco — sem gastar uso extra, porque a IA só
      // registra uso quando entrega. Plano/login são trava: não caem.
      let r;
      try { r = await api('assistenteGerarIA', { pedido }); }
      catch (e) {
        if (['plano', 'entrar', 'limite', 'sessao'].includes(e.codigo)) throw e;
        r = await api('assistenteGerar', { pedido });
      }
      const fonte = r.fonte === 'ia' ? '✨ Simulado gerado por IA, com questões inéditas. ' : '📚 Simulado montado com questões do banco. ';
      if (CAV.status) {
        CAV.status.usosRestantes = r.usosRestantes;
        CAV.status.historico = [{ id: r.simuladoId, pedido: r.pedidoEfetivo, total: r.total, cadernoId: r.cadernoId, titulo: r.titulo, criadoEm: Date.now() }, ...(CAV.status.historico || [])];
      }
      F = { ...(r.cadernoId ? { caderno: r.cadernoId } : { simuladoIds: r.ids }), nomeCaderno: r.titulo || 'Simulado Caveira', voltar: { href: '#simulados', rotulo: 'Voltar para meus simulados' }, avisoSimulado: `✅ Simulado pronto e salvo em Meu perfil → Meus simulados: ${cavResumo(p)} (${n1(r.total, 'questão', 'questões')}). ` + fonte + (r.aviso || '') };
      pos = 0; pularFeitas = false; // simulado do Caveira começa da primeira
      avisar(r.aviso || `${fonte}Simulado pronto: ${n1(r.total, 'questão', 'questões')}. Bons estudos!`);
      ir('questoes');
    } catch (e) {
      if (e.codigo === 'plano' && CAV.status) CAV.status.usosRestantes = 0; // mostra o paywall
      if (e.codigo === 'entrar') { CAV.gerando = false; return ir('cadastro'); }
      CAV.erro = e.message;
    } finally {
      CAV.gerando = false;
      if (location.hash === '#assistente') abrir();
    }
  },
  // administração
  usarFonte: b => { const f = window.FONTES[+b.dataset.i]; PV = { ...f, prova: '', gabarito: '' }; abrir().then(() => { scrollTo(0, 0); if (f.dica) avisar(f.dica); }); },
  descartarProva: () => { PV = { ...PV, qs: null }; abrir(); },
  // repete até chegar numa questão em que a prova já indicava outra matéria
  repetirMateria: b => { const i = +b.dataset.i, o = PV.qs[i], m = o.materia, antes = o.antes ?? ''; if (!m) return avisar('Escreva a matéria primeiro'); let n = 0; for (let k = i; k < PV.qs.length; k++) { const q = PV.qs[k]; if (k > i && q.materia && q.materia !== antes && q.materia !== m) break; q.materia = m; n++; if (q.problema === 'Escolha a matéria') { q.problema = ''; q.usar = true; } } $('#revisao').innerHTML = PV.qs.map(revisaoHTML).join(''); $('#n-usar').textContent = PV.qs.filter(q => q.usar).length; avisar(`Matéria aplicada em ${n1(n, 'questão', 'questões')}`); },
  async salvarProva(b) { const l = PV.qs.filter(q => q.usar); if (!l.length) return avisar('Selecione pelo menos uma questão'); const falta = l.find(q => !q.materia || q.gabarito < 0); if (falta) return avisar(`Complete a matéria e o gabarito da questão ${falta.numero}`); b.disabled = true; try { const r = await api('importar', { linhas: l.map(({ usar, problema, anulada, ...q }) => ({ ...q, banca: PV.banca, orgao: PV.orgao, cargo: PV.cargo, ano: PV.ano, premium: $('#prova-premium').checked, inedita: false })) }); PV = {}; await recarregar(); abaAdmin = 'questoes'; await abrir(); avisar(`${n1(r.total, 'questão salva', 'questões salvas')}${r.repetidas ? `, ${r.repetidas} já existiam` : ''}`); } finally { b.disabled = false; } },
  abaAdmin: b => { abaAdmin = b.dataset.k; editando = null; abrir(); }, cancelar: () => { editando = null; abrir(); },
  editarNovidade: b => { editando = b.dataset.id ? { ...(ADM.novidades || []).find(n => n.id === b.dataset.id) } : {}; abrir().then(() => scrollTo(0, 0)); },
  alternarNovidade: async b => { await api('adminNovidadeAtiva', { id: b.dataset.id, ativa: b.dataset.ativa === '1' }); await abrir(); avisar(b.dataset.ativa === '1' ? 'Novidade ligada — já aparece na home.' : 'Novidade desligada.'); },
  moverNovidade: async b => { await api('adminNovidadeMover', { id: b.dataset.id, direcao: +b.dataset.d }); await abrir(); },
  apagarNovidade: async b => { if (!confirmar(b)) return; await api('adminNovidadeApagar', { id: b.dataset.id }); await abrir(); avisar('Novidade apagada.'); },
  novoEmail: () => { ADM.editandoEmail = {}; abrir().then(() => scrollTo(0, 0)); },
  editarEmail: b => { ADM.editandoEmail = { ...(ADM.emails?.campanhas || []).find(c => c.id === b.dataset.id) }; abrir().then(() => scrollTo(0, 0)); },
  cancelarEmail: () => { ADM.editandoEmail = null; abrir(); },
  apagarEmail: async b => { if (!confirmar(b)) return; await api('adminEmailApagar', { id: b.dataset.id }); await abrir(); avisar('Rascunho apagado.'); },
  async testarEmail(b) { const assunto = $('#c-assunto')?.value || '', corpo = $('#c-corpo')?.value || ''; if (!assunto.trim() || !corpo.trim()) return avisar('Escreva o assunto e o texto primeiro.'); b.disabled = true; try { const r = await api('adminEmailTeste', { assunto, corpo }); avisar(`Teste enviado pra ${r.para} pelo ${r.provedor}. Confira a caixa de entrada (e o spam).`); } finally { b.disabled = false; } },
  async enviarEmailTodos(b) { if (!confirmar(b)) return; b.disabled = true; b.textContent = 'Enviando…'; try { const r = await api('adminEmailEnviar', { campanhaId: b.dataset.id }); ADM.editandoEmail = null; await abrir(); avisar(`E-mail enviado pelo ${r.provedor}: ${r.campanha.enviados} entregues${r.campanha.falhas ? `, ${r.campanha.falhas} falhas` : ''}.`); } catch (e) { b.disabled = false; throw e; } },
  buscarIp: () => { ADM.buscaIp = document.querySelector('#busca-ip')?.value || ''; mostrarRecentesVisitas = 10; abrir(); },
  periodoVisitas: b => { ADM.diasVisitas = +b.dataset.dias; mostrarRecentesVisitas = 10; abrir(); },
  verMaisVisitas: () => { mostrarRecentesVisitas += 20; abrir(); },
  mostrarMenosVisitas: () => { mostrarRecentesVisitas = 10; abrir(); },
  async bloquearIp(b) { if (!confirmar(b)) return; await api('adminBloquearIp', { ip: b.dataset.ip, bloquear: true }); avisar('IP bloqueado'); abrir(); },
  async desbloquearIp(b) { await api('adminBloquearIp', { ip: b.dataset.ip, bloquear: false }); avisar('IP desbloqueado'); abrir(); },
  async revogarDispositivos(b) { if (!confirmar(b)) return; const r = await api('adminRevogarDispositivos', { usuario: b.dataset.id }); avisar(`Aparelhos revogados: ${r.revogados}`); abrir(); },
  periodoPagamentos: b => { const d = b.dataset.dias; ADM.periodoPag = d === 'tudo' ? { de: '2020-01-01' } : { de: new Date(Date.now() - (+d - 1) * 864e5).toISOString().slice(0, 10) }; abrir(); },
  editarProvaPdf: b => { ADM.editandoProvaPdf = (ADM.provasPdf?.provas || []).find(p => p.id === b.dataset.id) || null; abrir().then(() => scrollTo(0, 0)); },
  cancelarProvaPdf: () => { ADM.editandoProvaPdf = null; abrir(); },
  async removerArquivoProva(b) { if (!confirmar(b)) return; await api('adminProvaRemoverArquivo', { id: b.dataset.id, qual: b.dataset.qual }); avisar('Arquivo removido'); abrir(); },
  async excluirProvaPdf(b) { if (!confirmar(b)) return; await api('adminProvaExcluir', { id: b.dataset.id }); ADM.editandoProvaPdf = null; avisar('Prova excluída (questões continuam no banco)'); abrir(); },
  baixarProvaPdf: b => window.BizuBancas?.baixar({ banca: b.dataset.banca, orgao: b.dataset.orgao, cargo: b.dataset.cargo, ano: Number(b.dataset.ano) || null }, b.dataset.qual, { api, avisar, garantirCpf }),
  exportarCsvPagamentos: () => { const csv = BizuAdmin.csvPagamentos(ADM.pagMetricas?.transacoes || []); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'pagamentos-bizu.csv'; a.click(); URL.revokeObjectURL(a.href); },
  editar: async b => { if (b.dataset.k === 'questoes') { editando = b.dataset.id ? { ...await api('verQuestao', { id: b.dataset.id }) } : {}; return abrir().then(() => scrollTo(0, 0)); } if (b.dataset.k === 'noticias') { editando = b.dataset.id ? { ...await api('noticia', { id: b.dataset.id }) } : {}; return abrir().then(() => scrollTo(0, 0)); } const l = S[b.dataset.k]; editando = l.find(x => x.id === b.dataset.id) || {}; abrir().then(() => scrollTo(0, 0)); },
  async apagarItem(b) { if (!confirmar(b)) return; await api('apagar', { colecao: b.dataset.k, id: b.dataset.id }); await recarregar(); abrir(); },
  async decidir(b) { await api('decidirPedido', { id: b.dataset.id, aprovar: !!b.dataset.ok }); avisar(b.dataset.ok ? 'Plano Pro liberado' : 'Pedido recusado'); abrir(); },
  async mudarPlano(b) { const r = await api('mudarPlano', { id: b.dataset.id, total: !!b.dataset.t, dias: Number(b.dataset.dias) || undefined }); avisar(b.dataset.t ? `Pro liberado por ${r.dias || b.dataset.dias} dias${r.validade ? ', até ' + quando(r.validade) : ''}` : 'Voltou ao plano grátis'); abrir(); },
  async novaSenha(b) { if (!confirmar(b)) return; const r = await api('novaSenha', { id: b.dataset.id }); b.outerHTML = `<code>${esc(r.senha)}</code>`; avisar('Envie esta senha ao aluno. Ela não aparece de novo.'); },
};
const depoisDeEntrar = async () => { F = {}; await recarregar(); const para = depoisDeEntrar.para; depoisDeEntrar.para = ''; ir(para || (S.eu.admin ? 'admin' : 'perfil')); };
const envios = {
  cavTexto: async d => {
    if (!CAV) CAV = cavNovo();
    CAV.texto = (d.texto || '').trim();
    const r = interpretarPedido(CAV.texto, cavContexto());
    if (!r.materias.length && !r.quantidade && !r.banca && !r.nivel && !r.carreira && !r.foco) {
      CAV.recado = 'Não entendi esse pedido. Tenta assim: "20 de português estilo Vunesp difícil", "simulado da PM" — ou toca nas opções aqui embaixo.';
    } else {
      CAV.pedido = { materias: r.materias, quantidade: r.quantidade || CAV.pedido.quantidade, banca: r.banca || '', nivel: r.nivel || 0, carreira: r.carreira || '', foco: r.foco || '' };
      CAV.recado = `Entendi — vai gerar: ${cavResumo(CAV.pedido)}. Confere nas opções e toca em Gerar simulado.`;
    }
    CAV.erro = ''; abrir();
  },
  filtrar: () => {}, buscarEdital: d => { buscaEdital = d.busca.trim(); abrir(); }, buscarAula: d => { buscaAula = d.busca.trim(); abrir(); },
  entrar: async (d, f) => {
    try { await api('entrar', d); } catch (e) {
      if (e.codigo !== 'confirmar') throw e;
      const er = $('.erro', f);
      er.innerHTML = `${esc(e.message)} <button type="button" class="liso mini" data-c="reenviarConfirmacao" data-email="${esc(e.email || d.email)}">Reenviar link de confirmação</button>`;
      return;
    }
    await depoisDeEntrar();
  },
  cadastrar: async d => {
    exigirAceite(); d.aceiteTermos = '2026-12-25';
    const r = await api('cadastrar', d);
    if (r.confirmarEmail) { // conta criada, falta confirmar o e-mail pelo link
      vez++;
      tela.innerHTML = `<section class="faixa"><div class="entrada"><div class="vazio">${ic('certo', 44)}<h1>Confira seu e-mail</h1><p>Enviamos um link de confirmação para <b>${esc(r.email)}</b>. Clique no link para ativar a conta e depois entre com seu e-mail e senha.</p><p class="peq cinza">Não achou? Olhe também a caixa de spam ou promoções.</p><div class="linha"><button class="sol" data-c="reenviarConfirmacao" data-email="${esc(r.email)}">Reenviar link</button><a class="bt" href="#entrar">Ir para o login</a></div></div></div></section>`;
      scrollTo(0, 0); return;
    }
    await depoisDeEntrar();
  },
  trocarSenha: async (d, f) => { await api('trocarSenha', d); f.reset(); avisar('Senha trocada. Os outros aparelhos foram desconectados.'); },
  trocarNome: async d => { const r = await api('atualizarNome', { nome: d.nome }); await recarregar(); await abrir(); avisar(`Nome atualizado para ${r.nome}. Já vale no ranking e nos próximos arquivos baixados.`); },
  esqueciSenha: async d => { await api('esqueciSenha', d); tela.innerHTML = `<section class="faixa"><div class="entrada"><div class="vazio">${ic('certo', 44)}<h1>Confira seu e-mail</h1><p>Se houver uma conta com esse e-mail, enviamos um link para definir uma nova senha. Olhe também a caixa de spam.</p><a class="bt sol" href="#entrar">Ir para entrar</a></div></div></section>`; scrollTo(0, 0); },
  definirNovaSenha: async d => { await api('definirNovaSenha', d); await recarregar(); avisar('Senha definida. Bons estudos!'); ir(S.eu?.admin ? 'admin' : 'perfil'); },
salvarCaderno: async d => { const r = await api('criarCaderno', { nome: d.nome, quantidade: d.quantidade, ordem: d.ordem, filtros: filtrosDoCaderno() }); avisar(`Caderno criado com ${n1(r.total, 'questão', 'questões')}`); ir('caderno-' + r.id); },
  renomearCaderno: async (d, f) => { await api('editarCaderno', { id: f.dataset.id, nome: d.nome }); avisar('Nome salvo'); abrir(); },
  comentar: async d => { const c = await api('comentar', { id: Q.id, texto: d.texto }); Q.comentarios.push(c); Q.resposta.comentarios++; pintarQ(); },
  responderComentario: async (d, f) => { const c = await api('comentar', { id: Q.id, texto: d.texto, pai: f.dataset.pai }); Q.comentarios.push(c); Q.resposta.comentarios++; pintarQ(); },
  guardar: async (d, f) => { const item = { ...editando, ...d, premium: !!d.premium, inedita: !!d.inedita }; delete item.fotoLink; delete item.fotoLegenda; if (f.dataset.k === 'noticias') { const usadas = [...String(item.texto || '').matchAll(/!\[[^\]]*\]\(foto:(\d+)\)/g)].map(m => +m[1]); const mapa = new Map(); item.fotos = []; for (const n of usadas) { if (!mapa.has(n) && editando.fotos?.[n - 1]) { mapa.set(n, item.fotos.length + 1); item.fotos.push(editando.fotos[n - 1]); } } item.texto = String(item.texto || '').replace(/(!\[[^\]]*\]\()foto:(\d+)(\))/g, (m, a, n, b) => mapa.has(+n) ? `${a}foto:${mapa.get(+n)}${b}` : ''); } if (f.dataset.k === 'noticias' && /^data:image\//.test(item.imagem || '') && !item.mini) { try { item.mini = await reduzir(new Blob([Uint8Array.from(atob(item.imagem.split(',')[1]), c => c.charCodeAt(0))], { type: 'image/jpeg' }), 480, 90000); } catch {} } if (f.dataset.k === 'questoes') { item.alternativas = [0, 1, 2, 3, 4].map(i => d['alt' + i]); item.gabarito = d.gabarito === '' ? -1 : +d.gabarito; } await api('guardar', { colecao: f.dataset.k, item }); editando = null; await recarregar(); await abrir(); avisar('Salvo'); },
  lerProva: async d => { const pv = { ...PV, orgao: d.orgao, cargo: d.cargo, banca: d.banca, ano: d.ano, prova: d.urlProva, gabarito: d.urlGabarito }, a = await pegarPdf('#c-prova', d.urlProva.trim()); if (!a) throw new Error('Envie o PDF da prova ou cole o link.'); const g = d.textoGabarito.trim() ? null : await pegarPdf('#c-gab', d.urlGabarito.trim());
    const qs = PROVAS.lerQuestoes(await linhasDoPdf(a, true)); if (!qs.length) throw new Error('Não encontrei questões numeradas neste PDF.');
    const gabs = PROVAS.lerGabaritos(g ? await linhasDoPdf(g, false) : d.textoGabarito.split('\n')); PV = { ...pv, qs, gabs }; porGabarito(0); await abrir(); scrollTo(0, 0); if (!gabs.length) avisar('Não achei o gabarito. Informe em cada questão.'); },
  guardarNovidade: async d => { await api('adminNovidadeSalvar', { id: editando?.id || null, titulo: d.titulo, texto: d.texto, data: d.data || null, ativa: !!d.ativa, ordem: d.ordem === '' || d.ordem == null ? null : +d.ordem }); editando = null; await abrir(); avisar('Novidade salva.'); },
  guardarEmail: async d => { const r = await api('adminEmailSalvar', { id: ADM.editandoEmail?.id || null, assunto: d.assunto, corpo: d.corpo }); ADM.editandoEmail = { id: r.id, assunto: d.assunto, corpo: d.corpo }; await abrir(); avisar('Rascunho salvo. Manda o teste pra você antes de enviar pra todos.'); },
  configurar: async d => { await api('configurar', d); await recarregar(); avisar('Configurações salvas'); },
  provaPdfSalvar: async (d, f) => {
    const fd = new FormData(f);
    for (const qual of ['prova', 'gabarito']) {
      const arq = fd.get(qual);
      if (arq && arq.size) {
        if (arq.size > 30 * 1024 * 1024) throw new Error(`O PDF ${qual === 'prova' ? 'da prova' : 'do gabarito'} passa de 30 MB. Comprima e tente de novo.`);
        if (!/pdf$/i.test(arq.name) && arq.type !== 'application/pdf') throw new Error('Envie arquivos PDF.');
      } else fd.delete(qual);
    }
    if (!fd.get('id') && !fd.get('prova') && !fd.get('gabarito') && !d.provaUrl.trim() && !d.gabaritoUrl.trim()) {
      throw new Error('Envie o PDF da prova ou do gabarito (ou cole o link oficial).');
    }
    avisar('Enviando…');
    await api('adminProvaSalvar', { formData: fd });
    ADM.editandoProvaPdf = null;
    await abrir(); avisar('Prova publicada na seção Bancas anteriores');
  },
  importar: async d => {
    const linhas = lerPlanilha(d.linhas).map(c => { c = c.map(x => x.trim()); const alt = c.slice(6, 11), ce = !alt.some(Boolean), g = (c[11] || '').toUpperCase()[0]; return { materia: c[0], assunto: c[1], banca: c[2], orgao: c[3], ano: c[4], enunciado: c[5], alternativas: alt, tipo: ce ? 'CE' : 'ME', gabarito: g ? (ce ? 'CE' : LETRAS).indexOf(g) : -1, comentario: c[12], premium: /^s/i.test(c[13] || '') }; });
    const r = await api('importar', { linhas }); await recarregar(); abaAdmin = 'questoes'; await abrir(); avisar(`${n1(r.total, 'questão importada', 'questões importadas')}`);
  },
};
// diminui a imagem antes de enviar
function inserirFotoNoTexto(fonte) { const ta = $('#c-texto'); if (!ta) return; const legenda = ($('#c-fotoLegenda')?.value || '').replace(/[\[\]\n]/g, '').trim(); const i = ta.selectionStart ?? ta.value.length, antes = i > 0 && ta.value[i - 1] !== '\n' ? '\n\n' : ''; ta.setRangeText(`${antes}![${legenda}](${fonte})\n\n`, i, ta.selectionEnd ?? i, 'end'); ta.focus(); if ($('#c-fotoLegenda')) $('#c-fotoLegenda').value = ''; if ($('#c-fotoLink')) $('#c-fotoLink').value = ''; avisar('Foto inserida no texto. Publique pra valer.'); }
document.addEventListener('bizu-foto-texto', () => { $('#foto-texto')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#c-fotoLegenda')?.focus(); avisar('Escolha a foto ou cole o link, escreva a legenda e insira.'); });
async function reduzir(f, largura = 1100, teto = 700000) { const b = await createImageBitmap(f), e = Math.min(1, largura / b.width), c = document.createElement('canvas'); c.width = b.width * e; c.height = b.height * e; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); let q = .82, u; do { u = c.toDataURL('image/jpeg', q); q -= .15; } while (u.length > teto && q > .1); return u; }
// lê o texto copiado do Excel ou Google Planilhas (aceita quebra de linha dentro da célula)
function lerPlanilha(s) {
  const ls = [[]]; let c = '', asp = false; s = s.replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) { const x = s[i];
    if (asp) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else asp = false; } else c += x; }
    else if (x === '"' && !c && /"(\t|\n|$)/.test(s.slice(i + 1))) asp = true;
    else if (x === '\t') { ls.at(-1).push(c); c = ''; } else if (x === '\n') { ls.at(-1).push(c); c = ''; ls.push([]); } else c += x; }
  ls.at(-1).push(c); return ls.filter(l => l.some(x => x.trim()));
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-c]'); if (!b || b.disabled) return; if (b.tagName === 'A') e.preventDefault();
  try { await cliques[b.dataset.c](b); } catch (er) { avisar(er.message); }
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, bt = $('button:not([type=button])', f), er = $('.erro', f); if (bt?.disabled) return;
  if (er) er.textContent = ''; if (bt) bt.disabled = true;
  try { await envios[f.dataset.f]?.(Object.fromEntries(new FormData(f)), f); } catch (x) { er ? er.textContent = x.message : avisar(x.message); } finally { if (bt) bt.disabled = false; }
});
document.addEventListener('change', async e => {
  const t = e.target, m = t.dataset.m;
  if (t.form?.id === 'monta') { if (t.name === 'mat') t.closest('details').querySelectorAll('[name=ass]').forEach(x => x.checked = false); if (t.name === 'ass' && t.checked) $('[name=mat]', t.closest('details')).checked = false; if (!['nome', 'quantidade', 'ordem', 'busca'].includes(t.name)) contarCaderno(); return; }
  if (m === 'situacaoCaderno') { F.situacao = t.value; pos = 0; pularFeitas = true; return abrir(); }
  if (m === 'qualGab') { porGabarito(+t.value); return abrir(); }
  if (m === 'rev') { const d = t.closest('.rev'), q = PV.qs[+d.dataset.i], k = t.dataset.k; if (k === 'usar') { q.usar = t.checked; d.classList.toggle('fora', !q.usar); } else if (k === 'gabarito') { q.gabarito = t.value === '' ? -1 : +t.value; } else if (k === 'materia') { if (q.problema === 'Escolha a matéria' && q.materia) { q.problema = ''; q.usar = true; d.classList.remove('fora'); $('summary input', d).checked = true; $('summary .selo', d).remove(); } } else if (k === 'imagem') { try { q.imagem = await reduzir(t.files[0]); avisar('Figura adicionada'); } catch { avisar('Não consegui abrir esta imagem'); } } $('#n-usar').textContent = PV.qs.filter(x => x.usar).length; return; }
  if (m === 'aulaMateria') ir(t.value ? 'aulas-' + t.value : 'aulas'); else if (m === 'pdf') { const f = t.files[0]; if (!f) return; if (window.PREVIA) { t.value = ''; return avisar('O envio de PDF funciona no site hospedado'); } avisar('Enviando PDF…'); t.disabled = true; try { const r = await buscarMaterial('?enviar=1', { method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: f }), j = await r.json(); if (!r.ok) throw new Error(j.erro); $('#c-url').value = j.url; $('#c-tipo').value = 'pdf'; avisar('PDF enviado. Toque em Salvar.'); } catch (x) { avisar(x.message || 'Não foi possível enviar.'); } finally { t.disabled = false; } }
  else if (m === 'fotoTexto') { const f = t.files[0]; if (f) try { editando.fotos = editando.fotos || []; if (editando.fotos.length >= 6) { t.value = ''; return avisar('Máximo de 6 fotos enviadas por notícia. Use link pras outras.'); } editando.fotos.push(await reduzir(f, 900, 350000)); inserirFotoNoTexto('foto:' + editando.fotos.length); } catch { avisar('Não consegui abrir esta imagem. Tente JPG ou PNG.'); } t.value = ''; }
  else if (m === 'imagem') { const f = t.files[0]; if (f) try { editando.imagem = await reduzir(f); editando.mini = await reduzir(f, 480, 90000); $('#mini-imagem').innerHTML = `<img src="${esc(editando.imagem)}" alt="Imagem escolhida">`; } catch { avisar('Não consegui abrir esta imagem. Tente JPG ou PNG.'); } } else if (m === 'aulaTipo') { tipoAula = t.value; abrir(); }
  else if (t.form?.id === 'filtros') { const d = Object.fromEntries(new FormData(t.form)); if (t.name === 'materia') d.assunto = ''; if (t.name === 'carreira') d.materia = d.assunto = ''; if (F.caderno) return; F = { ...Object.fromEntries(Object.entries(d).filter(x => x[1])), ...(F.voltar ? { voltar: F.voltar } : {}) }; pos = 0; pularFeitas = true; const aberto = $('.filtros').open, id = t.id; await abrir(); if ($('.filtros')) { $('.filtros').open = aberto; if (id !== 'f-assunto' && t.type !== 'hidden') $('#' + id)?.focus(); } }
});
document.addEventListener('input', e => { const t = e.target, m = t.dataset.m; if (m === 'buscaAdm') { clearTimeout(listarQuestoes.t); listarQuestoes.t = setTimeout(listarQuestoes, 250); }
  else if (m === 'rev' && t.type !== 'checkbox' && t.type !== 'file' && t.tagName !== 'SELECT') { const q = PV.qs[+t.closest('.rev').dataset.i], k = t.dataset.k; if (k === 'materia') q.antes ??= q.materia; k.startsWith('alt') ? q.alternativas[+k[3]] = t.value : q[k] = t.value; }
  else if (m === 'buscaAssunto' || m === 'buscaFiltro') { const lista = t.closest('.busca-assunto')?.querySelector('.lista-assuntos'); if (lista) { lista.hidden = false; let vis = 0; for (const b of lista.querySelectorAll('button[data-busca]')) { const ok = casaAssunto(b.dataset.busca, t.value); b.hidden = !ok; if (ok) vis++; } const nenhum = lista.querySelector('.nenhum-assunto'); if (nenhum) nenhum.hidden = vis > 0; } }
  else if (m === 'buscaAula') { buscaAula = t.value; clearTimeout(abrir.buscaAula); abrir.buscaAula = setTimeout(async () => { const pos = t.selectionStart; await abrir(); const c = $('#aula-busca'); if (c) { c.focus(); c.setSelectionRange(pos, pos); } }, 260); }
  else if (t.className === 'acha') { for (const l of t.nextElementSibling.children) l.style.display = casaAssunto(l.textContent, t.value) ? '' : 'none'; }
  else if (m === 'buscaEdital') { buscaEdital = t.value; clearTimeout(abrir.buscaEdital); abrir.buscaEdital = setTimeout(async () => { const pos = t.selectionStart; await abrir(); const c = $('#edital-busca'); if (c) { c.focus(); c.setSelectionRange(pos, pos); } }, 220); }
  else if (t.id === 'nc-busca') { clearTimeout(contarCaderno.t); contarCaderno.t = setTimeout(contarCaderno, 300); }
  else if (t.id === 'c-assunto' || t.id === 'c-corpo') { const p = $('#email-previa'); if (p) p.innerHTML = emailPreviaHTML($('#c-assunto')?.value, $('#c-corpo')?.value); } });
// miniatura que não carregou some e deixa o fundo amarelo
document.addEventListener('error', e => { const t = e.target; if (t.tagName !== 'IMG') return; if (t.dataset.reserva && t.src !== t.dataset.reserva) { t.src = t.dataset.reserva; delete t.dataset.reserva; } else t.remove(); }, true);
// teclado: A–E escolhe, Enter responde, setas trocam de questão
document.addEventListener('keydown', e => {
  if (!$('#palco .questao') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'ArrowRight') passo(1); else if (e.key === 'ArrowLeft') passo(-1);
  else if (e.key === 'Enter' && !e.target.closest('button:not(.alt),a')) { if (Q?.escolha != null && !Q.resposta) { e.preventDefault(); cliques.responder(); } }
  else if (e.key.length === 1) { const i = (Q?.tipo === 'CE' ? 'CE' : LETRAS).indexOf(e.key.toUpperCase()); $(`[data-c=escolher][data-i="${i}"]:not(:disabled)`)?.click(); }
});
// Link genérico pra Questões (barra inferior, menu, revisão...): abre na
// primeira não respondida da lista atual. Botões com destino exato
// (favorita, número) não são <a href="#questoes"> e não passam por aqui.
document.addEventListener('click', e => { if (e.target.closest('a[href="#questoes"]:not([data-c])')) pularFeitas = true;
  const caixaAssunto = e.target.closest('.busca-assunto');
  document.querySelectorAll('.lista-assuntos').forEach(l => { l.hidden = !(caixaAssunto && l.closest('.busca-assunto') === caixaAssunto && ['buscaAssunto', 'buscaFiltro'].includes(e.target.dataset?.m)); }); });
document.addEventListener('focusin', e => { if (!['buscaAssunto', 'buscaFiltro'].includes(e.target.dataset?.m)) return; const caixa = e.target.closest('.busca-assunto'); document.querySelectorAll('.lista-assuntos').forEach(l => { l.hidden = !(caixa && l.closest('.busca-assunto') === caixa); }); });
addEventListener('hashchange', () => { editando = null; if (location.hash === '#assistente' && CAV) { CAV.status = null; CAV.erroStatus = ''; } abrir().then(() => scrollTo(0, 0)); });
// volta do Google / do link de confirmação: espera a sessão assentar (api.js
// limpa o hash e deixa destino+aviso), carrega já logado e cai na tela certa
addEventListener('bizu-aviso', e => { sessionStorage.removeItem('bizu-aviso-login'); avisar(e.detail); });
addEventListener('bizu-sessao-derrubada', async e => { sessionStorage.removeItem('bizu-aviso-login'); avisar(e.detail); F = {}; try { await recarregar(); } catch {} ir('entrar'); });
(async () => {
  try { await window.BIZU_RETORNO_LOGIN; } catch {}
  try { await window.BIZU_REGISTRAR_DISPOSITIVO?.(); } catch {}
  await recarregar();
  window.BizuAdmin?.registrarVisita(api);
  const destino = sessionStorage.getItem('bizu-destino-login'), aviso = sessionStorage.getItem('bizu-aviso-login');
  sessionStorage.removeItem('bizu-destino-login'); sessionStorage.removeItem('bizu-aviso-login'); sessionStorage.removeItem('bizu-acabou-de-entrar');
  if (destino && S.eu) ir(S.eu.admin && destino === 'admin' ? 'admin' : destino);
  else if (destino === 'entrar') ir('entrar');
  else await abrir();
  if (aviso) avisar(aviso);
})().catch(e => { tela.innerHTML = `<section class="faixa"><div class="vazio"><h2>Não deu para carregar</h2><p>${esc(e.message)}</p></div></section>`; });
}
