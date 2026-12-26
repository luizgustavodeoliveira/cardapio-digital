// Tudo que aparece na tela. Textos entram sempre com textContent.

import { calcularItem, calcularTotais, formatarPreco } from "./calculos.js";
import { criarCarrinho, LIMITE_OBSERVACAO, QUANTIDADE_MAXIMA } from "./carrinho.js";
import { LIMITE_ENDERECO, LIMITE_NOME, montarMensagem, validarDados } from "./pedido.js";
import { enviarPedido } from "./simulacao.js";
import { carregarCardapio, filtrarProdutos, situacaoDaLoja } from "./dados.js";

const CHAVE_TEMA = "cardapio-digital:tema";
const $ = (seletor) => document.querySelector(seletor);

const estado = { cardapio: null, carrinho: null, busca: "", categoria: null };

function criar(tag, { classe, texto, ...propriedades } = {}, ...filhos) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  Object.assign(elemento, propriedades);
  elemento.append(...filhos);
  return elemento;
}

/* Tema */

// O tema inicial é aplicado no <head>, antes de a página aparecer.
function iniciarTema() {
  const botao = $("#botao-tema");
  const sistemaEscuro = matchMedia("(prefers-color-scheme: dark)");
  const raiz = document.documentElement;

  const aplicar = (tema) => {
    raiz.dataset.theme = tema;
    const proximo = tema === "dark" ? "claro" : "escuro";
    botao.setAttribute("aria-label", `Usar tema ${proximo}`);
    botao.title = `Usar tema ${proximo}`;
  };

  let escolhido = null;
  try {
    escolhido = localStorage.getItem(CHAVE_TEMA);
  } catch {
    // Sem localStorage, o tema vale só para esta visita.
  }

  aplicar(raiz.dataset.theme);
  botao.addEventListener("click", () => {
    escolhido = raiz.dataset.theme === "dark" ? "light" : "dark";
    aplicar(escolhido);
    try {
      localStorage.setItem(CHAVE_TEMA, escolhido);
    } catch {
      // A troca continua funcionando, só não é lembrada.
    }
  });
  sistemaEscuro.addEventListener("change", (evento) => {
    if (!escolhido) aplicar(evento.matches ? "dark" : "light");
  });
}

/* Loja */

function mostrarSituacao() {
  const { aberta, detalhe } = situacaoDaLoja(estado.cardapio.loja);
  const texto = [aberta ? "Aberto agora" : "Fechado agora", detalhe].filter(Boolean).join(" · ");
  const situacao = $("#situacao");
  situacao.classList.toggle("situacao--aberta", aberta);
  if ($("#situacao-texto").textContent !== texto) $("#situacao-texto").textContent = texto;
  $("#aviso-fechado").hidden = aberta;
  $("#aviso-fechado").textContent =
    `A loja está fechada agora${detalhe ? ` (${detalhe})` : ""}. Você pode continuar, porque é só uma simulação.`;
  situacao.hidden = false;
}

/* Cardápio */

function criarCartao(produto) {
  const imagem = criar("img", {
    src: produto.imagem,
    alt: produto.textoAlternativo,
    width: 160,
    height: 120,
  });
  const rodape = criar(
    "p",
    { classe: "produto__rodape" },
    criar("span", { classe: "produto__preco", texto: formatarPreco(produto.precoCentavos) }),
  );
  if (produto.esgotado) {
    rodape.append(criar("span", { classe: "etiqueta", texto: "Esgotado" }));
  } else {
    const botao = criar("button", {
      type: "button",
      classe: "botao botao--contorno produto__adicionar",
      texto: "Adicionar",
    });
    botao.setAttribute("aria-label", `Adicionar ${produto.nome}`);
    botao.addEventListener("click", () => abrirProduto(produto));
    rodape.append(botao);
  }
  return criar(
    "li",
    { classe: produto.esgotado ? "produto produto--esgotado" : "produto" },
    criar("div", { classe: "produto__imagem" }, imagem),
    criar(
      "div",
      { classe: "produto__dados" },
      criar("h3", { texto: produto.nome }),
      criar("p", { classe: "produto__descricao", texto: produto.descricao }),
      rodape,
    ),
  );
}

