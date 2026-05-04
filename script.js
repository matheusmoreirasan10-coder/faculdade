/**
 * ============================================================
 * script.js — UrbanShop NFC-e Simulator
 * ============================================================
 * COMO TUDO FUNCIONA:
 *
 * 1. CATÁLOGO DE PRODUTOS
 *    Os produtos são definidos em um array `PRODUTOS`. Cada item
 *    tem id, nome, preço, emoji (substitui imagem), categoria e
 *    descrição. O JS renderiza os cards dinamicamente no HTML.
 *
 * 2. CARRINHO (localStorage)
 *    Ao clicar em "Comprar", o produto é adicionado ao carrinho.
 *    O carrinho é armazenado no localStorage do navegador como
 *    um array JSON. Isso garante que os dados persistam se o
 *    usuário recarregar a página.
 *    Estrutura: [{ id, nome, preco, emoji, quantidade }, ...]
 *
 * 3. FINALIZAR COMPRA
 *    Ao clicar em "Finalizar Compra":
 *    a) Verifica se o carrinho não está vazio
 *    b) Exibe animação de sucesso (overlay)
 *    c) Após 2 segundos, redireciona para nota.html
 *    O carrinho salvo no localStorage é lido pela página nota.html
 *
 * 4. GERAÇÃO DA NOTA FISCAL (nota.html)
 *    A página nota.html lê o carrinho do localStorage e:
 *    - Gera um número de nota aleatório (6 dígitos)
 *    - Gera uma chave de acesso fake (44 dígitos) seguindo o
 *      padrão real: cUF(2)+AAMM(4)+CNPJ(14)+mod(2)+série(3)+
 *      nNF(9)+tpEmis(1)+cNF(8)+cDV(1) = 44 dígitos
 *    - Gera um protocolo de autorização fake (15 dígitos)
 *    - Exibe data/hora atual
 *    - Calcula subtotal e tributos (estimativa de 9,35%)
 *    - Renderiza a tabela de itens
 *
 * 5. QR CODE
 *    O QR Code é gerado usando a API pública do QR Server:
 *    https://api.qrserver.com/v1/create-qr-code/
 *    Os dados codificados no QR simulam o padrão real do SEFAZ:
 *    URL de consulta + chave de acesso + código hash
 *    O mesmo QR aparece no cupom e no modal "Visualizar via Celular"
 *
 * 6. IMPRESSÃO
 *    window.print() dispara o diálogo nativo do navegador.
 *    O CSS @media print esconde todos os elementos desnecessários
 *    (.no-print) e exibe apenas o cupom em fundo branco.
 *
 * 7. MODAL "VISUALIZAR VIA CELULAR"
 *    Exibe um modal com o QR Code em tamanho maior e uma animação
 *    de linha de scan para simular a leitura por câmera.
 * ============================================================
 */

'use strict';

// ============================================================
// DADOS — Catálogo de produtos
// ============================================================

/** @type {Array<{id:number, nome:string, preco:number, emoji:string, categoria:string, desc:string}>} */
const PRODUTOS = [
  {
    id: 1,
    nome: 'Tênis Urban Runner X1',
    preco: 329.90,
    emoji: '👟',
    categoria: 'Calçados',
    desc: 'Tênis de corrida com amortecimento extra e solado antiderrapante. Ideal para o dia a dia urbano.'
  },
  {
    id: 2,
    nome: 'Camiseta Oversized Flow',
    preco: 89.90,
    emoji: '👕',
    categoria: 'Vestuário',
    desc: 'Camiseta com corte oversized em algodão 100%. Estampa exclusiva da coleção 2025.'
  },
  {
    id: 3,
    nome: 'Boné Structured Cap',
    preco: 59.90,
    emoji: '🧢',
    categoria: 'Acessórios',
    desc: 'Boné unissex com aba curvada, bordado 3D e fechamento ajustável. Perfeito para qualquer look.'
  },
  {
    id: 4,
    nome: 'Bermuda Tech Wear',
    preco: 149.90,
    emoji: '🩳',
    categoria: 'Vestuário',
    desc: 'Bermuda com tecido respirável, bolsos laterais e elástico ajustável. Do treino para a rua.'
  },
  {
    id: 5,
    nome: 'Mochila Street Pack',
    preco: 199.90,
    emoji: '🎒',
    categoria: 'Acessórios',
    desc: '25 litros de capacidade, compartimento para notebook, USB integrado e material resistente à água.'
  },
  {
    id: 6,
    nome: 'Meias Kit Urban (3 pares)',
    preco: 39.90,
    emoji: '🧦',
    categoria: 'Acessórios',
    desc: 'Kit com 3 pares de meias cano médio em algodão com elastano. Estampas exclusivas.'
  }
];

