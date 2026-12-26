// SIMULAÇÃO: nada sai do navegador.
//
// Para um envio real, troque só este arquivo, mantendo a função enviarPedido.
// Ela recebe a mensagem pronta e os dados da loja e devolve a resposta.

export const ESPERA_RESPOSTA = 1000;

// A mensagem chega aqui, mas a simulação não a envia nem a guarda.
export async function enviarPedido({ mensagem, loja }) {
  await new Promise((continuar) => setTimeout(continuar, ESPERA_RESPOSTA));
  return { resposta: loja.respostaSimulada };
}
