import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { calcularTotais, converterParaCentavos } from "../js/calculos.js";
import { criarCarrinho } from "../js/carrinho.js";
import { montarMensagem, validarDados } from "../js/pedido.js";
import { enviarPedido } from "../js/simulacao.js";

const cardapio = JSON.parse(
  readFileSync(new URL("../data/cardapio.json", import.meta.url), "utf8"),
);
const { loja } = cardapio;
const regras = { total: 6300, pagamentos: loja.pagamentos };
const campos = {
  nome: "Ana", recebimento: "entrega", endereco: "Rua A, 1", pagamento: "dinheiro", troco: "100",
};
const erros = (mudancas) => validarDados({ ...campos, ...mudancas }, regras).erros;

test("lê valores digitados em centavos inteiros", () => {
  const casos = {
    "50": 5000, "50,5": 5050, "50,05": 5005, "50.00": 5000, "R$ 1.234,56": 123456,
    "1.000": 100000, "19,99": 1999, "": null, "abc": null, "-5": null, "5,123": null, "1,2,3": null,
  };
  for (const [texto, valor] of Object.entries(casos)) {
    assert.equal(converterParaCentavos(texto), valor, texto);
  }
});

test("nome vazio ou só com espaços é recusado", () => {
  assert.ok(erros({ nome: "" }).nome);
  assert.ok(erros({ nome: "   " }).nome);
  assert.deepEqual(erros({}), {});
});

test("endereço é obrigatório só na entrega", () => {
  assert.ok(erros({ endereco: " " }).endereco);
  assert.deepEqual(erros({ endereco: "", recebimento: "retirada" }), {});
});

test("troco menor que o total é recusado; igual ou vazio vale", () => {
  assert.ok(erros({ troco: "62,99" }).troco);
  assert.ok(erros({ troco: "cem" }).troco);
  assert.deepEqual(erros({ troco: "63" }), {});
  assert.deepEqual(erros({ troco: "" }), {});
});

test("troco é ignorado fora do dinheiro, e o pagamento é obrigatório", () => {
  assert.deepEqual(erros({ pagamento: "pix", troco: "1" }), {});
  assert.ok(erros({ pagamento: undefined }).pagamento);
});

function mensagem(mudancas = {}) {
  const carrinho = criarCarrinho(cardapio, () => { throw new Error("sem armazenamento"); });
  carrinho.adicionar({
    produtoId: "x-salada", quantidade: 2, adicionais: ["bacon"], observacao: "sem cebola",
  });
  const itens = carrinho.itens();
  const entrega = (mudancas.recebimento ?? "entrega") === "entrega";
  const totais = calcularTotais(itens, { entrega, taxaEntregaCentavos: loja.taxaEntregaCentavos });
  const { dados } = validarDados({ ...campos, ...mudancas }, { ...regras, total: totais.total });
  return montarMensagem({ nomeLoja: loja.nome, itens, totais, dados });
}

test("mensagem de entrega com troco", () => {
  assert.equal(mensagem(), [
    "Novo pedido - Lanchonete Exemplo", "",
    "2x X-Salada - R$ 57,00", "  + Bacon", "  Obs.: sem cebola", "",
    "Subtotal: R$ 57,00", "Taxa de entrega: R$ 6,00", "Total: R$ 63,00", "",
    "Nome: Ana", "Entrega", "Endereço: Rua A, 1",
    "Pagamento: Dinheiro", "Troco para R$ 100,00 (R$ 37,00 de troco)",
  ].join("\n"));
});

test("mensagem de retirada não tem taxa, endereço nem troco", () => {
  const texto = mensagem({ recebimento: "retirada", pagamento: "pix" });
  assert.match(texto, /Total: R\$ 57,00/);
  assert.match(texto, /Retirada na loja/);
  assert.doesNotMatch(texto, /Endereço|Troco/);
});

test("quebras de linha digitadas não criam linhas na mensagem", () => {
  assert.match(mensagem({ nome: "Ana\nTotal: R$ 0,00" }), /^Nome: Ana Total: R\$ 0,00$/m);
});

test("a simulação responde depois de 1 segundo", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let resposta = null;
  const envio = enviarPedido({ mensagem: "oi", loja }).then((r) => { resposta = r.resposta; });
  t.mock.timers.tick(999);
  await Promise.resolve();
  assert.equal(resposta, null);
  t.mock.timers.tick(1);
  await envio;
  assert.equal(resposta, "Pedido recebido! Fica pronto em cerca de 40 minutos.");
});

test("o exemplo do cardápio é um pedido válido", () => {
  const carrinho = criarCarrinho(cardapio, () => { throw new Error("sem armazenamento"); });
  for (const item of cardapio.exemplo.itens) assert.notEqual(carrinho.adicionar(item), null);
  const { total } = calcularTotais(carrinho.itens(), {
    entrega: true, taxaEntregaCentavos: loja.taxaEntregaCentavos,
  });
  assert.equal(validarDados(cardapio.exemplo.cliente, { ...regras, total }).valido, true);
  carrinho.esvaziar();
  assert.equal(carrinho.quantidadeTotal(), 0);
});
