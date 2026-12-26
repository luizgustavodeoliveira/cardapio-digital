import assert from "node:assert/strict";
import { test } from "node:test";
import { calcularItem, calcularTotais } from "../js/calculos.js";

const produto = { precoCentavos: 2400 };
const bacon = { precoCentavos: 450 };
const ovo = { precoCentavos: 250 };
const taxaEntregaCentavos = 600;

test("adicionais são multiplicados pela quantidade", () => {
  assert.equal(calcularItem({ produto, adicionais: [bacon, ovo], quantidade: 3 }), 9300);
  assert.equal(calcularItem({ produto, quantidade: 2 }), 4800);
});

test("centavos não perdem precisão", () => {
  // Em reais, 0.1 + 0.2 daria 0.30000000000000004.
  const itens = [10, 20].map((precoCentavos) => ({ produto: { precoCentavos }, quantidade: 1 }));
  assert.equal(calcularTotais(itens, { entrega: false, taxaEntregaCentavos }).total, 30);
  assert.equal(calcularItem({ produto: { precoCentavos: 1999 }, quantidade: 99 }), 197901);
});

test("a taxa entra só na entrega", () => {
  const itens = [{ produto, adicionais: [bacon], quantidade: 2 }];
  assert.deepEqual(calcularTotais(itens, { entrega: true, taxaEntregaCentavos }), {
    subtotal: 5700, taxa: 600, total: 6300,
  });
  assert.deepEqual(calcularTotais(itens, { entrega: false, taxaEntregaCentavos }), {
    subtotal: 5700, taxa: 0, total: 5700,
  });
});

test("carrinho vazio não cobra nada, nem a taxa", () => {
  assert.deepEqual(calcularTotais([], { entrega: true, taxaEntregaCentavos }), {
    subtotal: 0, taxa: 0, total: 0,
  });
});
