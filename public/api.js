/* Conversa com o Supabase mantendo o contrato do site: api('acao', {dados})
   devolve a mesma resposta de antes ou lança um erro com .message em português
   e .codigo opcional ('plano', 'limite', 'entrar').
   Conta e senha vão pela autenticação do Supabase, pagamento e material pelas
   Edge Functions, e o resto pela função api() do banco (RPC). */
let supa = null;
function cliente() {
  if (!supa) {
    const c = window.BIZU_CONFIG || {};
    supa = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey);
  }
  return supa;
}
const semConexao = e => /failed to fetch|network|load failed/i.test(String(e?.message || e || ''));
const erroRede = () => new Error('Sem conexão. Confira a internet e tente de novo.');

// erro da RPC: a mensagem já vem em português e o hint traz o código
function erroRpc(error) {
  if (semConexao(error)) return erroRede();
  const codigo = ['plano', 'limite', 'entrar'].includes(error.hint) ? error.hint : undefined;
  return Object.assign(new Error(error.message || 'Algo deu errado. Tente de novo.'), { codigo });
}
async function rpc(acao, corpo) {
  let r;
  try { r = await cliente().rpc('api', { acao, corpo }); }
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
      const { data, error } = await sb.auth.signUp({ email, password: String(corpo.senha), options: { data: { nome } } });
      if (error) {
        if (/already|registered|exists/i.test(error.message)) throw new Error('Já existe uma conta com este e-mail. Tente entrar.');
        if (/password/i.test(error.message)) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        if (/rate|too many/i.test(error.message)) throw new Error('Muitas tentativas. Espere alguns minutos.');
        throw semConexao(error) ? erroRede() : new Error('Não foi possível criar a conta. Confira os dados e tente de novo.');
      }
      // com confirmação de e-mail ligada, conta repetida volta sem identidades
      if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) throw new Error('Já existe uma conta com este e-mail. Tente entrar.');
      if (!data.session) throw new Error('Conta criada. Confirme seu e-mail pelo link que enviamos e depois entre.');
      return { eu: await euAtual() };
    }
    if (acao === 'entrar') {
      const { error } = await sb.auth.signInWithPassword({ email: txt(corpo.email, 120).toLowerCase(), password: String(corpo.senha || '') });
      if (error) {
        if (/not confirmed/i.test(error.message)) throw new Error('Confirme seu e-mail pelo link que enviamos e depois entre.');
        if (/rate|too many/i.test(error.message)) throw new Error('Muitas tentativas. Espere alguns minutos.');
        throw semConexao(error) ? erroRede() : new Error('E-mail ou senha incorretos.');
      }
      return { eu: await euAtual() };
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