// ============================================================
// UTILITÁRIOS
// ============================================================

/**
 * Formata número para moeda brasileira (R$ X.XXX,XX)
 * @param {number} valor
 * @returns {string}
 */
function formatBRL(valor) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/**
 * Formata data para o padrão dd/mm/aaaa hh:mm:ss
 * @param {Date} data
 * @returns {string}
 */
function formatDataHora(data) {
  const pad = n => String(n).padStart(2, '0');
  return `${pad(data.getDate())}/${pad(data.getMonth()+1)}/${data.getFullYear()} ` +
         `${pad(data.getHours())}:${pad(data.getMinutes())}:${pad(data.getSeconds())}`;
}

/**
 * Gera string de dígitos aleatórios com comprimento especificado
 * @param {number} len
 * @returns {string}
 */
function randDigits(len) {
  return Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('');
}

/**
 * Gera chave de acesso NFC-e simulada (44 dígitos)
 * Estrutura real: cUF(2) + AAMM(4) + CNPJ(14) + mod(2) + série(3) + nNF(9) + tpEmis(1) + cNF(8) + cDV(1)
 * @returns {string}
 */
function gerarChaveAcesso() {
  const cUF   = '35';                  // SP = 35
  const aamm  = '2501';               // Ano-Mês simulado
  const cnpj  = '12345678000190';     // CNPJ sem formatação
  const mod   = '65';                 // Modelo NFC-e = 65
  const serie = '001';
  const nnf   = randDigits(9);        // Número da nota (9 dígitos)
  const temis = '1';                  // Emissão normal
  const cnf   = randDigits(8);        // Código numérico
  const cdv   = randDigits(1);        // Dígito verificador

  return cUF + aamm + cnpj + mod + serie + nnf + temis + cnf + cdv;
}

/**
 * Formata chave de acesso em grupos de 4 dígitos (padrão SEFAZ)
 * @param {string} chave
 * @returns {string}
 */
function formatarChave(chave) {
  return chave.match(/.{1,4}/g).join(' ');
}

// ============================================================
// GERENCIAMENTO DO CARRINHO
// ============================================================

const CART_KEY = 'urbanshop_cart';

/** Retorna o carrinho do localStorage */
function getCarrinho() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch { return []; }
}

/** Salva o carrinho no localStorage */
function setCarrinho(carrinho) {
  localStorage.setItem(CART_KEY, JSON.stringify(carrinho));
}

/**
 * Adiciona produto ao carrinho (ou incrementa quantidade)
 * @param {number} produtoId
 */
function adicionarAoCarrinho(produtoId) {
  const produto = PRODUTOS.find(p => p.id === produtoId);
  if (!produto) return;

  const carrinho = getCarrinho();
  const existente = carrinho.find(item => item.id === produtoId);

  if (existente) {
    existente.quantidade += 1;
  } else {
    carrinho.push({ ...produto, quantidade: 1 });
  }

  setCarrinho(carrinho);
  atualizarUI();
  abrirCarrinho();
}

/**
 * Altera quantidade de um item no carrinho
 * @param {number} produtoId
 * @param {number} delta  (+1 ou -1)
 */
function alterarQuantidade(produtoId, delta) {
  const carrinho = getCarrinho();
  const idx = carrinho.findIndex(item => item.id === produtoId);
  if (idx === -1) return;

  carrinho[idx].quantidade += delta;
  if (carrinho[idx].quantidade <= 0) {
    carrinho.splice(idx, 1);
  }

  setCarrinho(carrinho);
  atualizarUI();
}