function mostrarProdutos() {
  const { cardapio, busca, categoria } = estado;
  const encontrados = filtrarProdutos(cardapio.produtos, { busca, categoria });

  const secoes = cardapio.categorias
    .map((cat) => ({ ...cat, itens: encontrados.filter((p) => p.categoria === cat.id) }))
    .filter((cat) => cat.itens.length > 0)
    .map((cat) => {
      const secao = criar(
        "section",
        { classe: "categoria" },
        criar("h2", { id: `categoria-${cat.id}`, texto: cat.nome }),
        criar("ul", { classe: "produtos" }, ...cat.itens.map(criarCartao)),
      );
      secao.setAttribute("aria-labelledby", `categoria-${cat.id}`);
      return secao;
    });
  $("#lista-produtos").replaceChildren(...secoes);

  const vazio = encontrados.length === 0;
  $("#sem-resultado").hidden = !vazio;
  const filtrando = busca.trim() !== "" || categoria !== null;
  $("#resultado-busca").textContent = !filtrando
    ? ""
    : vazio
      ? "Nenhum item encontrado."
      : `${encontrados.length} ${encontrados.length === 1 ? "item encontrado" : "itens encontrados"}.`;

  for (const botao of document.querySelectorAll("#categorias button")) {
    botao.setAttribute("aria-pressed", String(botao.dataset.categoria === (categoria ?? "")));
  }
}

function iniciarFiltros() {
  const campo = $("#busca");
  const opcoes = [{ id: "", nome: "Todos" }, ...estado.cardapio.categorias];
  $("#categorias").replaceChildren(
    ...opcoes.map(({ id, nome }) => {
      const botao = criar("button", { type: "button", classe: "filtro", texto: nome });
      botao.dataset.categoria = id;
      botao.addEventListener("click", () => {
        estado.categoria = id || null;
        mostrarProdutos();
      });
      return botao;
    }),
  );

  // Digitar procura no cardápio inteiro, mesmo com uma categoria escolhida.
  campo.addEventListener("input", () => {
    estado.busca = campo.value;
    estado.categoria = null;
    mostrarProdutos();
  });
  $("#form-busca").addEventListener("submit", (evento) => evento.preventDefault());
  $("#limpar-busca").addEventListener("click", () => {
    campo.value = "";
    estado.busca = "";
    estado.categoria = null;
    mostrarProdutos();
    campo.focus();
  });

  // O navegador pode manter o texto da busca ao recarregar.
  estado.busca = campo.value;
}

/* Janelas */

function iniciarJanelas() {
  for (const janela of document.querySelectorAll("dialog")) {
    // O clique no fundo escuro chega ao próprio <dialog>, não ao conteúdo.
    janela.addEventListener("click", (evento) => {
      if (evento.target === janela) janela.close();
    });
  }
  for (const botao of document.querySelectorAll("[data-fechar]")) {
    botao.addEventListener("click", () => botao.closest("dialog")?.close());
  }
}

// Avisa leitores de tela. Com o carrinho aberto em janela, o resto da página
// fica inativo, então o aviso precisa estar dentro dela.
function anunciar(texto) {
  const dentro = $("#janela-carrinho").open;
  $("#anuncio").textContent = dentro ? "" : texto;
  $("#carrinho-anuncio").textContent = dentro ? texto : "";
}

/* Produto */

// Produto em edição na janela. itemId só existe ao editar o carrinho.
let selecao = null;

