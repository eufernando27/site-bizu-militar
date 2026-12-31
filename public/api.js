/* Conversa com o Supabase mantendo o contrato do site: api('acao', {dados})
   devolve a mesma resposta de antes ou lança um erro com .message em português
   e .codigo opcional ('plano', 'limite', 'entrar').
   Conta e senha vão pela autenticação do Supabase, pagamento e material pelas
   Edge Functions, e o resto pela função api() do banco (RPC). */
/* Aparelho: id aleatório guardado neste navegador (localStorage
   'bizu-dispositivo'), enviado como header x-device-id em tudo. O
   servidor guarda só o hash e limita a conta a 3 aparelhos ativos
   (migration-seguranca-anti-compartilhamento.sql). */
function idDispositivo() {
  try {
    let id = localStorage.getItem('bizu-dispositivo');
    if (id && /^[A-Za-z0-9_-]{16,128}$/.test(id)) return id;
    id = (window.crypto?.randomUUID ? crypto.randomUUID().replace(/-/g, '')
      : [...crypto.getRandomValues(new Uint8Array(16))]
          .map(n => n.toString(16).padStart(2, '0')).join(''));
    localStorage.setItem('bizu-dispositivo', id);
    return id;
  } catch { return ''; }
}
const DISPOSITIVO = idDispositivo();
const nomeDispositivo = () =>
  String(navigator.userAgentData?.platform || navigator.platform || 'Aparelho')
    .slice(0, 80);

let supa = null;
function cliente() {
  if (!supa) {
    const c = window.BIZU_CONFIG || {};
    supa = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, {
      // PKCE: o retorno do Google/e-mail vem com ?code= (sem token no hash)
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
      global: { headers: DISPOSITIVO ? { 'x-device-id': DISPOSITIVO } : {} },
    });
  }
  return supa;
}

/* Registra este aparelho na conta logada (após login e no boot logado).
   Se derrubou o aparelho mais antigo, avisa. Migration ainda não rodada
   ou sem rede: ignora (o site continua; a trava liga com a migration). */
let registrandoDispositivo = null;
async function registrarDispositivo() {
  if (!DISPOSITIVO) return null;
  if (!registrandoDispositivo) {
    registrandoDispositivo = (async () => {
      const { data } = await cliente().auth.getSession().catch(() => ({ data: {} }));
      if (!data.session) return null;
      const { data: r, error } = await cliente()
        .rpc('registrar_dispositivo', { p_dispositivo: DISPOSITIVO, p_nome: nomeDispositivo() });
      if (error) return null;
      if (r?.derrubou) {
        const msg = 'Este login desconectou o aparelho mais antigo da conta (máximo de 3 aparelhos).';
        sessionStorage.setItem('bizu-aviso-login', msg);
        dispatchEvent(new CustomEvent('bizu-aviso', { detail: msg }));
      }
      return r;
    })().finally(() => { registrandoDispositivo = null; });
  }
  return registrandoDispositivo;
}
window.BIZU_REGISTRAR_DISPOSITIVO = registrarDispositivo;

/* Aparelho derrubado: desloga aqui, guarda o aviso e avisa a tela. */
let tratandoSessao = false;
async function tratarSessaoDerrubada(mensagem) {
  const msg = mensagem || 'Esta conta entrou em outro aparelho e este foi desconectado. Entre de novo para usar aqui.';
  sessionStorage.setItem('bizu-aviso-login', msg);
  if (!tratandoSessao) {
    tratandoSessao = true;
    await cliente().auth.signOut({ scope: 'local' }).catch(() => {});
    dispatchEvent(new CustomEvent('bizu-sessao-derrubada', { detail: msg }));
    tratandoSessao = false;
  }
}
// endereço para onde o Supabase devolve a pessoa (Google, confirmação de e-mail)
const enderecoRetorno = () => location.origin + location.pathname;

/* Retorno do Google / do link de confirmação de e-mail: o Supabase manda a
   pessoa de volta com os tokens (ou o erro) no hash da URL. O supabase-js lê
   e guarda a sessão sozinho (detectSessionInUrl); aqui a gente só limpa o
   hash — senão ele briga com as rotas #entrar/#perfil do app — e deixa um
   recado (destino + aviso) para a tela mostrar. Quem usa espera esta
   promessa antes de carregar: app.js no boot e admin.js na página do admin. */
