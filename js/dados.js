// Leitura do cardápio, busca e horário de funcionamento.
// Este arquivo não mexe na página, por isso pode ser testado fora do navegador.

const DIAS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const NOMES_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const DIAS_INTL = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MINUTOS_DIA = 24 * 60;

export async function carregarCardapio() {
  const resposta = await fetch(new URL("../data/cardapio.json", import.meta.url));
  if (!resposta.ok) {
    throw new Error(`Não foi possível ler data/cardapio.json (erro ${resposta.status}).`);
  }
  const cardapio = await resposta.json();
  const problemas = verificarCardapio(cardapio);
  if (problemas.length > 0) {
    throw new Error(`Revise data/cardapio.json:\n- ${problemas.join("\n- ")}`);
  }
  return cardapio;
}

// Aponta os erros mais comuns de quem edita o JSON à mão.
export function verificarCardapio({ loja, categorias, adicionais, produtos, exemplo }) {
  const problemas = [];
  const ids = (lista) => new Set(lista.map((item) => item.id));
  const precoValido = (valor) => Number.isInteger(valor) && valor >= 0;
  const idsCategorias = ids(categorias);
  const idsAdicionais = ids(adicionais);

  if (!precoValido(loja.taxaEntregaCentavos)) {
    problemas.push("a taxa de entrega deve ser um número inteiro de centavos");
  }
  if (!Array.isArray(loja.pagamentos) || loja.pagamentos.length === 0) {
    problemas.push("informe pelo menos uma forma de pagamento");
  }
  for (const dia of DIAS) {
    const turnos = loja.horarios[dia];
    const valido =
      Array.isArray(turnos) &&
      turnos.every((t) => horaValida(t.abre) && horaValida(t.fecha));
    if (!valido) problemas.push(`o horário de "${dia}" deve usar o formato 18:00`);
  }
  for (const item of [...adicionais, ...produtos]) {
    if (!precoValido(item.precoCentavos)) {
      problemas.push(`o preço de "${item.nome}" deve ser um número inteiro de centavos`);
    }
  }
  if (ids(produtos).size !== produtos.length) {
    problemas.push("há produtos com o mesmo id");
  }
  for (const produto of produtos) {
    if (!idsCategorias.has(produto.categoria)) {
      problemas.push(`a categoria de "${produto.nome}" não existe`);
    }
    for (const id of produto.adicionais) {
      if (!idsAdicionais.has(id)) {
        problemas.push(`o adicional "${id}" de "${produto.nome}" não existe`);
      }
    }
  }
  // O exemplo é opcional: sem ele, o botão "Ver exemplo" não aparece.
  for (const { produtoId } of exemplo?.itens ?? []) {
    if (!ids(produtos).has(produtoId)) {
      problemas.push(`o produto "${produtoId}" do exemplo não existe`);
    }
  }
  return problemas;
}

// "Pão" e "pao" devem encontrar o mesmo produto.
export function normalizarTexto(texto) {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function filtrarProdutos(produtos, { busca = "", categoria = null } = {}) {
  const termo = normalizarTexto(busca);
  return produtos.filter(
    (produto) =>
      (categoria === null || produto.categoria === categoria) &&
      normalizarTexto(produto.nome).includes(termo),
  );
}

function horaValida(hora) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}

function emMinutos(hora) {
  const [horas, minutos] = hora.split(":").map(Number);
  return horas * 60 + minutos;
}

function horaFalada(hora) {
  const [horas, minutos] = hora.split(":");
  return `${Number(horas)}h${minutos === "00" ? "" : minutos}`;
}

// Dia da semana e minutos desde a meia-noite no fuso da loja,
// seja qual for o fuso do aparelho do cliente.
function momentoNoFuso(data, fusoHorario) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: fusoHorario,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const valor = (tipo) => partes.find((parte) => parte.type === tipo).value;
  return {
    dia: DIAS_INTL.indexOf(valor("weekday")),
    minutos: Number(valor("hour")) * 60 + Number(valor("minute")),
  };
}

// Aceita turnos que passam da meia-noite, como 18:00 às 02:00.
export function situacaoDaLoja({ horarios, fusoHorario }, data = new Date()) {
  const { dia, minutos } = momentoNoFuso(data, fusoHorario);

  for (const diasAtras of [0, 1]) {
    const turnos = horarios[DIAS[(dia - diasAtras + 7) % 7]];
    const agora = minutos + diasAtras * MINUTOS_DIA;
    for (const turno of turnos) {
      const abre = emMinutos(turno.abre);
      let fecha = emMinutos(turno.fecha);
      if (fecha <= abre) fecha += MINUTOS_DIA;
      if (agora >= abre && agora < fecha) {
        return { aberta: true, detalhe: `até ${horaFalada(turno.fecha)}` };
      }
    }
  }

  for (let adiante = 0; adiante <= 7; adiante += 1) {
    const indice = (dia + adiante) % 7;
    const proximo = horarios[DIAS[indice]]
      .filter((turno) => adiante > 0 || emMinutos(turno.abre) > minutos)
      .sort((a, b) => emMinutos(a.abre) - emMinutos(b.abre))[0];
    if (proximo) {
      const quando =
        adiante === 0 ? "hoje" : adiante === 1 ? "amanhã" : NOMES_DIAS[indice];
      return { aberta: false, detalhe: `abre ${quando} às ${horaFalada(proximo.abre)}` };
    }
  }
  return { aberta: false, detalhe: "" };
}
