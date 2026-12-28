/* Foto de perfil (avatar) do Bizu Militar — arquivo autocontido.
 *
 * Como funciona:
 *   - perfis.foto guarda o caminho relativo '<uid>/foto.jpg?v=<timestamp>'
 *     (migration-foto-perfil.sql); aqui ele vira a URL pública do bucket
 *     'avatares'. Sem foto (ou foto inválida/quebrada), aparece a inicial.
 *   - BizuFoto.avatar(nome, foto, classe) monta o avatar usado no topo, na
 *     casca do perfil, nos comentários e no admin (app.js só chama isto).
 *   - BizuFoto.blocoConta(eu) monta o bloco "Foto de perfil" da tela Conta:
 *     escolher do celular, recorte quadrado arrastando + zoom, compressão
 *     JPEG 512x512, salvar (upload direto ao Storage na pasta do próprio
 *     usuário + RPC atualizar_foto via api('atualizarFoto')) e remover.
 *   - Ao salvar/remover, avisa o app com o evento 'bizu-foto-mudou'
 *     ({detail:{foto}}) para ele atualizar S.eu.foto, e troca na hora os
 *     avatares marcados com data-fp-eu (topo e casca).
 *
 * Depende só do que já existe: window.BIZU_CONFIG, cliente() e api() de
 * api.js (este arquivo carrega depois de api.js e antes de app.js). */