/** Esvazia completamente o carrinho */
function limparCarrinho() {
  if (!confirm('Deseja esvaziar o carrinho?')) return;
  setCarrinho([]);
  atualizarUI();
}

/** Calcula o total do carrinho */
function calcularTotal() {
  return getCarrinho().reduce((acc, item) => acc + item.preco * item.quantidade, 0);
}

/** Conta total de itens (soma de quantidades) */
function contarItens() {
  return getCarrinho().reduce((acc, item) => acc + item.quantidade, 0);
}

// ============================================================
// RENDERIZAÇÃO DA LOJA
// ============================================================

/** Renderiza os cards de produtos na grade */
function renderizarProdutos() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  grid.innerHTML = PRODUTOS.map((p, i) => `
    <div class="product-card" style="animation-delay:${i * 0.08}s" data-id="${p.id}">
      <div class="product-img">${p.emoji}</div>
      <div class="product-body">
        <p class="product-category">${p.categoria}</p>
        <h3 class="product-name">${p.nome}</h3>
        <p class="product-desc">${p.desc}</p>
        <div class="product-footer">
          <div class="product-price">
            <small>por</small>
            ${formatBRL(p.preco)}
          </div>
          <button class="btn-buy" id="btnBuy_${p.id}" onclick="handleBuyClick(${p.id})">
            Comprar
          </button>
        </div>
      </div>
    </div>
  `).join('');
}

/**
 * Lida com clique no botão "Comprar"
 * Aplica feedback visual temporário
 * @param {number} produtoId
 */
function handleBuyClick(produtoId) {
  adicionarAoCarrinho(produtoId);

  const btn = document.getElementById(`btnBuy_${produtoId}`);
  if (!btn) return;

  const originalText = btn.textContent;
  btn.textContent = '✓ Adicionado';
  btn.classList.add('added');
  btn.disabled = true;

  setTimeout(() => {
    btn.textContent = originalText;
    btn.classList.remove('added');
    btn.disabled = false;
  }, 1500);
}

// ============================================================
// CARRINHO — UI
// ============================================================

/** Abre o drawer do carrinho */
function abrirCarrinho() {
  document.getElementById('cartDrawer')?.classList.add('open');
  document.getElementById('cartOverlay')?.classList.add('open');
}

/** Fecha o drawer do carrinho */
function fecharCarrinho() {
  document.getElementById('cartDrawer')?.classList.remove('open');
  document.getElementById('cartOverlay')?.classList.remove('open');
}

/** Alterna estado do drawer */
function toggleCart() {
  const drawer = document.getElementById('cartDrawer');
  if (drawer?.classList.contains('open')) {
    fecharCarrinho();
  } else {
    abrirCarrinho();
  }
}

/** Atualiza todos os elementos de UI relacionados ao carrinho */
function atualizarUI() {
  const carrinho = getCarrinho();
  const total = calcularTotal();
  const itens = contarItens();

  // Atualiza contador no header
  const countEl = document.getElementById('cartCount');
  if (countEl) {
    countEl.textContent = itens;
    // Animação de bounce no contador
    countEl.style.transform = 'scale(1.4)';
    setTimeout(() => { countEl.style.transform = 'scale(1)'; }, 200);
  }

  // Atualiza total no rodapé do carrinho
  const totalEl = document.getElementById('cartTotalDisplay');
  if (totalEl) totalEl.textContent = formatBRL(total);

  // Habilita/desabilita botão de checkout
  const checkoutBtn = document.getElementById('checkoutBtn');
  if (checkoutBtn) checkoutBtn.disabled = carrinho.length === 0;

  // Renderiza itens no drawer
  renderizarItensCarrinho(carrinho);
}

/**
 * Renderiza a lista de itens dentro do drawer do carrinho
 * @param {Array} carrinho
 */