function abrirProduto(produto, item = null) {
  selecao = { produto, itemId: item?.id ?? null, quantidade: item?.quantidade ?? 1 };
  $("#produto-imagem").src = produto.imagem;
  $("#produto-imagem").alt = produto.textoAlternativo;
  $("#produto-nome").textContent = produto.nome;
  $("#produto-descricao").textContent = produto.descricao;
  $("#produto-preco").textContent = formatarPreco(produto.precoCentavos);

  const marcados = new Set(item?.adicionais.map((adicional) => adicional.id));
  const opcoes = estado.cardapio.adicionais.filter((a) => produto.adicionais.includes(a.id));
  $("#produto-adicionais").hidden = opcoes.length === 0;
  $("#produto-opcoes").replaceChildren(
    ...opcoes.map((adicional) =>
      criar(
        "label",
        { classe: "opcao" },
        criar("input", {
          type: "checkbox",
          value: adicional.id,
          checked: marcados.has(adicional.id),
        }),
        criar("span", { classe: "opcao__nome", texto: adicional.nome }),
        criar("span", {
          classe: "opcao__preco",
          texto: `+ ${formatarPreco(adicional.precoCentavos)}`,
        }),
      ),
    ),
  );
  $("#produto-observacao").value = item?.observacao ?? "";
  atualizarProduto();
  $("#janela-produto").showModal();
  $("#janela-produto").scrollTop = 0;
}

function adicionaisMarcados() {
  const marcados = [...document.querySelectorAll("#produto-opcoes input:checked")];
  return marcados.map((campo) => campo.value);
}

function atualizarProduto() {
  const { produto, quantidade, itemId } = selecao;
  const ids = adicionaisMarcados();
  const total = calcularItem({
    produto,
    quantidade,
    adicionais: estado.cardapio.adicionais.filter((a) => ids.includes(a.id)),
  });
  $("#produto-quantidade").textContent = quantidade;
  $("#produto-menos").disabled = quantidade <= 1;
  $("#produto-mais").disabled = quantidade >= QUANTIDADE_MAXIMA;
  $("#produto-confirmar").textContent =
    `${itemId === null ? "Adicionar" : "Salvar"} · ${formatarPreco(total)}`;
  $("#produto-contador").textContent =
    `${$("#produto-observacao").value.length} de ${LIMITE_OBSERVACAO} caracteres`;
}

function iniciarProduto() {
  const mudarQuantidade = (passo) => {
    selecao.quantidade += passo;
    atualizarProduto();
    // Um botão desativado perde o foco; passa para o outro.
    if ($("#produto-menos").disabled && passo < 0) $("#produto-mais").focus();
    if ($("#produto-mais").disabled && passo > 0) $("#produto-menos").focus();
  };
  $("#produto-menos").addEventListener("click", () => mudarQuantidade(-1));
  $("#produto-mais").addEventListener("click", () => mudarQuantidade(1));
  $("#produto-observacao").maxLength = LIMITE_OBSERVACAO;
  $("#form-produto").addEventListener("input", atualizarProduto);

  $("#form-produto").addEventListener("submit", (evento) => {
    evento.preventDefault();
    const { produto, itemId, quantidade } = selecao;
    const dados = {
      produtoId: produto.id,
      quantidade,
      adicionais: adicionaisMarcados(),
      observacao: $("#produto-observacao").value,
    };
    const { carrinho } = estado;
    const id = itemId === null ? carrinho.adicionar(dados) : carrinho.atualizar(itemId, dados);
    $("#janela-produto").close();
    mostrarCarrinho();
    if (itemId !== null) focarNoItem(id, "editar");
    anunciar(`${produto.nome} ${itemId === null ? "adicionado ao" : "atualizado no"} carrinho.`);
  });
}

/* Carrinho */

function focarNoItem(id, acao) {
  const botao = document.querySelector(`[data-item="${id}"] [data-acao="${acao}"]`);
  (botao && !botao.disabled ? botao : $("#titulo-carrinho")).focus();
}

