# n8n-nodes-koneect

Pacote de community nodes do n8n para o [Koneect](https://koneect.com.br), a API de WhatsApp.

Com ele você envia mensagens, gerencia instâncias (sessões), contatos e grupos, e inicia workflows a partir de eventos do WhatsApp recebidos pelo webhook do Koneect.

- [Instalação](#instalação)
- [Nodes](#nodes)
- [Credencial](#credencial)
- [Exemplos de uso](#exemplos-de-uso)
- [Notas de uso](#notas-de-uso)
- [Compatibilidade](#compatibilidade)
- [Desenvolvimento](#desenvolvimento)
- [Recursos](#recursos)

## Instalação

**Pela interface do n8n (self-hosted)**

1. Abra **Settings → Community Nodes → Install**.
2. Digite o nome do pacote: `n8n-nodes-koneect`.
3. Aceite o aviso sobre community nodes e confirme.

**Pela linha de comando**

```bash
cd ~/.n8n/nodes
npm install n8n-nodes-koneect
```

Reinicie o n8n depois da instalação. Veja também o [guia oficial de instalação de community nodes](https://docs.n8n.io/integrations/community-nodes/installation/).

> No n8n Cloud só é possível instalar community nodes verificados pelo n8n.

### Liberar pacotes de comunidade no n8n self-hosted

Se a página **Settings → Community Nodes** não mostra o botão **Install**, ou só mostra a mensagem sobre nodes verificados, o n8n está bloqueando a instalação de pacotes não verificados. Libere com estas variáveis de ambiente:

```env
N8N_COMMUNITY_PACKAGES_ENABLED=true
N8N_UNVERIFIED_PACKAGES_ENABLED=true
```

| Variável | Para que serve |
| --- | --- |
| `N8N_COMMUNITY_PACKAGES_ENABLED` | Liga o recurso de community nodes. Sem ele, a página de instalação não funciona. |
| `N8N_UNVERIFIED_PACKAGES_ENABLED` | Permite instalar pacotes que ainda não foram verificados pelo n8n, como o `n8n-nodes-koneect`. Com `false`, só aparecem os verificados. |

Com Docker Compose, coloque as duas no serviço do n8n:

```yaml
services:
  n8n:
    environment:
      - N8N_COMMUNITY_PACKAGES_ENABLED=true
      - N8N_UNVERIFIED_PACKAGES_ENABLED=true
```

Depois reinicie o n8n para aplicar (`docker compose up -d n8n`) e repita a instalação. Só o dono da instância consegue instalar pacotes.

### Instalar direto no servidor, sem a interface

Se preferir não usar a tela do n8n, instale o pacote na pasta de nodes do n8n e reinicie. Com Docker:

```bash
docker exec -it <container-n8n> sh -c "mkdir -p /home/node/.n8n/nodes && cd /home/node/.n8n/nodes && npm install n8n-nodes-koneect"
docker restart <container-n8n>
```

Troque `<container-n8n>` pelo nome do seu container. Os nodes **Koneect** e **Koneect Trigger** passam a aparecer na busca de nodes.

## Nodes

O pacote traz dois nodes.

### Koneect

Executa ações na API do Koneect. Recursos disponíveis:

| Recurso | Operações |
| --- | --- |
| **Mensagem** | Enviar texto, imagem, vídeo, áudio, documento, figurinha, contato, localização, enquete e **modelo (template)**; reenviar, editar, apagar e marcar como lida; consultar uma mensagem, listar mensagens e **enviar arquivo** (upload) |
| **Sessão** | Listar, consultar, criar, conectar, desconectar, reiniciar e apagar; obter QR code e status; checar se um número está no WhatsApp |
| **Contato** | Listar (com busca e paginação), consultar, criar, atualizar, obter foto, bloquear e desbloquear |
| **Grupo** | Listar, criar, consultar metadados e participantes, adicionar, remover, promover e rebaixar participantes, link de convite, consultar e aceitar convite, alterar nome/descrição e sair |
| **Presença** | Mostrar "digitando", "gravando áudio", online ou offline para o cliente (somente sessões QR code) |
| **Template** | Listar (com filtro por status), criar, editar, excluir, sincronizar com a Meta e enviar amostra de mídia do cabeçalho (somente API oficial) |

**Modelo (template):** necessário para iniciar conversa com quem não falou com você nas últimas 24h na API oficial da Meta. Informe o nome, o idioma (`pt_BR`) e as variáveis do corpo (`{{1}}`, `{{2}}`...), ou cole o array `components` completo em JSON.

**Gerenciar modelos (API oficial):** o recurso *Template* cria e acompanha os modelos na Meta, sem sair do n8n. Os modelos são da conta, não de uma instância, então não há campo *Session*.

- *Create*: informe nome (minúsculas, números e `_`), categoria, idioma, corpo (`{{1}}`, `{{2}}`...) e um exemplo para cada variável. Cabeçalho e rodapé são opcionais. Para botões ou cabeçalho com imagem, vídeo ou PDF, cole o array `components` completo em *Components (JSON)*.
- Cabeçalho com mídia: use *Upload Header Media* (arquivo do workflow ou link público) e coloque o `handle` devolvido em `example.header_handle` do componente `HEADER`.
- Todo modelo novo ou editado passa pela revisão da Meta e começa como `PENDING`. Use *Get Many* com *Status = Approved* para ver os liberados e *Sync* para atualizar o status.
- Criar, editar, excluir, sincronizar e enviar amostra exigem chave com permissão de gerenciar modelos e uma conexão WhatsApp Cloud API na conta.
- Depois de aprovado, envie com *Message → Send Template*. Os mesmos nodes de mensagem servem para instâncias QR code e da API oficial.

**Presença:** o "digitando" e o "gravando" expiram sozinhos em poucos segundos no WhatsApp. Para manter, repita a chamada a cada ~4 segundos e envie *Paused* ao terminar.

**Upload de mídia:** *Message → Upload Media* envia um arquivo binário do workflow (por exemplo um PDF gerado) e devolve `url` e `media_type`. Use a `url` em *Send Document*, *Send Image* etc. com `{{ $json.url }}`. Limite de 64 MB.

**Atualizar contato:** *Contact → Update* altera só os campos adicionados (nome, notas, tags); os demais são mantidos. As tags informadas substituem as atuais.

**Listar mensagens:** traz as mensagens da instância escolhida, das mais novas para as mais antigas. A API não filtra por conversa; para isso use um node *Filter* pelos campos `from` e `to`.

Opções extras no envio de mensagens: atraso de digitação (`delay`), responder a uma mensagem (`replyTo`), mencionar contatos, mídia de visualização única (`viewOnce`).

O node também pode ser usado como ferramenta por agentes de IA do n8n (`usableAsTool`).

### Koneect Trigger

Inicia o workflow quando o Koneect recebe eventos do WhatsApp. Eventos disponíveis:

| Evento | Quando dispara |
| --- | --- |
| `MESSAGES_UPSERT` | Mensagem recebida ou enviada (com mídia, quando houver) |
| `CONTACTS_UPSERT` | Contato novo ou atualizado |
| `MESSAGES_UPDATE` | Mudança de status de uma mensagem (entregue, lida) |
| `MESSAGES_DELETE` | Mensagem apagada |
| `CONNECTION_UPDATE` | Mudança na conexão da instância |
| `SESSION_STATUS` | Mudança de status da sessão |
| `QRCODE_UPDATED` | Novo QR code gerado |
| `GROUPS_UPSERT` | Grupo criado ou sincronizado |
| `GROUPS_UPDATE` | Dados do grupo alterados |
| `GROUP_PARTICIPANTS_UPDATE` | Participantes adicionados, removidos ou promovidos |

Opções do trigger:

- **Session:** obrigatória. O trigger recebe eventos só da instância escolhida.
- **Events:** um ou mais eventos da tabela acima.
- **Ignore Group Messages:** ignora mensagens vindas de grupos.

## Credencial

O pacote tem um tipo de credencial: **Koneect API**.

| Campo | Descrição |
| --- | --- |
| **API Key** | Chave de API do Koneect, gerada no painel |
| **Base URL** | Padrão `https://api.koneect.com.br/api/v1`. Altere apenas em instalações próprias (self-hosted) |

A chave é enviada no header `X-API-Key`. Ao salvar, o n8n testa a credencial chamando `GET /auth/me`.

## Exemplos de uso

**Enviar uma mensagem de texto**

1. Adicione o node **Koneect**, recurso **Message**, operação **Send Text**.
2. Escolha a instância em **Session**.
3. Em **Recipient**, informe o número com DDI e DDD (`5511999999999`) ou o JID de um grupo (`123456789-987654321@g.us`).
4. Escreva o **Text** e execute.

**Responder automaticamente uma mensagem recebida**

1. Adicione o **Koneect Trigger**, escolha a **Session** e o evento `MESSAGES_UPSERT`, e publique (ative) o workflow. O webhook só é criado nesse momento.
2. Conecte um node **Filter** com `{{ $json.data.messages.key.fromMe }}` **is false**. Sem ele, o fluxo também responde às mensagens que você mesmo envia pelo celular.
3. Conecte um node **Koneect** (Message → Send Text) e use `{{ $('Koneect Trigger').item.json.data.messages.key.remoteJid }}` no **Recipient**.

O texto recebido fica em `{{ $json.data.messages.messageBody }}` e a instância em `{{ $json.api.sessionId }}`.

Para mostrar "digitando..." antes da resposta, coloque entre o Filter e o envio um node **Koneect** (Presence → Set Presence, no mesmo chat) e um **Wait** de 3 a 5 segundos. A forma mais simples é preencher *Additional Fields → Delay (Ms)* no próprio envio.

**Conectar um novo número**

1. **Session → Create** para criar a instância.
2. **Session → Get QR Code** para obter o QR code e escanear no WhatsApp.
3. **Session → Get Status** para confirmar que ficou conectada.

## Notas de uso

- A instância escolhida é enviada no header `X-Session-ID`. Os campos de sessão têm lista com busca, então não precisa colar IDs manualmente.
- Ao ativar o workflow, o **Koneect Trigger** cria um webhook no Koneect apontando para o n8n, com um segredo gerado automaticamente. Ao desativar o workflow, o webhook é removido.
- O trigger valida cada requisição recebida pela assinatura HMAC SHA-256 no header `X-Koneect-Signature`. Requisições com assinatura inválida são rejeitadas com `401`.
- O evento `SESSION_STATUS` só é entregue porque o trigger liga `notify_session_status` no webhook quando você seleciona esse evento.
- Em **Contact → Get Many**, ative **Return All** para percorrer todas as páginas (até 200 contatos por página).
- Para uma enquete é preciso informar pelo menos 2 opções.
- Respeite as regras anti-ban configuradas na instância. Envios fora do horário ou acima do limite diário recebem erro `429` da API.
- Use **Continue On Fail** para que um item com erro não interrompa os demais.

## Compatibilidade

- Node.js 20.15 ou superior.
- n8n com `n8nNodesApiVersion` 1.
- Testado no build com `n8n-node build`.

## Desenvolvimento

```bash
git clone <repositório>
cd n8n-node-koneect
npm install

npm run dev      # sobe um n8n local com o pacote carregado
npm run build    # compila para dist/
npm run lint     # verifica as regras de community nodes
```

Estrutura:

```
credentials/        credencial Koneect API
nodes/Koneect/      node de ações (recursos, transporte, lista de sessões)
nodes/KoneectTrigger/  node de gatilho por webhook
icons/              ícone do Koneect
```

## Recursos

- [Site do Koneect](https://koneect.com.br)
- [Documentação de community nodes do n8n](https://docs.n8n.io/integrations/#community-nodes)

## Histórico de versões

### 0.2.0

- Novo recurso **Template** (API oficial): listar, criar, editar, excluir, sincronizar com a Meta e enviar amostra de mídia do cabeçalho.

### 0.1.3

- A **Session** passou a ser obrigatória no Koneect Trigger (antes, vazia, recebia de todas as instâncias).

### 0.1.2

- Corrige o Koneect Trigger: o evento de mensagem recebida é `MESSAGES_UPSERT` (antes era `MESSAGE_RECEIVED`, que a API nunca envia). Em fluxos antigos, escolha o evento de novo.
- Novo: **Presence**, **Send Template**, reenviar mensagem, upload de mídia, consultar e listar mensagens, atualizar contato, foto do contato e operações de grupo (promover, rebaixar, link de convite, consultar e aceitar convite, sair).

### 0.1.0

Versão inicial com o node de ações (mensagens, sessões, contatos e grupos) e o node de gatilho por webhook.