function renderizarItensCarrinho(carrinho) {
  const container = document.getElementById('cartItems');
  if (!container) return;

  if (carrinho.length === 0) {
    container.innerHTML = `
      <div class="cart-empty">
        <span class="cart-empty-icon">🛒</span>
        <p>Seu carrinho está vazio</p>
        <p style="font-size:0.8rem;opacity:0.6">Adicione produtos para continuar</p>
      </div>`;
    return;
  }

  container.innerHTML = carrinho.map(item => `
    <div class="cart-item">
      <span class="cart-item-emoji">${item.emoji}</span>
      <div class="cart-item-info">
        <p class="cart-item-name">${item.nome}</p>
        <p class="cart-item-price">${formatBRL(item.preco * item.quantidade)}</p>
      </div>
      <div class="cart-item-qty">
        <button class="qty-btn" onclick="alterarQuantidade(${item.id}, -1)">−</button>
        <span class="qty-num">${item.quantidade}</span>
        <button class="qty-btn" onclick="alterarQuantidade(${item.id}, +1)">+</button>
      </div>
    </div>
  `).join('');
}

// ============================================================
// FINALIZAR COMPRA
// ============================================================

/** Inicia processo de finalização com animação e redirecionamento */
function finalizarCompra() {
  const carrinho = getCarrinho();
  if (carrinho.length === 0) {
    alert('Adicione produtos ao carrinho antes de finalizar.');
    return;
  }

  fecharCarrinho();

  // Exibe overlay de sucesso
  const overlay = document.getElementById('successOverlay');
  overlay?.classList.add('show');

  // Redireciona para a nota fiscal após animação
  setTimeout(() => {
    window.location.href = 'nota.html';
  }, 2200);
}

// ============================================================
// PÁGINA DA NOTA FISCAL
// ============================================================

/** Inicializa e renderiza todos os dados da NFC-e */
function inicializarNota() {
  const carrinho = getCarrinho();

  // Se não há carrinho, redireciona para a loja
  if (!carrinho || carrinho.length === 0) {
    alert('Nenhuma compra encontrada. Redirecionando para a loja.');
    window.location.href = 'index.html';
    return;
  }

  // --- Geração dos dados da nota ---
  const numero       = String(Math.floor(Math.random() * 900000) + 100000); // 6 dígitos
  const chaveRaw     = gerarChaveAcesso();
  const chaveFormatada = formatarChave(chaveRaw);
  const protocolo    = randDigits(15);
  const agora        = new Date();

  // --- Preenchimento do cabeçalho ---
  document.getElementById('nfceNumero').textContent     = numero;
  document.getElementById('cupomDataHora').textContent  = formatDataHora(agora);
  document.getElementById('cupomChave').textContent     = chaveFormatada;
  document.getElementById('cupomProtocolo').textContent = protocolo;

  // --- Renderização dos itens ---
  const tbody = document.getElementById('cupomItens');
  if (tbody) {
    tbody.innerHTML = carrinho.map((item, i) => {
      const total = item.preco * item.quantidade;
      const ncm   = `NCM: ${randDigits(4)}.${randDigits(2)}.${randDigits(2)}`;  // NCM simulado
      return `
        <tr>
          <td class="col-desc">
            ${(i + 1).toString().padStart(2,'0')} ${item.nome}
            <span class="item-ncm">${ncm}</span>
          </td>
          <td class="col-qtd">${item.quantidade}</td>
          <td class="col-unit">${formatBRL(item.preco)}</td>
          <td class="col-tot">${formatBRL(total)}</td>
        </tr>`;
    }).join('');
  }

  // --- Totais ---
  const subtotal   = calcularTotal();
  const aliqTrib   = 0.0935; // 9,35% — estimativa padrão para vestuário
  const tributos   = subtotal * aliqTrib;

  document.getElementById('cupomSubtotal').textContent = formatBRL(subtotal);
  document.getElementById('cupomTotal').textContent    = formatBRL(subtotal);
  document.getElementById('cupomTributos').innerHTML   =
    `<strong>${formatBRL(tributos)} (${(aliqTrib * 100).toFixed(2)}%)</strong>`;

  // --- Geração do QR Code ---
  gerarQRCode(chaveRaw, protocolo);

  // Limpa o carrinho após gerar a nota
  // (comentado para não limpar ao recarregar durante testes — descomentar para produção)
  // setCarrinho([]);
}

