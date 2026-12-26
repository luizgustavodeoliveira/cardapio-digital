# Cardápio digital

Demonstração de cardápio digital para lanchonetes e restaurantes. O cliente monta o pedido pelo celular e vê uma **simulação** de como ele chegaria à loja.

**[Testar a demonstração](https://luizgustavodeoliveira.github.io/cardapio-digital/)**

Projeto de portfólio de Luiz Gustavo de Oliveira. A Lanchonete Exemplo, os produtos e os preços são fictícios.

> **O envio pelo WhatsApp não está implementado.** Nenhum pedido é enviado e nenhum dado do pedido sai do navegador. O envio pode ser personalizado para cada negócio: número, formato da mensagem, taxas, horários e formas de pagamento.

## O que dá para fazer

- Ver o cardápio por categoria e buscar pelo nome
- Escolher quantidade, adicionais e observação
- Editar o carrinho, com subtotal, taxa de entrega e total
- Finalizar com entrega ou retirada, forma de pagamento e troco
- Ver a conversa simulada e copiar a mensagem do pedido
- Clicar em **Ver exemplo** para testar com um pedido pronto
- Alternar entre tema claro e escuro

## Abrir no computador

O projeto precisa de um servidor local. Abrir o `index.html` com dois cliques não funciona, porque o navegador bloqueia a leitura do cardápio.

Com Python 3 instalado, rode na pasta do projeto:

```
python3 -m http.server 8000
```

No Windows, use `py -m http.server 8000`. Depois acesse <http://localhost:8000>. Para encerrar, aperte Ctrl+C no terminal.

## Editar o cardápio

Tudo fica em [`data/cardapio.json`](data/cardapio.json), sem mexer no código.

**Preços são em centavos, sem vírgula nem ponto:** `2400` é R$ 24,00 e `450` é R$ 4,50.

| Parte | O que contém |
|---|---|
| `loja` | Nome, taxa de entrega, horários, formas de pagamento e resposta da simulação |
| `categorias` | Categorias, na ordem em que aparecem |
| `adicionais` | Adicionais e seus preços |
| `produtos` | Itens do cardápio |
| `exemplo` | Pedido usado pelo botão "Ver exemplo". Se for apagado, o botão some |

Exemplo de produto:

```json
{
  "id": "x-salada",
  "categoria": "lanches",
  "nome": "X-Salada",
  "descricao": "Hambúrguer de 120 g, queijo, alface e tomate.",
  "precoCentavos": 2400,
  "imagem": "assets/produtos/x-salada.svg",
  "textoAlternativo": "Ilustração de hambúrguer com queijo e alface",
  "adicionais": ["bacon", "ovo"],
  "esgotado": false
}
```

- O `id` não pode se repetir. `categoria` e `adicionais` usam os `id` das outras listas.
- Para marcar um item como esgotado, use `"esgotado": true`.
- Nos horários, `[]` significa fechado. Um dia pode ter mais de um turno, e o turno pode passar da meia-noite:

```json
"sexta": [
  { "abre": "11:00", "fecha": "14:00" },
  { "abre": "18:00", "fecha": "02:00" }
]
```

Se o cardápio não abrir depois de uma edição, aperte F12 e veja a aba **Console**: ela mostra o que corrigir.

### Trocar as imagens

As imagens são meras ilustrações. Para usar as suas:

1. Coloque a foto em `assets/produtos/`. De preferência, use a proporção 4:3 e cerca de 640 × 480 pixels.
2. No `cardapio.json`, mude `imagem` para o caminho da foto e `textoAlternativo` para uma descrição curta.

Fotos em outra proporção são recortadas no centro.

## Como o código está organizado

HTML, CSS e JavaScript puros, sem dependências nem etapa de build.

| Arquivo | Função |
|---|---|
| `js/dados.js` | Leitura e verificação do cardápio, busca e horários |
| `js/calculos.js` | Valores, sempre em centavos inteiros |
| `js/carrinho.js` | Itens do carrinho e gravação no navegador |
| `js/pedido.js` | Validação da finalização e texto da mensagem |
| `js/simulacao.js` | Resposta simulada da loja |
| `js/interface.js` | Tudo que aparece na tela |

Para implementar um envio real, o ponto de partida é a função `enviarPedido`, em `js/simulacao.js`. Os avisos de demonstração ficam no `index.html` e também precisam ser revistos.

## Privacidade

O navegador guarda só o carrinho, com as observações dos itens, e o tema escolhido. Nome, endereço e forma de pagamento não são salvos. Não há cookies nem analytics.

## Testes

Com Node.js 22.7 ou mais recente:

```
node --test tests/*.test.mjs
```

## Créditos

Fonte [Inter](https://github.com/rsms/inter), sob a licença SIL Open Font License 1.1, incluída em `assets/fonts/LICENCA-INTER.txt`. As ilustrações foram criadas para este projeto.
