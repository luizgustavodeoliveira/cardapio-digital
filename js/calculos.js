// Cálculos de dinheiro. Todos os valores são centavos inteiros;
// a conversão para reais acontece só aqui, na hora de exibir.

const formatoReal = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatarPreco(centavos) {
  return formatoReal.format(centavos / 100);
}

// Os adicionais valem para cada unidade: 2 lanches com bacon levam 2 bacons.
export function calcularItem({ produto, adicionais = [], quantidade }) {
  const unitario = adicionais.reduce(
    (soma, adicional) => soma + adicional.precoCentavos,
    produto.precoCentavos,
  );
  return unitario * quantidade;
}

// A taxa só entra quando há itens e o pedido é para entrega.
export function calcularTotais(itens, { entrega, taxaEntregaCentavos }) {
  const subtotal = itens.reduce((soma, item) => soma + calcularItem(item), 0);
  const taxa = entrega && itens.length > 0 ? taxaEntregaCentavos : 0;
  return { subtotal, taxa, total: subtotal + taxa };
}

// Lê um valor digitado ("50", "50,5", "R$ 1.234,50") sem passar por decimais.
// Devolve null se não for um valor em dinheiro.
export function converterParaCentavos(texto) {
  const limpo = texto.replace(/^\s*R\$/i, "").replace(/\s/g, "");
  const partes = /^(\d{1,3}(?:\.\d{3})+|\d{1,6})(?:[.,](\d{1,2}))?$/.exec(limpo);
  if (!partes) return null;
  const [, reais, centavos = ""] = partes;
  return Number(reais.replaceAll(".", "")) * 100 + Number(centavos.padEnd(2, "0"));
}