window.BIZU_RETORNO_LOGIN = (async () => {
  const hash = new URLSearchParams(location.hash.slice(1));
  const busca = new URLSearchParams(location.search);
  const recuperacao = busca.get('recuperacao') === '1' || hash.get('type') === 'recovery';
  const temRetorno = hash.has('access_token') || hash.has('error') ||
    hash.has('error_description') || busca.has('code') ||
    busca.has('error') || busca.has('error_description');
  if (!temRetorno) return;
  const tipo = hash.get('type') || busca.get('type') || '';
  // detectSessionInUrl troca o ?code= (PKCE) / lê o hash e guarda a sessão
  try { await cliente().auth.getSession(); } catch {}
  history.replaceState(null, '', location.pathname);
  const naPaginaAdmin = /\/admin(\.html)?$/.test(location.pathname);
  const erroBruto = (busca.get('error_code') || hash.get('error_code') ||
    busca.get('error') || hash.get('error') || '') + ' ' +
    (busca.get('error_description') || hash.get('error_description') || '');
  if (busca.has('error') || hash.has('error') || hash.has('error_description')) {
    sessionStorage.setItem('bizu-aviso-login', /expired|otp/i.test(erroBruto)
      ? 'Esse link expirou ou já foi usado. Entre com e-mail e senha ou peça um novo link.'
      : /access_denied/i.test(erroBruto)
        ? 'Login cancelado. Tente de novo quando quiser.'
        : 'Não foi possível concluir o login. Tente de novo.');
    if (!naPaginaAdmin) sessionStorage.setItem('bizu-destino-login', 'entrar');
    return;
  }
  sessionStorage.setItem('bizu-acabou-de-entrar', '1'); // admin.js usa p/ deslogar conta comum
  if (recuperacao || tipo === 'recovery') {
    // link do "esqueci minha senha": cai na tela de definir a nova senha
    sessionStorage.setItem('bizu-destino-login', 'redefinir');
    return;
  }
  if (tipo === 'signup') sessionStorage.setItem('bizu-aviso-login', 'E-mail confirmado! Você já está dentro. Bons estudos!');
  if (!naPaginaAdmin && !sessionStorage.getItem('bizu-destino-login')) {
    sessionStorage.setItem('bizu-destino-login', 'perfil');
  }
})();
const semConexao = e => /failed to fetch|network|load failed/i.test(String(e?.message || e || ''));
const erroRede = () => new Error('Sem conexão. Confira a internet e tente de novo.');

