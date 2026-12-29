---
title: Conta e login único
description: Entre com Google, Microsoft, GitHub ou o provedor da sua organização, veja plano, licença e dispositivos, e baixe builds de teste.
---

O site do Zylara tem duas áreas privadas: a conta do site e o console ZylaraAI. A documentação, a
página de download e a landing continuam abertas para todo mundo — sem e-mail, sem cookie e sem muro.

## Como a entrada funciona

Para a conta do site, o Zylara não cria senha e não guarda cadastro. O site delega toda a autenticação
a um provedor de identidade e mantém apenas um cookie de sessão no seu navegador.

1. Você escolhe um provedor na página de entrada.
2. O provedor autentica você e devolve o e-mail verificado.
3. O site grava um cookie de sessão criptografado neste navegador.
4. A página de conta lê esse cookie; nada sobre você fica guardado do nosso lado.

O e-mail devolvido pelo provedor é o que liga a sessão ao seu plano. Se o plano foi comprado com
outro endereço, a página de conta não mostra licença: é a mesma pessoa, mas não a mesma identidade.

## Provedores

| Provedor | Do que precisa |
| --- | --- |
| Google | `AUTH_GOOGLE_ID` e `AUTH_GOOGLE_SECRET` na instalação. |
| GitHub | `AUTH_GITHUB_ID` e `AUTH_GITHUB_SECRET` na instalação. |
| Microsoft | `AUTH_MICROSOFT_ENTRA_ID`, `AUTH_MICROSOFT_ENTRA_SECRET` e o id do tenant. |
| Seu IdP | `AUTH_SSO_ISSUER`, `AUTH_SSO_CLIENT_ID` e `AUTH_SSO_CLIENT_SECRET`. |

Um provedor só vira botão quando as duas metades estão configuradas. Quando nenhum provedor está
configurado, a página de entrada oferece a conta ZylaraAI (Google ou e-mail e senha); se nem o
console ZylaraAI estiver disponível, ela explica o que falta em vez de mostrar um botão que não
funcionaria.

## O que a página de conta mostra

- **Perfil**: o nome, o e-mail e o provedor que vieram do provedor de identidade.
- **Plano e licença**: nome do plano, situação, assentos e data de renovação.
- **Dispositivos**: máquinas que entraram com esta conta, conforme o app informa.
- **Builds de teste**: pré-releases disponíveis para esta conta, com o tamanho de cada arquivo.

Esses dados vêm do serviço de conta, não do cookie. Quando o serviço não está configurado nesta
instalação, a página avisa — nunca preenche o espaço com dado de exemplo.

## Conta ZylaraAI e console

O provedor ZylaraAI tem uma conta própria, separada do SSO do site acima. Ela é gerenciada pelo
serviço `zylara-api` e a entrada é com Google ou com e-mail e senha.

- **Console**: `/profile`, `/billing`, `/team`, `/api-keys`, `/usage` e `/analytics` mostram perfil, créditos, pacotes, portal de cobrança, gestão de time, API keys, histórico de uso e análise detalhada de uso por período, modelo, provedor e API key do provedor ZylaraAI.
- **Perfil**: em `/profile` (ou pelo menu que abre ao clicar no avatar do cabeçalho) você altera o nome, troca ou define a senha, altera o e-mail quando a conta tem senha, encerra sessões ativas e exclui a conta. A foto de perfil ainda não pode ser alterada; o avatar usa as iniciais do nome ou do e-mail.
- **Verificação adicional**: mudar senha, alterar e-mail e excluir a conta pedem a senha atual; contas só Google recebem um código de 6 dígitos no e-mail. A exclusão é permanente, revoga API keys e sessões e remove o acesso.
- **Créditos**: 1.000 créditos cobrem US$ 0,93 de uso do modelo pelo preço de tabela da API (1 crédito = US$ 0,00093 de custo). Compre pacotes avulsos (US$ 10 → 8.000 créditos; US$ 25 → 20.500; US$ 50 → 41.500; US$ 100 → 83.000), planos mensais ou planos anuais com a mesma cota mensal pelo Stripe Checkout. Planos anuais pagam 12 meses de uma vez com 10% de desconto (US$ 108, US$ 270, US$ 540 ou US$ 1.080 por ano) e continuam creditando a cota mês a mês; os créditos não expiram.
- **Plano Business**: US$ 149/mês (ou US$ 1.608/ano, equivalente a US$ 134/mês) dá 120.000 créditos por mês compartilhados por até 10 pessoas. O owner adiciona contas existentes e verificadas em `/team`, define o limite mensal de créditos de cada membro e escolhe quais modelos o time pode usar. Membros ativos usam o pool compartilhado com as próprias API keys; o acesso dos membros exige a assinatura Business ativa, enquanto os créditos já concedidos ficam com o owner. No Business anual, os 120.000 créditos por mês também entram mês a mês.
- **API keys**: a chave `zyl_sk_…` completa aparece só na criação ou ao rotacionar o segredo. Escolha a validade ao criar ou editar (10, 20, 30, 60, 90, 180 ou 365 dias, uma data personalizada ou nunca); sem escolha, a validade padrão é de 365 dias. Chaves expiradas deixam de autenticar e não podem ser reativadas, chaves desativadas aparecem como desativadas, e chaves ativas podem ser renomeadas, ter a validade alterada ou ter o segredo rotacionado (o que invalida o segredo anterior imediatamente). Dá para criar no console ou direto em **Configurações → ZylaraAI** no app.
- **Sessão**: o console usa um cookie de sessão HttpOnly no domínio da API ZylaraAI; sair no console ou no app revoga essa sessão de forma independente do SSO do site.

O console ZylaraAI precisa que o site esteja configurado com `ZYLARA_API_URL`. Quando não está, as
páginas do console explicam o que falta em vez de mostrar dados de exemplo.

## Sessões

Uma sessão do site dura até 30 dias e é renovada enquanto você usa o site. Sair apaga o cookie somente neste
navegador: outros navegadores e dispositivos mantêm as próprias sessões até expirarem.

## Builds de teste

Builds de teste são pré-releases assinadas com as mesmas chaves da versão estável. São para quem
reporta defeitos antes de um lançamento, e ficam na página de conta. Cada download passa por uma
rota que confere a sessão antes de entregar o arquivo.

## Se a entrada falhar

- **O provedor recusou a entrada**: talvez a sua organização restrinja quem pode entrar; fale com o
  administrador da identidade.
- **O e-mail já está ligado a outro provedor**: entre de novo com o provedor que você usou primeiro.
- **A sessão expirou**: as páginas protegidas mandam você de volta para a entrada com o destino
  preservado.

Próximo: [Busca e respostas com IA](/docs/ai-search).
