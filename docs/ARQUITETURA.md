# URBIX — Passo 1: arquitetura, dados e plano

Base: README (documento mestre) + pedido do MVP. O esquema do banco está em
`supabase/migrations/20261225015847_urbix_init.sql`.

## 1. Pastas

O protótipo estático atual (`index.html`, `style.css`) fica onde está. O app entra em `mobile/`.

```
URBIX/
├── mobile/
│   ├── src/app/                  # só rotas (Expo Router), sem regra de negócio
│   │   ├── _layout.tsx           # providers + guarda de sessão
│   │   ├── (auth)/sign-in.tsx
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx       # Feed · Mapa · Publicar · Atividades · Perfil
│   │   │   ├── index.tsx         # Feed
│   │   │   ├── map.tsx
│   │   │   ├── publish.tsx
│   │   │   ├── activity.tsx
│   │   │   └── profile.tsx
│   │   └── occurrence/[id].tsx   # detalhe, comentários, histórico
│   ├── src/
│   │   ├── features/             # um diretório por domínio
│   │   │   ├── auth/
│   │   │   ├── feed/             # components/ hooks/ api.ts
│   │   │   ├── map/
│   │   │   ├── publish/
│   │   │   ├── validation/
│   │   │   ├── comments/
│   │   │   └── gamification/
│   │   ├── components/           # UI compartilhada
│   │   ├── lib/                  # supabase.ts, location.ts, queryClient.ts
│   │   ├── theme/
│   │   └── types/database.ts     # gerado pelo Supabase CLI
│   ├── assets/
│   ├── .env.example              # EXPO_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY
│   └── app.config.ts
└── supabase/
    ├── migrations/
    └── functions/                # moderação e exclusão de conta (depois)
```

Bibliotecas: `expo-router`, `expo-camera`, `expo-video`, `expo-location`,
`react-native-maps`, `@supabase/supabase-js`, `@tanstack/react-query`.

## 2. Banco

| Tabela | Conteúdo |
|---|---|
| `profiles` | usuário, nome, avatar, XP |
| `levels`, `points_ledger` | níveis e extrato de pontos |
| `categories` | as 10 categorias do README, com prazo de "sem atualização" |
| `occurrences` | mídia, ponto PostGIS, status, moderação, contadores |
| `validations` | um voto por pessoa: ainda está lá / resolvido |
| `comments` | comentários de até 280 caracteres |
| `occurrence_events` | linha do tempo |
| `reports`, `saved_occurrences` | denúncias e salvos |

O app grava e lê ocorrências **somente por funções (RPC)**:

| RPC | Uso |
|---|---|
| `create_occurrence` | cria o rascunho com GPS e categoria |
| `publish_occurrence` | confere o upload e publica |
| `feed_nearby`, `map_nearby`, `get_occurrence` | leitura por proximidade |
| `validate_occurrence` | voto presencial (até 100 m) |
| `add_comment`, `list_comments` | comentários |
| `report_content`, `delete_occurrence`, `get_my_profile` | denúncia, exclusão, perfil |

Motivo: o README permite publicar anonimamente. Se o app pudesse ler a tabela,
`author_id` vazaria. Pelo mesmo motivo o caminho do vídeo não contém o id do
usuário, e XP é visível só para o próprio dono.

## 3. Segurança e Storage

- Login obrigatório; o papel `anon` não acessa nada.
- RLS ligada em todas as tabelas, negando por padrão.
- Bucket `occurrence-media` (privado, 50 MB): `{occurrence_id}/video.mp4|video.mov|photo.jpg|thumb.jpg`.
  Só o autor envia, e só enquanto é rascunho. Não há sobrescrita. Leitura por URL assinada.
- Bucket `avatars` (público, 2 MB): `{user_id}/arquivo.jpg`.
- A chave `service_role` nunca entra no app.

Limites conhecidos:

- GPS pode ser falsificado; a regra dos 100 m reduz abuso, não o impede.
- Publicação é imediata, com moderação posterior (3 denúncias ocultam). Antes de
  abrir ao público, é preciso revisão humana ou triagem automática.
- A localização da ocorrência é a de quem publica, exibida com precisão total.
- Rostos e placas não são desfocados no MVP.
- Publicar nas lojas exige exclusão de conta dentro do app (função `delete_my_account`, fase 7).

## 4. Fases até o primeiro vídeo no feed

| Fase | Entrega | Pronto quando |
|---|---|---|
| 0. Setup | projeto Expo + TypeScript em `mobile/`, abas vazias | abre no celular |
| 1. Supabase | projeto criado, migração aplicada, tipos gerados | advisors sem alertas graves |
| 2. Auth | cadastro por e-mail e senha, sessão persistida | reabrir mantém o login |
| 3. Publicar | gravar até 30 s em 720p, GPS, categoria, upload | vídeo no bucket e registro aprovado |
| 4. Feed | `feed_nearby` + lista vertical paginada | **o primeiro vídeo toca no feed** |

Depois: 5. mapa · 6. validação, comentários, histórico · 7. perfil, pontos,
atividades, emergência, exclusão de conta.

Login por código no e-mail exige SMTP próprio no plano gratuito do Supabase.
Login com Google/Apple fica para depois da fase 4: exige development build e
credenciais nas lojas. Mapa em build Android exige chave do Google Maps.

## 5. Onde o pedido e o README divergem

| Tema | README | Pedido | Adotado |
|---|---|---|---|
| Gamificação | evolução 1 | MVP | no banco agora; tela na fase 7 |
| Mídia | vídeo, foto, texto | vídeo | banco aceita os três; app começa por vídeo |
| Status | quatro | ainda está / resolvido | dois votos que alimentam os quatro status |

## 6. Hipóteses a confirmar

Estão no SQL e são fáceis de mudar: 100 m de raio; 3 votos para "resolvida";
2 para "corroborada"; 10 publicações por hora; XP 5 (publicar), 15 (ser
corroborado), 3 (validar); níveis em 0, 100 e 500 XP; prazos por categoria.