// erro da RPC: a mensagem já vem em português e o hint traz o código
function erroRpc(error) {
  if (semConexao(error)) return erroRede();
  const codigo = ['plano', 'limite', 'entrar', 'sessao', 'cpf'].includes(error.hint) ? error.hint : undefined;
  // PGRST202: função ainda não criada no banco (migration não rodada).
  // Erro técnico do banco (SQLSTATE, constraint, coluna...) nunca vai cru
  // pro aluno: só passa mensagem de regra do negócio (raise exception,
  // P0001, ou com código conhecido no hint).
  const tecnico = (error.code && error.code !== 'P0001' && !codigo)
    || /null value|violates|constraint|relation|column|duplicate key|syntax error|does not exist|permission denied|invalid input|jwt|postgres|sqlstate/i
      .test(String(error.message || ''));
  const mensagem = error.code === 'PGRST202' ? 'Este recurso ainda não foi ligado no servidor. Tente de novo em alguns minutos.'
    : tecnico ? 'Não foi possível salvar agora. Tente de novo em instantes.'
    : error.message;
  return Object.assign(new Error(mensagem || 'Algo deu errado. Tente de novo.'), { codigo });
}
async function rpc(acao, corpo) {
  let r;
  try { r = await cliente().rpc('api', { acao, corpo }); }
  catch (e) { throw semConexao(e) ? erroRede() : e; }
  if (r.error) {
    const erro = erroRpc(r.error);
    if (erro.codigo === 'sessao') {
      await tratarSessaoDerrubada(erro.message);
      // no boot, o inicio recarrega como visitante em vez de tela de erro
      if (acao === 'inicio') return rpc('inicio', corpo);
    }
    throw erro;
  }
  return r.data ?? {};
}
// RPC própria (fora da função api gigante), mesmo formato de erro
async function rpcNome(nome, args) {
  let r;
  try { r = await cliente().rpc(nome, args); }
  catch (e) { throw semConexao(e) ? erroRede() : e; }
  if (r.error) {
    const erro = erroRpc(r.error);
    if (erro.codigo === 'sessao') await tratarSessaoDerrubada(erro.message);
    throw erro;
  }
  return r.data ?? {};
}
// erro de Edge Function: o corpo é {erro, codigo}, como no servidor antigo
async function invocar(funcao, corpo) {
  let r;
  try {
    r = await cliente().functions.invoke(funcao, {
      body: corpo,
      headers: DISPOSITIVO ? { 'x-device-id': DISPOSITIVO } : {},
    });
  } catch (e) { throw semConexao(e) ? erroRede() : e; }
  if (r.error) {
    let j = null;
    try { j = await r.error.context?.json(); } catch {}
    if (j?.erro) {
      const erro = Object.assign(new Error(j.erro), { codigo: j.codigo });
      if (erro.codigo === 'sessao') await tratarSessaoDerrubada(erro.message);
      throw erro;
    }
    throw semConexao(r.error) ? erroRede() : new Error('Algo deu errado. Tente de novo.');
  }
  if (r.data?.erro) throw Object.assign(new Error(r.data.erro), { codigo: r.data.codigo });
  return r.data ?? {};
}
// depois de entrar/cadastrar o app espera {eu}; o perfil é criado por gatilho
async function euAtual() {
  for (let i = 0; i < 3; i++) {
    const { eu } = await rpc('inicio', {});
    if (eu) return eu;
    await new Promise(r => setTimeout(r, 400));
  }
  throw new Error('Sua conta foi criada, mas ainda está sendo preparada. Tente entrar em alguns segundos.');
}

const PAGAMENTO = ['pagarPix', 'pagarCartao', 'conferirPagamento', 'cancelarRenovacao', 'cancelarRenovacaoDe'];
const txt = (v, max = 200) => String(v ?? '').trim().slice(0, max);

