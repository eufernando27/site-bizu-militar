/* Conversa com o Supabase mantendo o contrato do site: api('acao', {dados})
   devolve a mesma resposta de antes ou lança um erro com .message em português
   e .codigo opcional ('plano', 'limite', 'entrar').
   Conta e senha vão pela autenticação do Supabase, pagamento e material pelas
   Edge Functions, e o resto pela função api() do banco (RPC). */
let supa = null;
function cliente() {
  if (!supa) {
    const c = window.BIZU_CONFIG || {};
    supa = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, {
      auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
    });
  }
  return supa;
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
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.has('access_token') && !p.has('error') && !p.has('error_description')) return;
  const tipo = p.get('type') || '';
  try { await cliente().auth.getSession(); } catch {}
  history.replaceState(null, '', location.pathname + location.search);
  const naPaginaAdmin = /\/admin(\.html)?$/.test(location.pathname);
  if (p.has('error') || p.has('error_description')) {
    const erro = (p.get('error_code') || p.get('error') || '') + ' ' + (p.get('error_description') || '');
    sessionStorage.setItem('bizu-aviso-login', /expired|otp/i.test(erro)
      ? 'Esse link expirou ou já foi usado. Entre com e-mail e senha ou peça um novo link de confirmação.'
      : /access_denied/i.test(erro)
        ? 'Login cancelado. Tente de novo quando quiser.'
        : 'Não foi possível concluir o login. Tente de novo.');
    if (!naPaginaAdmin) sessionStorage.setItem('bizu-destino-login', 'entrar');
    return;
  }
  sessionStorage.setItem('bizu-acabou-de-entrar', '1'); // admin.js usa p/ deslogar conta comum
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
  const codigo = ['plano', 'limite', 'entrar'].includes(error.hint) ? error.hint : undefined;
  // PGRST202: função ainda não criada no banco (migration não rodada)
  const mensagem = error.code === 'PGRST202' ? 'Este recurso ainda não foi ligado no servidor. Tente de novo em alguns minutos.' : error.message;
  return Object.assign(new Error(mensagem || 'Algo deu errado. Tente de novo.'), { codigo });
}
async function rpc(acao, corpo) {
  let r;
  try { r = await cliente().rpc('api', { acao, corpo }); }
  catch (e) { throw semConexao(e) ? erroRede() : e; }
  if (r.error) throw erroRpc(r.error);
  return r.data ?? {};
}
// RPC própria (fora da função api gigante), mesmo formato de erro
async function rpcNome(nome, args) {
  let r;
  try { r = await cliente().rpc(nome, args); }
  catch (e) { throw semConexao(e) ? erroRede() : e; }
  if (r.error) throw erroRpc(r.error);
  return r.data ?? {};
}
// erro de Edge Function: o corpo é {erro, codigo}, como no servidor antigo
async function invocar(funcao, corpo) {
  let r;
  try { r = await cliente().functions.invoke(funcao, { body: corpo }); }
  catch (e) { throw semConexao(e) ? erroRede() : e; }
  if (r.error) {
    let j = null;
    try { j = await r.error.context?.json(); } catch {}
    if (j?.erro) throw Object.assign(new Error(j.erro), { codigo: j.codigo });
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
    if (acao === 'trocarSenha') {
      const { data } = await sb.auth.getSession();
      const email = data.session?.user?.email;
      if (!email) throw Object.assign(new Error('Entre na sua conta para continuar.'), { codigo: 'entrar' });
      const atual = await sb.auth.signInWithPassword({ email, password: String(corpo.atual || '') });
      if (atual.error) throw semConexao(atual.error) ? erroRede() : new Error('A senha atual não confere.');
      if (txt(corpo.nova).length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
      const { error } = await sb.auth.updateUser({ password: String(corpo.nova) });
      if (error) throw semConexao(error) ? erroRede() : new Error('Não foi possível trocar a senha. Tente de novo.');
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
    if (acao === 'adminPagamentosMetricas') return rpcNome('admin_pagamentos_metricas', { p_de: corpo.de || null, p_ate: corpo.ate || null });
    // PDFs de bancas anteriores: a Edge Function provas-anteriores confere
    // Total/admin no servidor e devolve link oficial ou URL assinada (10 min)
    // do upload do admin. Se ela ainda não foi publicada, cai na RPC antiga
    // bancas_pdfs (só links oficiais) — erro de plano/login não cai.
    if (acao === 'bancasPdfs') {
      try {
        return await invocar('provas-anteriores', { acao: 'pdfs', ...corpo });
      } catch (e) {
        if (e.codigo === 'plano' || e.codigo === 'entrar') throw e;
        return rpcNome('bancas_pdfs', {
          p_banca: corpo.banca || null, p_orgao: corpo.orgao || null,
          p_cargo: corpo.cargo || null, p_ano: corpo.ano || null,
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
    // visita vai pela Edge Function (IP capturado no servidor); se ela ainda
    // não estiver publicada, cai na RPC antiga (conta sem IP)
    if (acao === 'registrarVisita') {
      try { return await invocar('visitas', { visitante: corpo.visitante, pagina: corpo.pagina || 'inicio' }); }
      catch { return rpcNome('registrar_visita', { p_visitante: corpo.visitante, p_pagina: corpo.pagina || 'inicio' }); }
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
      headers: { apikey: c.supabaseAnonKey, Authorization: 'Bearer ' + token, ...(opcoes.headers || {}) },
    });
  } catch { throw erroRede(); }
}