function criarLinhaDoCarrinho(item) {
  const { id, produto, adicionais, quantidade, observacao } = item;
  const { carrinho } = estado;

  const acao = (nome, texto, rotulo, classe, aoClicar) => {
    const botao = criar("button", { type: "button", classe, texto });
    botao.setAttribute("aria-label", rotulo);
    botao.dataset.acao = nome;
    botao.addEventListener("click", aoClicar);
    return botao;
  };
  const mudarPara = (nova, nome, outra) => () => {
    carrinho.atualizar(id, { quantidade: nova });
    mostrarCarrinho();
    const noLimite = nova <= 1 || nova >= QUANTIDADE_MAXIMA;
    focarNoItem(id, noLimite ? outra : nome);
    anunciar(`${produto.nome}: ${nova}. ${$("#carrinho-resumo").textContent}`);
  };

  const menos = acao("menos", "−", `Diminuir ${produto.nome}`, "botao-icone",
    mudarPara(quantidade - 1, "menos", "mais"));
  const mais = acao("mais", "+", `Aumentar ${produto.nome}`, "botao-icone",
    mudarPara(quantidade + 1, "mais", "menos"));
  menos.disabled = quantidade <= 1;
  mais.disabled = quantidade >= QUANTIDADE_MAXIMA;

  const linha = criar(
    "li",
    { classe: "item" },
    criar(
      "div",
      { classe: "item__titulo" },
      criar("h3", { texto: produto.nome }),
      criar("span", { classe: "valor", texto: formatarPreco(calcularItem(item)) }),
    ),
    ...adicionais.map((a) => criar("p", { classe: "item__detalhe", texto: `+ ${a.nome}` })),
    ...(observacao
      ? [criar("p", { classe: "item__detalhe", texto: `Obs.: ${observacao}` })]
      : []),
    criar(
      "div",
      { classe: "item__acoes" },
      criar(
        "div",
        { classe: "quantidade" },
        menos,
        criar("span", { classe: "quantidade__valor", texto: quantidade }),
        mais,
      ),
      acao("editar", "Editar", `Editar ${produto.nome}`, "botao-texto", () =>
        abrirProduto(produto, item)),
      acao("remover", "Remover", `Remover ${produto.nome}`, "botao-texto", () => {
        carrinho.remover(id);
        mostrarCarrinho();
        $("#titulo-carrinho").focus();
        anunciar(`${produto.nome} removido do carrinho.`);
      }),
    ),
  );
  linha.dataset.item = id;
  return linha;
}

// A escolha fica na finalização, que começa marcada como entrega.
function querEntrega() {
  return $("#form-finalizacao").elements.recebimento.value === "entrega";
}

function totaisDoPedido() {
  return calcularTotais(estado.carrinho.itens(), {
    entrega: querEntrega(),
    taxaEntregaCentavos: estado.cardapio.loja.taxaEntregaCentavos,
  });
}

function mostrarCarrinho() {
  const itens = estado.carrinho.itens();
  const quantidade = estado.carrinho.quantidadeTotal();
  const vazio = itens.length === 0;
  const totais = totaisDoPedido();
  const contagem = `${quantidade} ${quantidade === 1 ? "item" : "itens"}`;

  $("#carrinho-itens").replaceChildren(...itens.map(criarLinhaDoCarrinho));
  $("#carrinho-vazio").hidden = !vazio;
  $("#carrinho-totais").hidden = vazio;
  $("#total-subtotal").textContent = formatarPreco(totais.subtotal);
  $("#total-taxa").textContent = formatarPreco(totais.taxa);
  $("#total-final").textContent = formatarPreco(totais.total);
  $("#nota-retirada").hidden = !querEntrega();
  $("#carrinho-resumo").textContent = `${contagem} · ${formatarPreco(totais.total)}`;
  $("#barra-carrinho").hidden = vazio;
}

function iniciarCarrinho() {
  const painel = $("#carrinho");
  const janela = $("#janela-carrinho");
  const telaLarga = matchMedia("(min-width: 1024px)");

  // O mesmo painel fica ao lado do cardápio ou dentro da janela do celular.
  const posicionar = () => {
    if (telaLarga.matches) {
      if (janela.open) janela.close();
      $("#lateral").append(painel);
    } else {
      janela.append(painel);
    }
  };
  posicionar();
  telaLarga.addEventListener("change", posicionar);

  $("#abrir-carrinho").addEventListener("click", () => {
    $("#carrinho-anuncio").textContent = "";
    janela.showModal();
  });
  janela.addEventListener("close", () => {
    // Se o carrinho esvaziou, o botão que abriu a janela não existe mais.
    if ($("#barra-carrinho").hidden) $("#conteudo").focus({ preventScroll: true });
  });

  $("#carrinho-descartados").hidden = estado.carrinho.descartados === 0;
  mostrarCarrinho();
}