(() => {
  'use strict';

  const TAMANHO = 512;                    // foto final: 512x512
  const QUALIDADES = [0.85, 0.7, 0.55];   // tenta nesta ordem até caber
  const MAX_ORIGINAL = 10 * 1024 * 1024;  // arquivo escolhido: máx. 10 MB
  const MAX_ENVIO = 512 * 1024;           // limite do bucket avatares
  const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

  const esc = v => String(v ?? '').replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inicial = nome => {
    const t = String(nome ?? '').trim();
    return t ? t[0].toUpperCase() : '?';
  };

  /* Caminho guardado -> URL pública. Só aceita o formato convencional
     '<uuid>/foto.jpg' com '?v=<número>' opcional; qualquer outra coisa
     (URL externa, caminho de outra pasta, lixo) vira '' = sem foto. */
  function urlFoto(foto, base) {
    if (typeof foto !== 'string') return '';
    if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\/foto\.jpg(\?v=[0-9]{1,20})?$/.test(foto)) return '';
    const b = String(base ?? globalThis.BIZU_CONFIG?.supabaseUrl ?? '').replace(/\/+$/, '');
    if (!/^https:\/\/[a-z0-9.-]+$/i.test(b)) return '';
    return b + '/storage/v1/object/public/avatares/' + foto;
  }

  /* Miolo do avatar: inicial atrás, foto por cima. Se a imagem falhar
     (arquivo removido, CSP, rede), o <img> é retirado pelo ouvinte de erro
     abaixo (e pelo do app.js) e a inicial aparece — nunca fica quebrado. */
  function miolo(nome, foto) {
    const url = urlFoto(foto);
    return esc(inicial(nome)) +
      (url ? `<img class="avatar-foto" src="${esc(url)}" alt="" loading="lazy" decoding="async">` : '');
  }

  function avatar(nome, foto, classe = '', atributos = '') {
    const c = /^[a-z -]*$/i.test(classe) ? classe : '';
    return `<span class="avatar ${c}" data-inicial="${esc(inicial(nome))}" ${atributos} aria-hidden="true">${miolo(nome, foto)}</span>`;
  }

  /* ---------- validação e recorte (puros, testáveis) ---------- */

  function validarArquivo(arq) {
    if (!arq) return 'Escolha uma foto.';
    let tipo = arq.type || '';
    if (!tipo && /\.(jpe?g|png|webp)$/i.test(arq.name || '')) {
      tipo = 'image/' + (/\.png$/i.test(arq.name) ? 'png' : /\.webp$/i.test(arq.name) ? 'webp' : 'jpeg');
    }
    if (!TIPOS.includes(tipo)) return 'Use uma foto JPG, PNG ou WebP.';
    if (!arq.size) return 'Não consegui abrir esta foto. Tente outra.';
    if (arq.size > MAX_ORIGINAL) return 'Esta foto é muito grande (máx. 10 MB). Escolha outra.';
    return '';
  }

  /* Quadrado de recorte dentro da imagem: lado = menor lado / zoom, centro
     preso para o quadrado nunca sair da imagem. zoom 1 = maior quadrado. */
  function recorte(largura, altura, zoom, centroX, centroY) {
    const l = Math.max(1, Number(largura) || 1), a = Math.max(1, Number(altura) || 1);
    const z = Math.min(3, Math.max(1, Number(zoom) || 1));
    const lado = Math.min(l, a) / z;
    const prender = (v, max) => Math.min(Math.max(v, lado / 2), Math.max(lado / 2, max - lado / 2));
    const cx = prender(Number.isFinite(centroX) ? centroX : l / 2, l);
    const cy = prender(Number.isFinite(centroY) ? centroY : a / 2, a);
    return { x: cx - lado / 2, y: cy - lado / 2, lado, centroX: cx, centroY: cy, zoom: z };
  }

  /* JPEG do canvas na maior qualidade que couber no limite do bucket. */
  async function gerarJpeg(tela) {
    for (const q of QUALIDADES) {
      const blob = await new Promise(r => tela.toBlob(r, 'image/jpeg', q));
      if (blob && blob.size <= MAX_ENVIO) return blob;
    }
    throw new Error('Não consegui diminuir esta foto. Tente outra.');
  }

  /* ---------- bloco da tela Conta ---------- */

  let euAtual = null;   // {id, nome, foto} de quem está na tela Conta
  let editor = null;    // {img, largura, altura, zoom, cx, cy, urlObjeto}
  let ocupado = false;

  function blocoConta(eu) {
    if (!eu || globalThis.PREVIA) return ''; // prévia não tem servidor p/ enviar
    euAtual = { id: eu.id, nome: eu.nome, foto: eu.foto || null };
    editor = null;
    return `<h2>Foto de perfil</h2><div class="caixa pilha">
      <div class="linha">${avatar(eu.nome, eu.foto, 'grande', 'id="fp-atual" data-fp-eu')}
        <span class="cinza peq">Aparece no topo do site, no seu perfil e nos seus comentários.</span></div>
      <div class="linha">
        <button type="button" data-fp="escolher">${eu.foto ? 'Trocar foto' : 'Adicionar foto'}</button>
        <button type="button" class="liso" data-fp="remover" ${eu.foto ? '' : 'hidden'}>Remover foto</button>
      </div>
      <input id="fp-arquivo" type="file" accept="image/jpeg,image/png,image/webp" hidden>
      <div id="fp-editor" class="pilha" hidden>
        <canvas id="fp-tela" width="${TAMANHO}" height="${TAMANHO}" role="img" aria-label="Prévia do recorte da foto"></canvas>
        <label>Zoom<input id="fp-zoom" type="range" min="1" max="3" step="0.01" value="1"></label>
        <span class="peq cinza">Arraste a foto para enquadrar o rosto no quadrado.</span>
        <div class="linha">
          <button type="button" class="sol" data-fp="salvar">Salvar foto</button>
          <button type="button" data-fp="cancelar">Cancelar</button>
        </div>
      </div>
      <p class="erro" id="fp-erro" role="alert"></p>
    </div>`;
  }

  const $fp = id => document.getElementById(id);
  function mostrarErro(m) { const e = $fp('fp-erro'); if (e) e.textContent = m || ''; }
  function avisarLocal(m) {
    const a = document.getElementById('aviso');
    if (!a) return;
    a.textContent = m;
    clearTimeout(avisarLocal.t);
    avisarLocal.t = setTimeout(() => { a.textContent = ''; }, 3800);
  }

  /* troca a foto em todos os lugares visíveis e avisa o app */
  function aplicarFoto(foto) {
    if (euAtual) euAtual.foto = foto;
    document.querySelectorAll('[data-fp-eu]').forEach(el => {
      el.innerHTML = miolo(el.dataset.inicial || euAtual?.nome, foto);
    });
    const escolher = document.querySelector('[data-fp="escolher"]');
    if (escolher) escolher.textContent = foto ? 'Trocar foto' : 'Adicionar foto';
    const remover = document.querySelector('[data-fp="remover"]');
    if (remover) remover.hidden = !foto;
    dispatchEvent(new CustomEvent('bizu-foto-mudou', { detail: { foto } }));
  }

  function fecharEditor() {
    if (editor?.urlObjeto) URL.revokeObjectURL(editor.urlObjeto);
    if (editor?.img?.close) editor.img.close(); // ImageBitmap
    editor = null;
    const caixa = $fp('fp-editor');
    if (caixa) caixa.hidden = true;
  }

  function desenhar() {
    const tela = $fp('fp-tela');
    if (!tela || !editor) return;
    const r = recorte(editor.largura, editor.altura, editor.zoom, editor.cx, editor.cy);
    editor.cx = r.centroX; editor.cy = r.centroY;
    const g = tela.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, TAMANHO, TAMANHO);
    g.drawImage(editor.img, r.x, r.y, r.lado, r.lado, 0, 0, TAMANHO, TAMANHO);
  }

  /* abre a imagem já com a orientação da foto do celular (EXIF) */
  async function decodificar(arq) {
    if (globalThis.createImageBitmap) {
      try { return { img: await createImageBitmap(arq, { imageOrientation: 'from-image' }) }; }
      catch { try { return { img: await createImageBitmap(arq) }; } catch { /* cai p/ <img> */ } }
    }
    const urlObjeto = URL.createObjectURL(arq);
    try {
      const img = new Image();
      img.src = urlObjeto;
      await img.decode();
      return { img, urlObjeto };
    } catch {
      URL.revokeObjectURL(urlObjeto);
      throw new Error('Não consegui abrir esta foto. Tente uma JPG ou PNG.');
    }
  }

  async function escolherArquivo(arq) {
    mostrarErro('');
    const problema = validarArquivo(arq);
    if (problema) return mostrarErro(problema);
    try {
      const { img, urlObjeto } = await decodificar(arq);
      const largura = img.naturalWidth || img.width, altura = img.naturalHeight || img.height;
      if (!largura || !altura || largura < 32 || altura < 32) {
        if (urlObjeto) URL.revokeObjectURL(urlObjeto);
        return mostrarErro('Esta foto é muito pequena. Escolha outra.');
      }
      if (largura * altura > 100 * 1000 * 1000) {
        if (urlObjeto) URL.revokeObjectURL(urlObjeto);
        return mostrarErro('Esta foto é muito grande. Escolha outra.');
      }
      fecharEditor();
      editor = { img, largura, altura, zoom: 1, cx: largura / 2, cy: altura / 2, urlObjeto };
      const zoom = $fp('fp-zoom');
      if (zoom) zoom.value = '1';
      $fp('fp-editor').hidden = false;
      desenhar();
      $fp('fp-tela').scrollIntoView({ block: 'nearest' });
    } catch (e) {
      mostrarErro(e.message || 'Não consegui abrir esta foto. Tente outra.');
    }
  }

  function erroStorage(error) {
    const m = String(error?.message || error || '');
    if (/bucket not found|not found/i.test(m)) {
      return new Error('A foto de perfil ainda não foi ligada no servidor. Tente de novo em alguns minutos.');
    }
    if (/payload too large|entity too large|exceeded/i.test(m)) {
      return new Error('Esta foto ficou grande demais. Tente outra.');
    }
    if (/row-level security|unauthorized|permission|jwt/i.test(m)) {
      // RLS recusando NÃO prova sessão expirada (já foi policy faltando);
      // quem chama renova a sessão e tenta de novo antes de mostrar isto.
      return Object.assign(new Error('Não foi possível salvar a foto agora. Tente de novo.'), { codigo: 'auth' });
    }
    if (/failed to fetch|network|load failed/i.test(m)) {
      return new Error('Sem conexão. Confira a internet e tente de novo.');
    }
    return new Error('Não foi possível salvar a foto. Tente de novo.');
  }

  async function sessao() {
    if (typeof globalThis.cliente !== 'function' || typeof globalThis.api !== 'function') {
      throw new Error('Não foi possível salvar a foto. Recarregue a página e tente de novo.');
    }
    const sb = globalThis.cliente();
    let { data } = await sb.auth.getSession();
    // token vencido/vencendo (aba dormindo): renova antes do upload
    const expira = data.session?.expires_at ? data.session.expires_at * 1000 : 0;
    if (data.session && expira && expira - Date.now() < 60_000) {
      const r = await sb.auth.refreshSession().catch(() => null);
      if (r?.data?.session) data = r.data;
    }
    const uid = data.session?.user?.id;
    if (!uid) throw Object.assign(new Error('Entre na sua conta para continuar.'), { codigo: 'entrar' });
    return { sb, uid };
  }

  /* Roda a operação do Storage; se o servidor recusar por auth/RLS,
     renova a sessão e tenta UMA vez de novo. Só vira "entre de novo"
     se realmente não houver sessão depois da renovação. */
  async function comSessaoFresca(operacao) {
    let { sb, uid } = await sessao();
    let r = await operacao(sb, uid);
    if (r?.error && /row-level security|unauthorized|permission|jwt|401|403/i
        .test(String(r.error.message || r.error.status || ''))) {
      const renovada = await sb.auth.refreshSession().catch(() => null);
      if (!renovada?.data?.session) {
        throw Object.assign(new Error('Sua sessão expirou. Entre de novo para trocar a foto.'), { codigo: 'entrar' });
      }
      uid = renovada.data.session.user.id;
      r = await operacao(sb, uid);
    }
    if (r?.error) throw erroStorage(r.error);
    return uid;
  }

  async function salvar(botao) {
    if (!editor || ocupado) return;
    ocupado = true;
    mostrarErro('');
    const texto = botao.textContent;
    botao.disabled = true; botao.textContent = 'Salvando…';
    try {
      desenhar();
      const blob = await gerarJpeg($fp('fp-tela'));
      const uid = await comSessaoFresca((sb, u) => sb.storage.from('avatares')
        .upload(u + '/foto.jpg', blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' }));
      const caminho = uid + '/foto.jpg';
      const foto = caminho + '?v=' + Date.now(); // quebra o cache da foto antiga
      await globalThis.api('atualizarFoto', { foto });
      fecharEditor();
      aplicarFoto(foto);
      avisarLocal('Foto de perfil salva');
    } catch (e) {
      mostrarErro(e.message || 'Não foi possível salvar a foto. Tente de novo.');
    } finally {
      ocupado = false;
      botao.disabled = false; botao.textContent = texto;
    }
  }

  async function remover(botao) {
    if (ocupado) return;
    if (!botao.dataset.sim) { // mesmo padrão de confirmação do resto do site
      const texto = botao.textContent;
      botao.dataset.sim = '1';
      botao.textContent = 'Toque de novo para remover';
      setTimeout(() => {
        if (botao.isConnected) { delete botao.dataset.sim; botao.textContent = texto; }
      }, 3500);
      return;
    }
    delete botao.dataset.sim;
    ocupado = true;
    mostrarErro('');
    botao.disabled = true;
    try {
      // apaga o arquivo primeiro: se o passo seguinte falhar, a foto some do
      // ar do mesmo jeito e tocar em remover de novo conclui a limpeza
      await comSessaoFresca((sb, uid) => sb.storage.from('avatares').remove([uid + '/foto.jpg']));
      await globalThis.api('atualizarFoto', { foto: null });
      fecharEditor();
      aplicarFoto(null);
      avisarLocal('Foto removida');
    } catch (e) {
      mostrarErro(e.message || 'Não foi possível remover a foto. Tente de novo.');
    } finally {
      ocupado = false;
      botao.disabled = false;
      botao.textContent = 'Remover foto';
    }
  }

  /* ---------- ligação com a tela (delegação: sobrevive às trocas de tela) ---------- */
  if (typeof document !== 'undefined') {
    // foto que não carrega some e deixa a inicial (reforço do ouvinte do app)
    document.addEventListener('error', e => {
      if (e.target?.classList?.contains('avatar-foto')) e.target.remove();
    }, true);

    document.addEventListener('click', e => {
      const b = e.target.closest?.('[data-fp]');
      if (!b || b.disabled) return;
      if (b.dataset.fp === 'escolher') $fp('fp-arquivo')?.click();
      else if (b.dataset.fp === 'salvar') salvar(b);
      else if (b.dataset.fp === 'remover') remover(b);
      else if (b.dataset.fp === 'cancelar') { fecharEditor(); mostrarErro(''); }
    });

    document.addEventListener('change', e => {
      if (e.target.id !== 'fp-arquivo') return;
      const arq = e.target.files?.[0];
      e.target.value = ''; // permite escolher o mesmo arquivo de novo
      if (arq) escolherArquivo(arq);
    });

    document.addEventListener('input', e => {
      if (e.target.id !== 'fp-zoom' || !editor) return;
      editor.zoom = Number(e.target.value) || 1;
      desenhar();
    });

    // arrastar para enquadrar (mouse e dedo)
    let arrasto = null;
    document.addEventListener('pointerdown', e => {
      if (e.target.id !== 'fp-tela' || !editor) return;
      arrasto = { x: e.clientX, y: e.clientY };
      e.target.setPointerCapture?.(e.pointerId);
    });
    document.addEventListener('pointermove', e => {
      if (!arrasto || !editor) return;
      const tela = $fp('fp-tela');
      if (!tela) return;
      const r = recorte(editor.largura, editor.altura, editor.zoom, editor.cx, editor.cy);
      const escala = r.lado / Math.max(1, tela.clientWidth); // px da foto por px da tela
      editor.cx -= (e.clientX - arrasto.x) * escala;
      editor.cy -= (e.clientY - arrasto.y) * escala;
      arrasto = { x: e.clientX, y: e.clientY };
      desenhar();
    });
    const soltar = () => { arrasto = null; };
    document.addEventListener('pointerup', soltar);
    document.addEventListener('pointercancel', soltar);
  }

  const BizuFoto = {
    avatar, miolo, blocoConta, urlFoto,
    _teste: { inicial, validarArquivo, recorte, gerarJpeg, TAMANHO, MAX_ORIGINAL, MAX_ENVIO },
  };
  globalThis.BizuFoto = BizuFoto;
  if (typeof module !== 'undefined' && module.exports) module.exports = BizuFoto;
})();
