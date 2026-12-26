import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { criarCarrinho } from "../js/carrinho.js";

const cardapio = JSON.parse(
  readFileSync(new URL("../data/cardapio.json", import.meta.url), "utf8"),
);
const memoria = (dados = {}) => ({
  dados,
  getItem: (chave) => dados[chave] ?? null,
  setItem: (chave, valor) => { dados[chave] = valor; },
});
const CHAVE = "cardapio-digital:carrinho";
const novo = (armazenamento = memoria()) => criarCarrinho(cardapio, () => armazenamento);
const salada = { produtoId: "x-salada", quantidade: 1, adicionais: ["bacon"], observacao: "" };

test("produto esgotado ou inexistente não entra", () => {
  const carrinho = novo();
  assert.equal(carrinho.adicionar({ ...salada, produtoId: "pudim" }), null);
  assert.equal(carrinho.adicionar({ ...salada, produtoId: "sushi" }), null);
  assert.deepEqual(carrinho.itens(), []);
});

test("itens iguais viram uma linha; diferentes ficam separados", () => {
  const carrinho = novo();
  carrinho.adicionar({ ...salada, adicionais: ["ovo", "bacon"] });
  carrinho.adicionar({ ...salada, adicionais: ["bacon", "ovo"], quantidade: 2 });
  carrinho.adicionar({ ...salada, observacao: "sem cebola" });
  assert.deepEqual(carrinho.itens().map((i) => i.quantidade), [3, 1]);
  assert.equal(carrinho.quantidadeTotal(), 4);
});

test("editar troca os dados e junta com uma linha igual", () => {
  const carrinho = novo();
  const primeiro = carrinho.adicionar(salada);
  const segundo = carrinho.adicionar({ ...salada, adicionais: [] });
  assert.equal(carrinho.atualizar(segundo, { quantidade: 4 }), segundo);
  assert.equal(carrinho.atualizar(segundo, { adicionais: ["bacon"] }), primeiro);
  assert.deepEqual(carrinho.itens().map((i) => i.quantidade), [5]);
  carrinho.remover(primeiro);
  assert.equal(carrinho.quantidadeTotal(), 0);
});

test("quantidade inválida é recusada e o máximo é 99", () => {
  const carrinho = novo();
  const id = carrinho.adicionar(salada);
  for (const quantidade of [0, -1, 1.5, "2"]) {
    assert.equal(carrinho.atualizar(id, { quantidade }), null);
  }
  carrinho.atualizar(id, { quantidade: 500 });
  assert.equal(carrinho.quantidadeTotal(), 99);
});

test("observação fica em uma linha, com até 140 caracteres e sem alterar o HTML", () => {
  const carrinho = novo();
  carrinho.adicionar({ ...salada, observacao: " <b>teste</b>\n ok " });
  carrinho.adicionar({ ...salada, observacao: "a".repeat(200) });
  assert.equal(carrinho.itens()[0].observacao, "<b>teste</b> ok");
  assert.equal(carrinho.itens()[1].observacao.length, 140);
});

test("adicional que não pertence ao produto é ignorado", () => {
  const carrinho = novo();
  carrinho.adicionar({ ...salada, adicionais: ["calda", "bacon"] });
  assert.deepEqual(carrinho.itens()[0].adicionais.map((a) => a.id), ["bacon"]);
});

test("o carrinho continua após recarregar e não guarda preços", () => {
  const armazenamento = memoria();
  novo(armazenamento).adicionar({ ...salada, quantidade: 2, observacao: "sem cebola" });
  const [item] = novo(armazenamento).itens();
  assert.equal(item.quantidade, 2);
  assert.equal(item.observacao, "sem cebola");
  assert.equal(item.adicionais[0].nome, "Bacon");
  assert.doesNotMatch(armazenamento.dados[CHAVE], /preco/i);
});

test("ao recarregar, descarta o que esgotou ou é inválido", () => {
  const salvos = [salada, { ...salada, produtoId: "pudim" }, null, { quantidade: 1 }];
  const carrinho = novo(memoria({ [CHAVE]: JSON.stringify(salvos) }));
  assert.equal(carrinho.itens().length, 1);
  assert.equal(carrinho.descartados, 3);
});

test("funciona com armazenamento corrompido ou bloqueado", () => {
  assert.equal(novo(memoria({ [CHAVE]: "{quebrado" })).quantidadeTotal(), 0);
  const bloqueado = criarCarrinho(cardapio, () => { throw new Error("bloqueado"); });
  bloqueado.adicionar(salada);
  assert.equal(bloqueado.quantidadeTotal(), 1);
});
