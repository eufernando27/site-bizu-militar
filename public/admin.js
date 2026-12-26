/* Página exclusiva de login do admin (/admin). Autentica igual ao site
   (e-mail/senha ou Google), confere perfis.admin via RPC api('inicio').eu e
   só então manda para o painel (#admin). Conta comum que entra por aqui é
   deslogada na hora. Nenhum link público aponta para esta página. */
(async () => {
  const $ = s => document.querySelector(s);
  const estado = $('#estado'), caixa = $('#caixa'), erro = $('#erro'), sair = $('#sair');
  const mostrarForm = () => { estado.textContent = ''; caixa.hidden = false; };
  const irPainel = () => location.replace('/#admin');

  // acabou de autenticar nesta página: só admin fica logado
  async function conferirAposLogin(eu) {
    if (eu?.admin) return irPainel();
    await api('sair').catch(() => {});
    mostrarForm();
    erro.textContent = 'Esta conta não é administradora.';
  }

  $('#form').addEventListener('submit', async e => {
    e.preventDefault();
    const botao = $('#botao');
    erro.textContent = ''; botao.disabled = true; botao.textContent = 'Entrando…';
    try {
      const { eu } = await api('entrar', { email: $('#email').value, senha: $('#senha').value });
      await conferirAposLogin(eu);
    } catch (x) {
      erro.textContent = x.message;
    } finally {
      botao.disabled = false; botao.textContent = 'Entrar na administração';
    }
  });
  $('#google').addEventListener('click', async e => {
    e.currentTarget.disabled = true; erro.textContent = '';
    try { await api('entrarComGoogle', { destino: 'admin' }); }
    catch (x) { e.currentTarget.disabled = false; erro.textContent = x.message; }
  });
  sair.addEventListener('click', async () => {
    sair.disabled = true;
    await api('sair').catch(() => {});
    sair.hidden = true; sair.disabled = false; erro.textContent = '';
    mostrarForm();
  });

  // chegada na página (inclusive volta do Google, com tokens no hash)
  try { await window.BIZU_RETORNO_LOGIN; } catch {}
  try { await window.BIZU_REGISTRAR_DISPOSITIVO?.(); } catch {}
  const aviso = sessionStorage.getItem('bizu-aviso-login');
  const acabouDeEntrar = sessionStorage.getItem('bizu-acabou-de-entrar');
  sessionStorage.removeItem('bizu-aviso-login'); sessionStorage.removeItem('bizu-destino-login');
  sessionStorage.removeItem('bizu-acabou-de-entrar');
  let eu = null;
  try { eu = (await api('inicio')).eu; } catch {}
  if (eu?.admin) return irPainel();
  if (eu && acabouDeEntrar) return conferirAposLogin(eu); // voltou do Google sem ser admin
  mostrarForm();
  if (aviso) erro.textContent = aviso;
  if (eu) { // já estava logado como aluno: não desloga sem pedir, só avisa
    erro.textContent = `Você está logado como ${eu.email}, e esta conta não é administradora.`;
    sair.hidden = false;
  }
})();
