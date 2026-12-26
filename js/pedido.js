// Validação da finalização e texto da mensagem.
// Fica fora da simulação para o envio real poder usar o mesmo pedido.

import { calcularItem, converterParaCentavos, formatarPreco } from "./calculos.js";

export const LIMITE_NOME = 80;
export const LIMITE_ENDERECO = 200;

// Uma linha só: o texto digitado não consegue criar linhas falsas na mensagem.
const limpar = (texto, limite) =>
  String(texto ?? "").replace(/\s+/g, " ").trim().slice(0, limite);

// Recebe os textos do formulário e devolve os dados prontos e os erros por campo.
export function validarDados(campos, { total, pagamentos }) {
  const erros = {};
  const entrega = campos.recebimento === "entrega";
  const pagamento = pagamentos.find((opcao) => opcao.id === campos.pagamento) ?? null;
  const dados = {
    nome: limpar(campos.nome, LIMITE_NOME),
    entrega,
    endereco: entrega ? limpar(campos.endereco, LIMITE_ENDERECO) : "",
    pagamento,
    trocoPara: null,
  };

  if (!dados.nome) erros.nome = "Digite seu nome.";
  if (entrega && !dados.endereco) erros.endereco = "Digite o endereço de entrega.";
  if (!pagamento) erros.pagamento = "Escolha a forma de pagamento.";

  const troco = limpar(campos.troco);
  if (pagamento?.aceitaTroco && troco) {
    dados.trocoPara = converterParaCentavos(troco);
    if (dados.trocoPara === null) {
      erros.troco = "Digite um valor válido, como 50 ou 50,00.";
    } else if (dados.trocoPara < total) {
      erros.troco = `O valor precisa ser de pelo menos ${formatarPreco(total)}.`;
    }
  }
  return { dados, erros, valido: Object.keys(erros).length === 0 };
}

export function montarMensagem({ nomeLoja, itens, totais, dados }) {
  const linhas = [`Novo pedido - ${nomeLoja}`, ""];
  for (const item of itens) {
    linhas.push(
      `${item.quantidade}x ${item.produto.nome} - ${formatarPreco(calcularItem(item))}`,
      ...item.adicionais.map((adicional) => `  + ${adicional.nome}`),
    );
    if (item.observacao) linhas.push(`  Obs.: ${item.observacao}`);
  }
  linhas.push(
    "",
    `Subtotal: ${formatarPreco(totais.subtotal)}`,
    `Taxa de entrega: ${formatarPreco(totais.taxa)}`,
    `Total: ${formatarPreco(totais.total)}`,
    "",
    `Nome: ${dados.nome}`,
    dados.entrega ? "Entrega" : "Retirada na loja",
  );
  if (dados.entrega) linhas.push(`Endereço: ${dados.endereco}`);
  linhas.push(`Pagamento: ${dados.pagamento.nome}`);
  if (dados.pagamento.aceitaTroco) {
    linhas.push(
      dados.trocoPara === null || dados.trocoPara === totais.total
        ? "Troco: não precisa"
        : `Troco para ${formatarPreco(dados.trocoPara)} (${formatarPreco(dados.trocoPara - totais.total)} de troco)`,
    );
  }
  // O formato de moeda usa espaços especiais, que atrapalham ao colar o texto.
  return linhas.join("\n").replace(/\u00a0/g, " ");
}