async function api(acao, corpo = {}) {
  if (window.PREVIA) return window.PREVIA.api(acao, corpo);
  const sb = cliente();
  try {
    if (acao === 'cadastrar') {
      const nome = txt(corpo.nome, 60), email = txt(corpo.email, 120).toLowerCase();
      if (nome.length < 2) throw new Error('Diga como quer ser chamado.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Confira o e-mail.');
      if (txt(corpo.senha).length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
      const { data, error } = await sb.auth.signUp({ email, password: String(corpo.senha), options: { data: { nome, ...(corpo.aceiteTermos ? { aceite_termos: txt(corpo.aceiteTermos, 20) } : {}) }, emailRedirectTo: enderecoRetorno() } });
      if (error) {
        if (/already|registered|exists/i.test(error.message)) throw new Error('Já existe uma conta com este e-mail. Tente entrar.');
        if (/password/i.test(error.message)) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        if (/rate|too many/i.test(error.message)) throw new Error('Muitas tentativas. Espere alguns minutos.');
        throw semConexao(error) ? erroRede() : new Error('Não foi possível criar a conta. Confira os dados e tente de novo.');
      }
      // com confirmação de e-mail ligada, conta repetida volta sem identidades
      if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) throw new Error('Já existe uma conta com este e-mail. Tente entrar.');
      // confirmação de e-mail obrigatória: sem sessão, a conta só ativa pelo link
      if (!data.session) return { confirmarEmail: true, email };
      await registrarDispositivo();
      return { eu: await euAtual() };
    }
    if (acao === 'entrar') {
      const email = txt(corpo.email, 120).toLowerCase();
      const { error } = await sb.auth.signInWithPassword({ email, password: String(corpo.senha || '') });
      if (error) {
        if (error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message)) {
          throw Object.assign(new Error('Seu e-mail ainda não foi confirmado. Confira sua caixa de entrada e clique no link de confirmação para ativar a conta.'), { codigo: 'confirmar', email });
        }
        if (/rate|too many/i.test(error.message)) throw new Error('Muitas tentativas. Espere alguns minutos.');
        throw semConexao(error) ? erroRede() : new Error('E-mail ou senha incorretos.');
      }
      await registrarDispositivo();
      return { eu: await euAtual() };
    }
    if (acao === 'entrarComGoogle') {
      // destino guardado para o retorno cair na tela certa (perfil ou admin)
      if (corpo.destino) sessionStorage.setItem('bizu-destino-login', txt(corpo.destino, 30));
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: enderecoRetorno() } });
      if (error) throw semConexao(error) ? erroRede() : new Error('Não foi possível abrir o login do Google. Tente de novo.');
      return {}; // o navegador já está indo para o Google
    }
    if (acao === 'reenviarConfirmacao') {
      const email = txt(corpo.email, 120).toLowerCase();
      const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: enderecoRetorno() } });
      if (error) {
        if (/rate|too many/i.test(error.message)) throw new Error('Muitas tentativas. Espere alguns minutos para pedir outro link.');
        throw semConexao(error) ? erroRede() : new Error('Não foi possível reenviar o link. Confira o e-mail e tente de novo.');
      }
      return {};
    }
    if (acao === 'sair') { await sb.auth.signOut().catch(() => {}); return {}; }
    if (acao === 'sairTodos') {
      // desativa os aparelhos registrados e encerra todas as sessões
      await rpcNome('sair_dispositivos', {}).catch(() => {});
      await sb.auth.signOut({ scope: 'global' }).catch(() => {});
      return {};
    }
    if (acao === 'esqueciSenha') {
      const email = txt(corpo.email, 120).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Confira o e-mail.');
      // resposta sempre igual, exista a conta ou não (anti-enumeração)
      await sb.auth.resetPasswordForEmail(email, {
        redirectTo: enderecoRetorno() + '?recuperacao=1',
      }).catch(() => {});
      return {};
    }
    if (acao === 'definirNovaSenha') {
      if (txt(corpo.nova).length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
      const { error } = await sb.auth.updateUser({ password: String(corpo.nova) });
      if (error) throw semConexao(error) ? erroRede() : new Error('Não foi possível definir a senha. Peça um novo link e tente de novo.');
      await sb.auth.signOut({ scope: 'others' }).catch(() => {});
      await rpcNome('revogar_outros_dispositivos', { p_dispositivo: DISPOSITIVO }).catch(() => {});
      await registrarDispositivo();
      return {};
    }
    if (acao === 'trocarSenha') {
      const { data } = await sb.auth.getSession();
      const email = data.session?.user?.email;
      if (!email) throw Object.assign(new Error('Entre na sua conta para continuar.'), { codigo: 'entrar' });
      const atual = await sb.auth.signInWithPassword({ email, password: String(corpo.atual || '') });
      if (atual.error) throw semConexao(atual.error) ? erroRede() : new Error('A senha atual não confere.');
      if (txt(corpo.nova).length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
      const { error } = await sb.auth.updateUser({ password: String(corpo.nova) });
      if (error) throw semConexao(error) ? erroRede() : new Error('Não foi possível trocar a senha. Tente de novo.');
      // os outros aparelhos são desconectados na troca de senha
      await sb.auth.signOut({ scope: 'others' }).catch(() => {});
      await rpcNome('revogar_outros_dispositivos', { p_dispositivo: DISPOSITIVO }).catch(() => {});
      return {};
    }
    if (acao === 'excluirConta' || acao === 'novaSenha') {
      const r = await invocar('conta', { acao, ...corpo });
      if (acao === 'excluirConta') await sb.auth.signOut().catch(() => {});
      return r;
    }
    if (PAGAMENTO.includes(acao)) return invocar('pagamentos', { acao, ...corpo });
    // Foto de perfil: grava/limpa perfis.foto (migration-foto-perfil.sql);
    // o arquivo em si sobe direto ao Storage em foto-perfil.js
    if (acao === 'atualizarFoto') return rpcNome('atualizar_foto', { p_foto: corpo.foto ?? null });
    // Assistente Caveira: RPCs separadas no banco (migration-assistente-caveira.sql)
    // Painel admin: métricas + visita da sessão (migration-admin-metricas.sql)
    if (acao === 'adminMetricas') return rpcNome('admin_metricas', {});
    // IP das visitas + métricas de pagamento (migration-admin-ip-pagamentos.sql)
    if (acao === 'adminVisitasIp') return rpcNome('admin_visitas_ip', { p_dias: corpo.dias || 30, p_busca: corpo.busca || '', p_limite: corpo.limite || 100 });
    if (acao === 'adminBloquearIp') return rpcNome('admin_bloquear_ip', { p_ip: corpo.ip, p_bloquear: corpo.bloquear !== false, p_motivo: corpo.motivo || null });
    if (acao === 'adminDispositivos') return rpcNome('admin_dispositivos', {});
    if (acao === 'adminRankingSuspeitos') return rpcNome('admin_ranking_suspeitos', {});
    if (acao === 'adminRevogarDispositivos') return rpcNome('admin_revogar_dispositivos', { p_usuario: corpo.usuario || corpo.email || '' });
    if (acao === 'adminPagamentosMetricas') return rpcNome('admin_pagamentos_metricas', { p_de: corpo.de || null, p_ate: corpo.ate || null });
    // PDFs de bancas anteriores: a Edge Function provas-anteriores confere
    // Total/admin no servidor e devolve link oficial ou URL assinada (2 min, com marca d'água no upload)
    // do upload do admin. Se ela ainda não foi publicada, cai na RPC antiga
    // bancas_pdfs (só links oficiais) — erro de plano/login não cai.
    if (acao === 'bancasPdfs') {
      try {
        return await invocar('provas-anteriores', { acao: 'pdfs', ...corpo });
      } catch (e) {
        if (['plano', 'entrar', 'limite', 'sessao', 'cpf'].includes(e.codigo)) throw e;
        return rpcNome('bancas_pdfs', {
          p_banca: corpo.banca || null, p_orgao: corpo.orgao || null,
          p_cargo: corpo.cargo ?? null, p_ano: corpo.ano || null,
          p_questao: corpo.questao || null,
        });
      }
    }
    // Cartões da seção (questões + provas só com PDF), sem URL/caminho
    if (acao === 'bancasLista') return rpcNome('bancas_lista', {});
    // Admin: subir/listar/remover PDFs de provas anteriores
    // (migration-provas-anteriores-upload.sql + Edge Function acima)
    if (acao === 'adminProvasPdf') return invocar('provas-anteriores', { acao: 'listar' });
    if (acao === 'adminProvaSalvar') return invocar('provas-anteriores', corpo.formData);
    if (acao === 'adminProvaRemoverArquivo') return invocar('provas-anteriores', { acao: 'removerArquivo', id: corpo.id, qual: corpo.qual });
    if (acao === 'adminProvaExcluir') return invocar('provas-anteriores', { acao: 'excluir', id: corpo.id });
    // visita só pela Edge Function (IP capturado no servidor); a RPC
    // antiga registrar_visita foi fechada na migration de segurança
    if (acao === 'registrarVisita') {
      return invocar('visitas', { visitante: corpo.visitante, pagina: corpo.pagina || 'inicio' });
    }
    if (acao === 'assistenteStatus') return rpcNome('assistente_status', {});
    // Excluir simulado(s) do Caveira: só o dono, conferido no servidor
    // (migration-caveira-excluir-simulados.sql)
    if (acao === 'assistenteExcluirSimulado') return rpcNome('assistente_excluir_simulado', { p_id: corpo.id || '' });
    if (acao === 'assistenteExcluirSimulados') return rpcNome('assistente_excluir_simulados', {});
    if (acao === 'assistenteGerar') return rpcNome('assistente_gerar', { pedido: corpo.pedido || {} });
    // IA do Caveira: Edge Function com a chave do Gemini só no servidor.
    // Sem chave/erro ela lança com codigo 'ia-sem-chave'/'ia-erro' e o
    // app.js cai no gerador do banco sem gastar uso extra.
    if (acao === 'assistenteGerarIA') return invocar('caveira-ia', { pedido: corpo.pedido || {} });
    // Método (migration-metodo-topico-meta-simulado.sql): progresso por
    // tópico/ponto fraco, meta+sequência, revisão espaçada das erradas e
    // simulado cronometrado. RPCs próprias; cada uma confere login,
    // aparelho (trava anti-compartilhamento), plano e cota no servidor.
    if (acao === 'metodoResumo') return rpcNome('metodo_resumo', {});
    if (acao === 'revisaoTopicos') return rpcNome('revisao_topicos', {});
    // Ranking semanal (migration-ranking-semanal.sql): vitrine aberta
    // (anon), opt-out so do proprio aluno logado.
    if (acao === 'rankingSemanal') return rpcNome('ranking_semanal', {});
    if (acao === 'rankingOcultar') return rpcNome('ranking_definir_oculto', { p_oculto: !!corpo.oculto });
    // Meu Mapa (migration-meu-mapa.sql): mapa mental/cronograma do aluno.
    // Gratis 1 mapa + 1 download de PDF; Pro/admin ilimitado -- trava
    // no servidor, aqui so repassa. mapaBaixarPdf autoriza e registra
    // o download antes de o front entregar o arquivo (com marca d'agua).
    if (acao === 'mapasListar') return rpcNome('mapas_listar', {});
    if (acao === 'mapaObter') return rpcNome('mapa_obter', { p_id: corpo.id || null });
    if (acao === 'mapaSalvar') return rpcNome('mapa_salvar',
      { p_id: corpo.id || null, p_tipo: corpo.tipo || 'estudos',
        p_titulo: corpo.titulo || 'Meu mapa', p_dados: corpo.dados || {} });
    if (acao === 'mapaExcluir') return rpcNome('mapa_excluir', { p_id: corpo.id || null });
    if (acao === 'mapaBaixarPdf') return rpcNome('mapa_baixar_pdf', { p_id: corpo.id || null });
    // CPF antifraude (migration-cpf-antifraude.sql): salvar o CPF do
    // proprio aluno e pegar nome+CPF+data pra marca do PDF do mapa.
    if (acao === 'cpfDefinir') return rpcNome('cpf_definir', { p_cpf: corpo.cpf || '' });
    // Alterar o próprio nome (migration-alterar-nome.sql): só o dono,
    // reflete em ranking/painel/marca d'água (perfis.nome ao vivo)
    if (acao === 'atualizarNome') return rpcNome('atualizar_nome', { p_nome: corpo.nome || '' });
    if (acao === 'cpfParaMarca') return rpcNome('cpf_para_marca', {});
    if (acao === 'revisaoFilaTopico') return rpcNome('revisao_fila_topico',
      { p_materia: corpo.materia || '', p_assunto: corpo.assunto || null, p_limite: corpo.limite ?? null });
    if (acao === 'desempenho') return rpcNome('desempenho_periodo', { p_dias: corpo.dias ?? 30 });
    if (acao === 'metodoDefinirMeta') return rpcNome('metodo_definir_meta', { p_meta: corpo.meta });
    // grupo: 'curso:<id>' | 'caderno:<id>' | 'simulado:<id>' | 'livre'
    // (migration-painel-por-curso.sql); sem grupo = fila toda (compatível)
    if (acao === 'revisaoFila') {
      try {
        return await rpcNome('revisao_fila', { p_limite: corpo.limite ?? null, p_grupo: corpo.grupo ?? null });
      } catch (e) {
        // front novo antes da migration-painel-por-curso: cai na RPC antiga
        // (fila toda, sem grupo) em vez de quebrar a revisão
        if (!/ainda não foi ligado/.test(e.message || '')) throw e;
        return rpcNome('revisao_fila', { p_limite: corpo.limite ?? null });
      }
    }
    if (acao === 'simuladoStatus') return rpcNome('simulado_status', {});
    if (acao === 'simuladosModelo') return rpcNome('simulados_modelo_listar', {});
    if (acao === 'simuladoModeloIniciar') return rpcNome('simulado_modelo_iniciar', { p_modelo: corpo.modelo || '' });
    if (acao === 'simuladoIniciar') return rpcNome('simulado_iniciar', { p_pedido: corpo.pedido || {} });
    if (acao === 'simuladoSalvar') return rpcNome('simulado_salvar', { p_id: corpo.id || '', p_respostas: corpo.respostas || {} });
    if (acao === 'simuladoEntregar') return rpcNome('simulado_entregar', { p_id: corpo.id || '', p_respostas: corpo.respostas ?? null });
    if (acao === 'simuladoAbandonar') return rpcNome('simulado_abandonar', { p_id: corpo.id || '' });
    if (acao === 'simuladoRedacaoSalvar') return rpcNome('simulado_redacao_salvar', { p_id: corpo.id || '', p_texto: corpo.texto || '' });
    // Excluir simulado cronometrado/modelo: só o dono, sem devolver a
    // cota semanal do free (migration-simulado-cronometrado-excluir.sql)
    if (acao === 'simuladoExcluir') return rpcNome('simulado_excluir', { p_id: corpo.id || '' });
    // Trilha Bizurada (Pro) + Fórum (trilha-forum.js): RPCs próprias;
    // cada uma confere login/plano/autoria no servidor — free recebe
    // só {pro:false,bloqueado:true} da trilha, sem os dados.
    if (acao === 'trilhaObter') return rpcNome('trilha_obter', { p_concurso: corpo.concurso ?? null });
    if (acao === 'trilhaEscolher') return rpcNome('trilha_escolher', { p_concurso: corpo.concurso ?? null });
    if (acao === 'trilhaApostila') return rpcNome('trilha_apostila', { p_concurso: corpo.concurso ?? null, p_dia: corpo.dia });
    if (acao === 'trilhaMarcarDia') return rpcNome('trilha_marcar_dia', { p_concurso: corpo.concurso ?? null, p_dia: corpo.dia, p_feito: !!corpo.feito });
    if (acao === 'forumListar') return rpcNome('forum_listar', { p_categoria: corpo.categoria ?? null });
    if (acao === 'forumTopico') return rpcNome('forum_topico', { p_id: corpo.id });
    if (acao === 'forumCriarTopico') return rpcNome('forum_criar_topico', { p_categoria: corpo.categoria ?? null, p_titulo: corpo.titulo || '', p_texto: corpo.texto || '' });
    if (acao === 'forumResponder') return rpcNome('forum_responder', { p_topico: corpo.topico, p_texto: corpo.texto || '' });
    if (acao === 'forumMelhorResposta') return rpcNome('forum_melhor_resposta', { p_topico: corpo.topico, p_resposta: corpo.resposta ?? null });
    if (acao === 'forumDenunciar') return rpcNome('forum_denunciar', { p_topico: corpo.topico ?? null, p_resposta: corpo.resposta ?? null, p_motivo: corpo.motivo || '' });
    if (acao === 'forumRemover') return rpcNome('forum_remover', { p_topico: corpo.topico ?? null, p_resposta: corpo.resposta ?? null });
    if (acao === 'forumDenunciasAdmin') return rpcNome('forum_denuncias_admin', {});
    // Forum social (migration-forum-social.sql): sidebar, amigos e
    // perfil publico; progresso/presenca so com opt-in do dono.
    if (acao === 'forumSocial') return rpcNome('forum_social', {});
    if (acao === 'forumPerfil') return rpcNome('forum_perfil', { p_usuario: corpo.usuario });
    if (acao === 'forumBuscarMembros') return rpcNome('forum_buscar_membros', { p_termo: corpo.termo || '' });
    if (acao === 'forumAmigoPedir') return rpcNome('forum_amigo_pedir', { p_usuario: corpo.usuario });
    if (acao === 'forumAmigoResponder') return rpcNome('forum_amigo_responder', { p_usuario: corpo.usuario, p_aceitar: !!corpo.aceitar });
    if (acao === 'forumAmigoRemover') return rpcNome('forum_amigo_remover', { p_usuario: corpo.usuario });
    if (acao === 'forumPrivacidade') return rpcNome('forum_privacidade', { p_mostrar_progresso: corpo.mostrarProgresso ?? null, p_mostrar_presenca: corpo.mostrarPresenca ?? null });
    // Chat do grupo (migration-forum-chat.sql): polling curto, sem
    // realtime (teto free de 200 conexoes); servidor confere login,
    // anti-spam e autoria. So logado le/escreve.
    if (acao === 'forumChatListar') return rpcNome('forum_chat_listar', { p_antes: corpo.antes ?? null, p_limite: corpo.limite ?? null });
    if (acao === 'forumChatNovas') return rpcNome('forum_chat_novas', { p_depois: corpo.depois ?? null, p_apagadas_desde: corpo.apagadasDesde ?? null });
    if (acao === 'forumChatEnviar') return rpcNome('forum_chat_enviar', { p_texto: corpo.texto || '', p_responde_a: corpo.respondeA ?? null });
    if (acao === 'forumChatApagar') return rpcNome('forum_chat_apagar', { p_id: corpo.id });
    // Presença no grupo (migration-forum-chat-presenca.sql): heartbeat
    // anda no listar/novas; sair só envelhece o visto. Só aparece quem
    // ligou "Aparecer como online".
    if (acao === 'forumChatSair') return rpcNome('forum_chat_sair', {});
    // Novidades do site na home (migration-novidades-site.sql): leitura
    // pública só das ativas; escrever/editar só admin, conferido no servidor.
    if (acao === 'novidadesListar') return rpcNome('novidades_listar', {});
    if (acao === 'adminNovidades') return rpcNome('admin_novidades_listar', {});
    if (acao === 'adminNovidadeSalvar') return rpcNome('admin_novidade_salvar',
      { p_id: corpo.id || null, p_titulo: corpo.titulo || '', p_texto: corpo.texto || '',
        p_data: corpo.data || null, p_ativa: corpo.ativa !== false,
        p_ordem: corpo.ordem ?? null });
    if (acao === 'adminNovidadeAtiva') return rpcNome('admin_novidade_ativa', { p_id: corpo.id, p_ativa: !!corpo.ativa });
    if (acao === 'adminNovidadeMover') return rpcNome('admin_novidade_mover', { p_id: corpo.id, p_direcao: corpo.direcao || 1 });
    if (acao === 'adminNovidadeApagar') return rpcNome('admin_novidade_apagar', { p_id: corpo.id });
    // E-mail pra todos (migration-email-massa.sql + função email-massa):
    // rascunhos/contagens por RPC; teste e envio pela Edge Function,
    // que confere admin e guarda a chave do provedor no servidor.
    if (acao === 'adminEmailResumo') return rpcNome('admin_email_resumo', {});
    if (acao === 'adminEmailSalvar') return rpcNome('admin_email_salvar',
      { p_id: corpo.id || null, p_assunto: corpo.assunto || '', p_corpo: corpo.corpo || '' });
    if (acao === 'adminEmailApagar') return rpcNome('admin_email_apagar', { p_id: corpo.id });
    if (acao === 'adminEmailStatus') return invocar('email-massa', { acao: 'status' });
    if (acao === 'adminEmailTeste') return invocar('email-massa',
      { acao: 'teste', assunto: corpo.assunto || '', corpo: corpo.corpo || '' });
    if (acao === 'adminEmailEnviar') return invocar('email-massa',
      { acao: 'enviar', campanhaId: corpo.campanhaId });
    return rpc(acao, corpo);
  } catch (e) {
    if (e instanceof Error) throw e;
    throw semConexao(e) ? erroRede() : new Error('Algo deu errado. Tente de novo.');
  }
}

/* Material (PDF/lei, buscar e enviar PDF) vai para a Edge Function material,
   com o token da sessão quando houver, para ela saber se o plano libera. */
async function buscarMaterial(caminho, opcoes = {}) {
  const c = window.BIZU_CONFIG || {};
  const { data } = await cliente().auth.getSession().catch(() => ({ data: {} }));
  const token = data.session?.access_token || c.supabaseAnonKey;
  try {
    return await fetch(c.supabaseUrl + '/functions/v1/material' + caminho, {
      ...opcoes,
      headers: { apikey: c.supabaseAnonKey, Authorization: 'Bearer ' + token, ...(DISPOSITIVO ? { 'x-device-id': DISPOSITIVO } : {}), ...(opcoes.headers || {}) },
    });
  } catch { throw erroRede(); }
}
