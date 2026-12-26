// Itens do pedido e gravação no navegador.
// Só guarda ids, quantidades e observações: os preços vêm sempre do cardápio
// atual, e dados pessoais nunca passam por aqui.

const CHAVE = "cardapio-digital:carrinho";
export const QUANTIDADE_MAXIMA = 99;
export const LIMITE_OBSERVACAO = 140;

// O armazenamento é lido por função porque só acessar localStorage já pode
// gerar erro em alguns navegadores.
export function criarCarrinho(cardapio, obterArmazenamento = () => localStorage) {
  const produtos = new Map(cardapio.produtos.map((p) => [p.id, p]));
  const adicionais = new Map(cardapio.adicionais.map((a) => [a.id, a]));
  let proximoId = 1;
  let itens = [];
  let descartados = 0;

  // Devolve o item limpo, ou null se ele não puder ser pedido.
  function preparar({ produtoId, quantidade, adicionais: escolhidos, observacao } = {}) {
    const produto = produtos.get(produtoId);
    if (!produto || produto.esgotado) return null;
    if (!Number.isInteger(quantidade) || quantidade < 1) return null;
    const ids = Array.isArray(escolhidos) ? escolhidos : [];
    return {
      produtoId,
      quantidade: Math.min(quantidade, QUANTIDADE_MAXIMA),
      // Segue a ordem do cardápio, para comparar itens iguais.
      adicionais: produto.adicionais.filter((id) => ids.includes(id)),
      observacao: String(observacao ?? "").replace(/\s+/g, " ").trim().slice(0, LIMITE_OBSERVACAO),
    };
  }

  const iguais = (a, b) =>
    a.produtoId === b.produtoId &&
    a.observacao === b.observacao &&
    a.adicionais.join() === b.adicionais.join();

  // Junta itens iguais em uma linha só. Devolve o id da linha que ficou.
  function juntar(item) {
    const existente = itens.find((outro) => outro.id !== item.id && iguais(outro, item));
    if (!existente) return item.id;
    existente.quantidade = Math.min(existente.quantidade + item.quantidade, QUANTIDADE_MAXIMA);
    itens = itens.filter((outro) => outro !== item);
    return existente.id;
  }

  function incluir(dados) {
    const preparado = preparar(dados);
    if (!preparado) return null;
    const item = { id: proximoId++, ...preparado };
    itens.push(item);
    return juntar(item);
  }

  function salvar() {
    try {
      obterArmazenamento().setItem(CHAVE, JSON.stringify(itens.map(({ id, ...item }) => item)));
    } catch {
      // Sem armazenamento, o carrinho vale até a página ser fechada.
    }
  }

  function restaurar() {
    try {
      const salvos = JSON.parse(obterArmazenamento().getItem(CHAVE) ?? "[]");
      if (!Array.isArray(salvos)) return;
      for (const salvo of salvos) {
        if (incluir(salvo ?? undefined) === null) descartados += 1;
      }
    } catch {
      // Conteúdo ilegível: segue com o que foi possível ler.
    }
  }

  restaurar();

  return {
    // Itens que saíram do cardápio ou esgotaram desde a última visita.
    descartados,

    itens: () =>
      itens.map((item) => ({
        id: item.id,
        produto: produtos.get(item.produtoId),
        adicionais: item.adicionais.map((id) => adicionais.get(id)),
        quantidade: item.quantidade,
        observacao: item.observacao,
      })),

    quantidadeTotal: () => itens.reduce((soma, item) => soma + item.quantidade, 0),

    // Devolve o id da linha, ou null se o produto não puder ser pedido.
    adicionar(dados) {
      const id = incluir(dados);
      if (id !== null) salvar();
      return id;
    },

    // Troca quantidade, adicionais ou observação de uma linha existente.
    atualizar(id, mudancas) {
      const item = itens.find((outro) => outro.id === id);
      const preparado = item && preparar({ ...item, ...mudancas });
      if (!preparado) return null;
      Object.assign(item, preparado);
      const idFinal = juntar(item);
      salvar();
      return idFinal;
    },

    remover(id) {
      itens = itens.filter((item) => item.id !== id);
      salvar();
    },

    esvaziar() {
      itens = [];
      salvar();
    },
  };
}