/* Finalização */

const CAMPOS = ["nome", "endereco", "pagamento", "troco"];
let mostrarErros = false;

function validarFormulario() {
  const campos = Object.fromEntries(new FormData($("#form-finalizacao")));
  return validarDados(campos, {
    total: totaisDoPedido().total,
    pagamentos: estado.cardapio.loja.pagamentos,
  });
}

function atualizarFinalizacao() {
  const { dados, erros } = validarFormulario();
  const totais = totaisDoPedido();
  $("#campo-endereco").hidden = !dados.entrega;
  $("#campo-troco").hidden = !dados.pagamento?.aceitaTroco;
  $("#final-subtotal").textContent = formatarPreco(totais.subtotal);
  $("#final-taxa").textContent = formatarPreco(totais.taxa);
  $("#final-total").textContent = formatarPreco(totais.total);

  // Os erros só aparecem depois da primeira tentativa.
  for (const campo of CAMPOS) {
    const texto = (mostrarErros && erros[campo]) || "";
    const aviso = $(`#erro-${campo}`);
    if (aviso.textContent !== texto) aviso.textContent = texto;
    $(`#${campo}`).setAttribute("aria-invalid", String(texto !== ""));
  }
}

function abrirFinalizacao() {
  if (estado.carrinho.quantidadeTotal() === 0) return;
  mostrarErros = false;
  atualizarFinalizacao();
  $("#janela-finalizacao").showModal();
  $("#janela-finalizacao").scrollTop = 0;
}

function iniciarFinalizacao() {
  const form = $("#form-finalizacao");
  $("#opcoes-pagamento").replaceChildren(
    ...estado.cardapio.loja.pagamentos.map(({ id, nome }) =>
      criar(
        "label",
        { classe: "opcao" },
        criar("input", { type: "radio", name: "pagamento", value: id }),
        criar("span", { classe: "opcao__nome", texto: nome }),
      ),
    ),
  );
  $("#nome").maxLength = LIMITE_NOME;
  $("#endereco").maxLength = LIMITE_ENDERECO;
  // Alguns navegadores devolvem os campos preenchidos ao recarregar.
  form.reset();

  $("#ir-finalizacao").addEventListener("click", abrirFinalizacao);
  form.addEventListener("input", () => {
    atualizarFinalizacao();
    mostrarCarrinho();
  });
  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    mostrarErros = true;
    atualizarFinalizacao();
    const { dados, erros, valido } = validarFormulario();
    if (!valido) {
      const primeiro = $(`#${CAMPOS.find((campo) => erros[campo])}`);
      (primeiro.querySelector("input") ?? primeiro).focus();
      return;
    }
    simular(dados);
  });
}

/* Simulação */

// Muda a cada simulação, para ignorar a resposta de uma conversa já fechada.
let conversaAtual = 0;

function criarBalao(autor, texto, classe) {
  return criar(
    "div",
    { classe: `balao ${classe}` },
    criar("p", { classe: "balao__autor", texto: autor }),
    criar("p", { classe: "balao__texto", texto }),
  );
}

async function simular(dados) {
  const { loja } = estado.cardapio;
  const mensagem = montarMensagem({
    nomeLoja: loja.nome,
    itens: estado.carrinho.itens(),
    totais: totaisDoPedido(),
    dados,
  });
  const conversa = ++conversaAtual;
  const espera = criar("p", { classe: "nota", texto: "A loja está respondendo…" });
  const pedido = criarBalao("Você", mensagem, "balao--cliente");
  pedido.lastChild.id = "mensagem-pedido";
  $("#conversa").replaceChildren(pedido, espera);
  $("#aviso-copia").textContent = "";
  $("#ver-resposta").hidden = true;

  $("#janela-finalizacao").close();
  $("#janela-carrinho").close();
  $("#janela-simulacao").showModal();
  $("#janela-simulacao").scrollTop = 0;
  $("#titulo-simulacao").focus({ preventScroll: true });

  const { resposta } = await enviarPedido({ mensagem, loja });
  if (conversa !== conversaAtual) return;
  const balao = criarBalao(loja.nome, resposta, "balao--loja");
  balao.tabIndex = -1;
  espera.replaceWith(balao);
  observarResposta(balao);
}

