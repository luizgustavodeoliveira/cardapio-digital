import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { formatarPreco } from "../js/calculos.js";
import { filtrarProdutos, situacaoDaLoja, verificarCardapio } from "../js/dados.js";

const raiz = new URL("../", import.meta.url);
const cardapio = JSON.parse(readFileSync(new URL("data/cardapio.json", raiz), "utf8"));
const nomes = (opcoes) => filtrarProdutos(cardapio.produtos, opcoes).map((p) => p.nome);
// 2026-12-22 é uma terça-feira. São Paulo está em UTC-3.
const situacao = (iso, loja = cardapio.loja) => situacaoDaLoja(loja, new Date(iso));

test("o cardápio é válido, tem 12 produtos e um esgotado", () => {
  assert.deepEqual(verificarCardapio(cardapio), []);
  assert.equal(cardapio.produtos.length, 12);
  assert.equal(cardapio.produtos.filter((p) => p.esgotado).length, 1);
});

test("todo produto tem imagem existente e texto alternativo", () => {
  for (const produto of cardapio.produtos) {
    assert.ok(existsSync(new URL(produto.imagem, raiz)), produto.imagem);
    assert.ok(produto.textoAlternativo, produto.nome);
  }
});

test("a verificação aponta preço quebrado, categoria e adicional inexistentes", () => {
  const ruim = structuredClone(cardapio);
  ruim.produtos[0].precoCentavos = 21.5;
  ruim.produtos[1].categoria = "pizzas";
  ruim.produtos[2].adicionais = ["abacaxi"];
  assert.equal(verificarCardapio(ruim).length, 3);
});

test("a busca ignora acentos, maiúsculas e espaços nas pontas", () => {
  assert.deepEqual(nomes({ busca: "  AGUA " }), ["Água mineral"]);
  assert.deepEqual(nomes({ busca: "anéis" }), ["Anéis de cebola"]);
  assert.deepEqual(nomes({ busca: "sushi" }), []);
  assert.equal(nomes({}).length, 12);
});

test("a busca combina com a categoria", () => {
  assert.equal(nomes({ categoria: "bebidas" }).length, 3);
  assert.deepEqual(nomes({ busca: "x-", categoria: "bebidas" }), []);
});

test("preço em reais", () => {
  assert.equal(formatarPreco(2790).replace(/\s/g, " "), "R$ 27,90");
  assert.equal(formatarPreco(5).replace(/\s/g, " "), "R$ 0,05");
  assert.equal(formatarPreco(123456).replace(/\s/g, " "), "R$ 1.234,56");
});

test("abre e fecha no minuto certo, no fuso de São Paulo", () => {
  assert.deepEqual(situacao("2026-12-22T20:59:00Z"), { aberta: false, detalhe: "abre hoje às 18h" });
  assert.deepEqual(situacao("2026-12-22T21:00:00Z"), { aberta: true, detalhe: "até 23h" });
  assert.equal(situacao("2026-12-23T01:59:00Z").aberta, true);
  assert.deepEqual(situacao("2026-12-23T02:00:00Z"), { aberta: false, detalhe: "abre amanhã às 18h" });
});

test("depois do expediente de domingo, pula a segunda", () => {
  assert.deepEqual(situacao("2026-12-21T02:30:00Z"), { aberta: false, detalhe: "abre terça às 18h" });
});

test("turno que passa da meia-noite e loja sem horários", () => {
  const loja = structuredClone(cardapio.loja);
  loja.horarios.terca = [{ abre: "18:00", fecha: "02:30" }];
  assert.deepEqual(situacao("2026-12-23T05:00:00Z", loja), { aberta: true, detalhe: "até 2h30" });
  assert.equal(situacao("2026-12-23T05:30:00Z", loja).aberta, false);
  for (const dia of Object.keys(loja.horarios)) loja.horarios[dia] = [];
  assert.deepEqual(situacao("2026-12-23T05:00:00Z", loja), { aberta: false, detalhe: "" });
});
