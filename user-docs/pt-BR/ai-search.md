---
title: Busca e respostas com IA
description: Como a busca do site funciona — um índice gerado com todas as páginas, a consulta rodando no seu navegador e quando uma resposta é gerada.
---

Aperte `Ctrl+K` — ou `Cmd+K` no macOS — em qualquer página do site para abrir a busca. A mesma caixa
abre pelo atalho na barra de navegação e pelo campo no topo da documentação.

## O que entra no índice

O build lê todas as páginas da documentação e as principais páginas do site e corta cada uma em
seções, uma por título.

- O índice carrega o texto de cada seção, não a página inteira.
- Ele é gerado no build: uma página nova aparece na busca depois do próximo deploy.
- Nada das suas conversas, dos seus arquivos ou do app entra no índice.

## Como uma busca roda

Digitar já começa pelo catálogo — títulos, resumos e nomes de seção — e o ranking é refinado assim
que o índice chega.

1. Títulos e resumos casam na hora, inclusive sem rede.
2. O índice baixa em segundo plano, uma vez por sessão.
3. Os vetores das seções são comparados com o vetor da consulta no seu navegador.
4. As duas listas são fundidas, melhor resultado primeiro.

## Fazendo uma pergunta

`Ctrl+Enter`, ou o botão no rodapé da busca, transforma a consulta em pergunta. A resposta aparece
conforme é escrita, com as fontes numeradas no fim.

O modelo lê as seções encontradas pela busca e escreve no máximo algumas frases, no idioma da página.
Cada frase que usa uma seção termina com o número dela, como `[2]`, e o número é um link para a
seção.

## O que sai do seu navegador

Nada enquanto você busca: a consulta não sai do navegador. Quando você pede uma resposta, a pergunta
e trechos da documentação pública vão para o provedor de modelo configurado para este site. O pedido
não leva conta nem cookie — o provedor continua vendo a conexão, como veria em qualquer requisição a
um serviço na internet.

## Limites

- As respostas saem apenas da documentação pública; o modelo é instruído a não inventar.
- Pergunta que as páginas não respondem devolve páginas sugeridas em vez de uma resposta.
- O número de respostas é limitado por pessoa e por janela, para o recurso continuar gratuito.
- Quando não há provedor configurado, o botão de resposta simplesmente não aparece.

## Quando a resposta está errada

A página citada é a fonte da verdade. A resposta é um atalho para a seção certa, não um substituto —
a documentação é versionada junto com o site e é o que o app segue.

Próximo: [Solução de problemas](/docs/troubleshooting).