/**
 * Gera o QR Code decorativo no cupom usando a API qrserver.com.
 * Este QR aponta para a URL simulada da SEFAZ — apenas visual no cupom impresso.
 * O QR do modal (celular) será gerado depois, apontando para o PDF real.
 *
 * @param {string} chaveRaw   Chave de 44 dígitos sem espaços
 * @param {string} protocolo  Protocolo de autorização
 */
function gerarQRCode(chaveRaw, protocolo) {
  // URL simulada padrão SEFAZ SP — apenas para o QR decorativo do cupom
  const urlSimulada = `https://www.nfce.fazenda.sp.gov.br/consulta?chNFe=${chaveRaw}&nVersao=100&tpAmb=1&dhEmi=${Date.now()}&cHashQRCode=${randDigits(32)}&prot=${protocolo}`;
  const qrData = encodeURIComponent(urlSimulada);

  // QR pequeno para o cupom visual (decorativo)
  const qrCupomUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${qrData}&format=png&margin=4`;
  const imgCupom = document.getElementById('qrCodeImg');
  if (imgCupom) {
    imgCupom.src = qrCupomUrl;
    imgCupom.alt = 'QR Code NFC-e';
  }

  // Armazena dados para uso posterior
  window._qrChaveFormatada = formatarChave(chaveRaw);
  window._qrChaveRaw       = chaveRaw;
  window._qrProtocolo      = protocolo;
}

// ============================================================
// GERAÇÃO DE PDF — jsPDF + html2canvas
// ============================================================

/**
 * Função central de geração do PDF da NFC-e.
 * Usada tanto pelo botão "Baixar PDF" quanto pelo modal "Visualizar via Celular".
 *
 * Fluxo:
 *  1. Aguarda o QR Code decorativo do cupom carregar (img.complete)
 *  2. html2canvas captura #cupom em 3x resolução
 *  3. jsPDF monta um PDF A4 com o cupom centralizado como bobina 80mm
 *  4. Retorna o Blob do PDF (para uso interno) OU dispara download direto
 *
 * @param {Object} opts
 * @param {boolean} [opts.download=false]  Se true, dispara download do arquivo
 * @returns {Promise<Blob>}                Retorna sempre o Blob do PDF gerado
 */
async function gerarPDFBlob({ download = false } = {}) {
  // Aguarda QR Code decorativo do cupom estar carregado
  const qrImg = document.getElementById('qrCodeImg');
  if (qrImg && !qrImg.complete) {
    await new Promise(resolve => {
      qrImg.onload  = resolve;
      qrImg.onerror = resolve; // não bloqueia se falhar
      setTimeout(resolve, 4000);
    });
  }

  await new Promise(r => setTimeout(r, 200));

  // Captura o cupom como imagem de alta resolução
  const canvas = await html2canvas(document.getElementById('cupom'), {
    scale: 3,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
    imageTimeout: 5000,
  });

  const { jsPDF } = window.jspdf;

  // Bobina térmica padrão: 80mm de largura
  const cupomLarguraMM = 80;
  const razaoPx2mm     = canvas.width / cupomLarguraMM;          // px por mm
  const cupomAlturaMM  = canvas.height / razaoPx2mm;             // altura proporcional

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW   = doc.internal.pageSize.getWidth();              // 210mm
  const xOffset = (pageW - cupomLarguraMM) / 2;                  // centrado
  const yOffset = 10;

  doc.addImage(canvas.toDataURL('image/png'), 'PNG', xOffset, yOffset, cupomLarguraMM, cupomAlturaMM);

  // Rodapé discreto
  doc.setFontSize(7);
  doc.setTextColor(150);
  doc.text(
    'DOCUMENTO SEM VALOR FISCAL  |  SIMULACAO EDUCACIONAL  |  UrbanShop 2025',
    pageW / 2, 291,
    { align: 'center' }
  );

  const numeroNota = document.getElementById('nfceNumero')?.textContent || '000000';

  if (download) {
    doc.save(`NFCe_${numeroNota}.pdf`);
  }

  // Retorna o Blob para uso no QR Code do modal
  return doc.output('blob');
}

/**
 * Clique no botão "Baixar PDF" — dispara geração + download direto.
 */
async function gerarPDF() {
  const btn   = document.getElementById('btnGerarPDF');
  const label = document.getElementById('btnPDFLabel');

  btn.disabled = true;
  label.textContent = 'Gerando...';

  try {
    await gerarPDFBlob({ download: true });
  } catch (err) {
    console.error('Erro ao gerar PDF:', err);
    alert('Não foi possível gerar o PDF. Tente novamente.');
  } finally {
    btn.disabled = false;
    label.textContent = 'Baixar PDF';
  }
}

// ============================================================
// MODAL "VISUALIZAR VIA CELULAR"
// ============================================================

/**
 * Abre o modal com QR Code que aponta para o PDF real da NFC-e.
 *
 * Fluxo:
 *  1. Gera o PDF em memória (Blob) via gerarPDFBlob()
 *  2. Faz upload do Blob para file.io (serviço gratuito de hospedagem temporária)
 *  3. file.io retorna uma URL pública válida por 1 uso / 14 dias
 *  4. Essa URL é codificada no QR Code — qualquer celular consegue acessar
 */
async function mostrarQRMobile() {
  const modal    = document.getElementById('modalQR');
  const chaveEl  = document.getElementById('modalChave');
  const qrEl     = document.getElementById('modalQrImg');
  const statusEl = document.getElementById('modalQrStatus');

  if (chaveEl && window._qrChaveFormatada) {
    chaveEl.textContent = window._qrChaveFormatada;
  }

  modal?.classList.add('show');
  if (qrEl)     { qrEl.src = ''; qrEl.style.opacity = '0.3'; }
  if (statusEl) { statusEl.textContent = 'Gerando PDF...'; statusEl.style.color = '#f5c400'; }

  try {
    // 1. Gera o PDF como Blob
    const pdfBlob = await gerarPDFBlob({ download: false });
    window._pdfBlob = pdfBlob;

    if (statusEl) { statusEl.textContent = 'Enviando para nuvem...'; }

    // 2. Upload para file.io — retorna URL pública acessível por qualquer dispositivo
    const numero   = document.getElementById('nfceNumero')?.textContent || '000000';
    const formData = new FormData();
    formData.append('file', pdfBlob, `NFCe_${numero}.pdf`);

    const resp = await fetch('https://file.io/?expires=1d', {
      method: 'POST',
      body: formData,
    });

    if (!resp.ok) throw new Error(`file.io HTTP ${resp.status}`);

    const json = await resp.json();
    if (!json.success || !json.link) throw new Error('file.io não retornou link');

    const urlPublica = json.link;

    // 3. Gera QR Code apontando para a URL pública do PDF
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(urlPublica)}&format=png&margin=4`;

    if (qrEl) {
      qrEl.onload = () => { qrEl.style.opacity = '1'; };
      qrEl.src = qrUrl;
    }

    if (statusEl) {
      statusEl.textContent = '✅ PDF pronto! Escaneie para abrir.';
      statusEl.style.color = '#22c55e';
    }

    // Guarda para o botão de download alternativo
    window._pdfPublicUrl = urlPublica;

  } catch (err) {
    console.error('Erro ao gerar QR do PDF:', err);

    // Fallback: se o upload falhar, mostra QR com URL da página atual
    // (pelo menos funciona se o celular abrir a mesma página no GitHub Pages)
    const urlFallback = window.location.href;
    const qrFallback  = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(urlFallback)}&format=png&margin=4`;

    if (qrEl) {
      qrEl.onload = () => { qrEl.style.opacity = '1'; };
      qrEl.src = qrFallback;
    }

    if (statusEl) {
      statusEl.textContent = '⚠️ Use o botão abaixo para baixar o PDF.';
      statusEl.style.color = '#ff5e5b';
    }
  }
}

/**
 * Baixa o PDF diretamente pelo botão do modal.
 * Usa o Blob já gerado por mostrarQRMobile().
 */
function baixarPDFDoModal() {
  if (!window._pdfBlob) {
    alert('Aguarde a geração do PDF.');
    return;
  }
  const numero = document.getElementById('nfceNumero')?.textContent || '000000';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(window._pdfBlob);
  a.download = `NFCe_${numero}.pdf`;
  a.click();
}

/** Fecha o modal do QR Code */
function fecharModalQR() {
  document.getElementById('modalQR')?.classList.remove('show');
}

// Fecha modal com tecla ESC
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') fecharModalQR();
});

// ============================================================
// INICIALIZAÇÃO — detecta em qual página estamos
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
  const isNotaPage = document.body.classList.contains('nota-page');
  const isStorePage = document.body.classList.contains('store-page');

  if (isStorePage) {
    // Inicializa loja
    renderizarProdutos();
    atualizarUI();
    console.log('%c UrbanShop NFC-e Simulator ', 'background:#f5c400;color:#000;font-weight:bold;padding:4px 8px;border-radius:4px;');
    console.log('Loja carregada. Produtos:', PRODUTOS.length);
  }

  if (isNotaPage) {
    // Inicializa página de nota fiscal
    inicializarNota();
    console.log('%c NFC-e Simulada ', 'background:#22c55e;color:#fff;font-weight:bold;padding:4px 8px;border-radius:4px;');
    console.log('Nota fiscal gerada com sucesso.');
  }
});

/*
 * ============================================================
 * DOCUMENTAÇÃO RESUMIDA — COMO TUDO FUNCIONA
 * ============================================================
 *
 * FLUXO COMPLETO DO SISTEMA:
 *
 *  1. [index.html] → O JS renderiza os cards de produto via
 *     PRODUTOS.map() e insere no DOM dinamicamente.
 *
 *  2. [Usuário clica "Comprar"] → adicionarAoCarrinho() é chamada,
 *     salva o item no localStorage e abre o drawer lateral.
 *
 *  3. [Usuário clica "Finalizar Compra"] → finalizarCompra() exibe
 *     o overlay de sucesso (CSS animation) e após 2.2s redireciona
 *     para nota.html via window.location.href.
 *
 *  4. [nota.html carrega] → inicializarNota() lê o localStorage,
 *     gera número de nota, chave de acesso (44 dígitos seguindo
 *     estrutura real SEFAZ), protocolo, data/hora atual e tributos.
 *
 *  5. [QR Code] → gerarQRCode() monta uma URL simulando o padrão
 *     do portal SEFAZ SP e envia para api.qrserver.com que retorna
 *     a imagem PNG do QR Code. A URL contém a chave de acesso.
 *
 *  6. [Imprimir] → window.print() + @media print no CSS esconde
 *     os botões e formata o cupom para impressão térmica.
 *
 *  7. [Visualizar via Celular] → mostrarQRMobile() abre um modal
 *     com QR Code maior e animação de linha de scanner.
 *
 * ESTRUTURA DOS ARQUIVOS:
 *  - index.html  → Loja com produtos, carrinho e animações
 *  - nota.html   → Cupom NFC-e no estilo impressora térmica
 *  - style.css   → Estilos da loja (dark, moderno) + cupom (térmico)
 *  - script.js   → Toda a lógica: carrinho, nota, QR Code
 *
 * TECNOLOGIAS USADAS:
 *  - HTML5 semântico
 *  - CSS3: Custom Properties, Grid, Flexbox, Animations, Print
 *  - JavaScript ES6+: Classes, Arrow Functions, Template Literals
 *  - localStorage: persistência do carrinho
 *  - API externa: api.qrserver.com (geração de QR Code)
 *  - Google Fonts: Syne + DM Sans
 *
 * ⚠️  AVISO LEGAL: Sistema exclusivamente para fins educacionais.
 *    Não possui integração com a SEFAZ ou qualquer órgão fiscal.
 *    A NFC-e gerada não possui valor jurídico ou fiscal.
 * ============================================================
 */