// Em telas pequenas a resposta chega abaixo da área visível. Rolar sozinho
// esconderia o aviso de simulação, então um botão leva até ela.
let observador = null;

function observarResposta(balao) {
  observador?.disconnect();
  observador = new IntersectionObserver(
    ([entrada]) => {
      $("#ver-resposta").hidden = !balao.isConnected || entrada.intersectionRatio >= 0.9;
    },
    {
      root: $("#janela-simulacao"),
      rootMargin: `0px 0px -${$("#rodape-simulacao").offsetHeight}px 0px`,
      threshold: [0, 0.9],
    },
  );
  observador.observe(balao);
}

async function copiarMensagem() {
  const mensagem = $("#mensagem-pedido");
  let copiou = false;
  try {
    await navigator.clipboard.writeText(mensagem.textContent);
    copiou = true;
  } catch {
    // Sem permissão para copiar: deixa o texto selecionado para a pessoa.
    getSelection().selectAllChildren(mensagem);
  }
  $("#aviso-copia").textContent = copiou
    ? "Mensagem copiada."
    : "Não foi possível copiar. O texto está selecionado: use a opção de copiar do aparelho.";
}

function iniciarSimulacao() {
  $("#copiar-mensagem").addEventListener("click", copiarMensagem);
  $("#ver-resposta").addEventListener("click", () => {
    const balao = $("#conversa").lastChild;
    balao.focus({ preventScroll: true });
    balao.scrollIntoView({ block: "center" });
  });
  $("#outro-pedido").addEventListener("click", () => {
    conversaAtual += 1;
    estado.carrinho.esvaziar();
    $("#form-finalizacao").reset();
    $("#conversa").replaceChildren();
    mostrarCarrinho();
    $("#janela-simulacao").close();
    scrollTo(0, 0);
    $("#conteudo").focus({ preventScroll: true });
  });
}

/* Exemplo */

function preencherExemplo() {
  const { itens, cliente } = estado.cardapio.exemplo;
  const { elements } = $("#form-finalizacao");
  estado.carrinho.esvaziar();
  for (const item of itens) estado.carrinho.adicionar(item);
  for (const [campo, valor] of Object.entries(cliente)) {
    if (elements[campo]) elements[campo].value = valor;
  }
  mostrarCarrinho();
  abrirFinalizacao();
}

function iniciarExemplo() {
  if (!estado.cardapio.exemplo) return;
  const janela = $("#janela-exemplo");
  $("#ver-exemplo").hidden = false;
  $("#ver-exemplo").addEventListener("click", () => {
    if (estado.carrinho.quantidadeTotal() === 0) preencherExemplo();
    else janela.showModal();
  });
  $("#trocar-exemplo").addEventListener("click", () => {
    janela.close();
    preencherExemplo();
  });
}

async function iniciar() {
  iniciarTema();
  try {
    estado.cardapio = await carregarCardapio();
  } catch (erro) {
    console.error(erro);
    $("#carregando").hidden = true;
    $("#erro-cardapio").hidden = false;
    return;
  }
  const { nome } = estado.cardapio.loja;
  document.title = `${nome} · Cardápio digital`;
  $("#nome-loja").textContent = nome;
  mostrarSituacao();
  setInterval(mostrarSituacao, 30_000);
  estado.carrinho = criarCarrinho(estado.cardapio);
  iniciarJanelas();
  iniciarFiltros();
  iniciarProduto();
  iniciarFinalizacao();
  iniciarSimulacao();
  iniciarExemplo();
  iniciarCarrinho();
  mostrarProdutos();
  $("#carregando").hidden = true;
  $("#cardapio").hidden = false;
}

iniciar();
