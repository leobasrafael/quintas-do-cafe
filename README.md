# Quintas do Café — App de estoque e reposição (PWA)

App instalável no celular para a operação da Quintas do Café: estoque de insumos, listas de reposição/compra
delegadas a colaboradores, check-in/check-out com GPS nos clientes e chamados de emergência.

Construído com **[Simple-DS](https://github.com/leobasrafael/simple-ds)** (componentes React), Vite, React Router e Supabase.

## Papéis

| Papel | O que faz |
|---|---|
| **Administrador** | Cadastra insumos (kg, g, l, ml, un) e controla o estoque (entrada, saída, inventário, histórico); cadastra clientes com localização e insumos padrão; cria usuários (inclusive outros administradores); registra chamados de emergência; monta listas e delega a colaboradores; acompanha faltas, chamados e visitas em tempo real. |
| **Colaborador** | Recebe as listas, faz o checklist (OK / Não encontrei, ajusta quantidade entregue), avisa o que não encontrou, faz check-in e check-out no cliente com geolocalização, resolve chamados delegados. |

Cada perfil abre numa tela inicial própria. Administradores, colaboradores e clientes ficam numa só tela, **Usuários**,
com filtro por perfil; o cliente é um cadastro (endereço, localização, insumos padrão) com acesso ao app opcional.
O admin também registra chamados em nome do cliente em **Chamados → Novo chamado**. No banco, o colaborador usa o papel interno `repositor`.

No celular o menu é uma barra flutuante no rodapé com botão **+** de atalhos, e os formulários abrem em bottom sheet;
no computador o menu fica no topo e os formulários abrem em painel lateral.

## Demonstração

`npm run build:demo` gera em `dist-demo/` o app com dados de exemplo em memória (sem Supabase), abrindo em
`index.html#admin`, `#colaborador` ou `#cliente`. É o que alimenta o artefato de visualização por perfil.

Regras de estoque: item marcado **OK** numa lista de **reposição** gera saída do estoque (registrada para o cliente);
numa lista de **compra** gera entrada. Desfazer o item desfaz a movimentação.

## Primeiro acesso

Enquanto não existe nenhum administrador, a tela de login vira **"Criar administrador"**: o primeiro usuário criado ali é o admin.
Depois disso, novos usuários só são criados pelo admin em **Usuários**.

## Deploy na Vercel

1. Na Vercel: **Add New → Project → Import** `leobasrafael/quintas-do-cafe`.
2. Framework: Vite (detectado). Não precisa de variáveis de ambiente: o app já aponta para o Supabase do projeto
   (opcionalmente defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`, veja `.env.example`).
3. Depois do deploy, no Supabase em **Authentication → URL Configuration**, coloque a URL da Vercel em *Site URL*
   (usado no link de "Esqueci minha senha").

Para instalar no celular: abra a URL no Chrome (Android) → "Instalar app", ou no Safari (iPhone) → Compartilhar → "Adicionar à Tela de Início".
O check-in precisa de HTTPS (a Vercel já fornece) e da permissão de localização.

## Desenvolvimento

```bash
npm install
npm run dev
npm run build
```

`vendor/simple-ds-react-1.0.0.tgz` é o pacote `@simple-ds/react` empacotado a partir do repositório simple-ds
(`npm run build:lib && npm pack` em `packages/react`). Para atualizar o design system, gere um novo `.tgz` e troque o arquivo.

## Banco

Esquema, políticas de acesso (RLS) e funções em `supabase/migrations`; gestão de usuários em `supabase/functions/admin-usuarios`.
