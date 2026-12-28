-- CityClub Credenciamento — estrutura do banco
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em RUN (uma única vez).
-- O navegador nunca acessa estas tabelas: todas têm RLS ligado e nenhuma política,
-- portanto só o servidor do site consegue ler e gravar.
begin;

create schema if not exists app;
set local search_path = app, public;

create table coordenadores (
  id        int primary key,
  nome      text not null,
  regiao    text not null,
  email     text not null check (email = lower(email)),
  ativo     boolean not null default true
);

create table operadores (
  email      text primary key check (email = lower(email)),
  nome       text not null,
  master     boolean not null default false,
  ve_todos   boolean not null default false,
  ativo      boolean not null default true,
  user_id    uuid,
  criado_em  timestamptz not null default now()
);

create table configuracao (
  id                    int primary key default 1 check (id = 1),
  email_institucional   text not null,
  ultima_verificacao    timestamptz
);

create table protocolo_seq (ano int primary key, ultimo int not null);

create table credenciamentos (
  id                   uuid primary key default gen_random_uuid(),
  protocolo            text not null unique,
  status               text not null default 'recebido'
                       check (status in ('recebido','em_analise','aprovado','reprovado')),
  socios               jsonb not null,
  razao_social         text not null,
  nome_fantasia        text not null,
  cnpj                 text not null check (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  inscricao_municipal  text not null,
  endereco             jsonb not null,
  telefone             text not null,
  email                text not null check (email = lower(email)),
  coordenador_id       int not null references coordenadores(id),
  enviado_por_nome     text not null,
  enviado_por_email    text not null check (enviado_por_email = lower(enviado_por_email)),
  criado_em            timestamptz not null default now(),
  atualizado_em        timestamptz not null default now()
);
create index on credenciamentos (criado_em desc);
create index on credenciamentos (cnpj);
create index on credenciamentos (coordenador_id);
create index on credenciamentos (enviado_por_email);

create table acompanhamentos (
  id                 uuid primary key default gen_random_uuid(),
  credenciamento_id  uuid not null references credenciamentos(id),
  administradora     text not null check (administradora in ('ancora','bb','itau','santander')),
  status             text not null default 'recebido'
                     check (status in ('recebido','em_analise','aprovado','reprovado')),
  observacao         text not null default '',
  responsavel        text not null default '',
  atualizado_em      timestamptz not null default now(),
  alertado_em        timestamptz,
  unique (credenciamento_id, administradora)
);

create table pendencias (
  id                 uuid primary key default gen_random_uuid(),
  credenciamento_id  uuid not null references credenciamentos(id),
  administradora     text check (administradora in ('ancora','bb','itau','santander')),
  descricao          text not null,
  status             text not null default 'aberta' check (status in ('aberta','enviada','concluida')),
  criado_por         text not null,
  criado_em          timestamptz not null default now(),
  enviado_em         timestamptz,
  concluido_em       timestamptz
);
create index on pendencias (credenciamento_id);

create table documentos (
  id                 uuid primary key default gen_random_uuid(),
  credenciamento_id  uuid not null references credenciamentos(id),
  pendencia_id       uuid references pendencias(id),
  nome               text not null,
  file_uri           text not null unique,
  tamanho            bigint not null,
  mime               text not null,
  criado_em          timestamptz not null default now()
);
create index on documentos (credenciamento_id);

-- Arquivos que receberam autorização de envio mas ainda não pertencem a um cadastro.
create table uploads (
  file_uri   text primary key,
  nome       text not null,
  criado_em  timestamptz not null default now()
);

-- Histórico permanente: linhas não podem ser alteradas nem apagadas (gatilho abaixo).
create table historico (
  id                 bigint generated always as identity primary key,
  credenciamento_id  uuid references credenciamentos(id),
  administradora     text,
  tipo               text not null,
  status_anterior    text,
  status_novo        text,
  texto              text not null default '',
  visivel_parceiro   boolean not null default false,
  autor_nome         text not null,
  autor_email        text,
  criado_em          timestamptz not null default now()
);
create index on historico (credenciamento_id, criado_em desc);

create function historico_imutavel() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'O histórico é permanente e não pode ser alterado';
end $$;
create trigger historico_imutavel before update or delete on historico
  for each row execute function historico_imutavel();

create table consulta_acessos (
  id                 uuid primary key default gen_random_uuid(),
  chave              text not null,           -- identificador digitado, com hash
  credenciamento_id  uuid references credenciamentos(id),
  codigo_hash        text not null,
  tentativas         int not null default 0,
  usado              boolean not null default false,
  expira_em          timestamptz not null,
  criado_em          timestamptz not null default now()
);
create index on consulta_acessos (chave, criado_em desc);

create table consulta_sessoes (
  token_hash  text primary key,
  cnpj        text not null,
  email       text not null,
  expira_em   timestamptz not null,
  criado_em   timestamptz not null default now()
);

create table consulta_historico (
  id                 bigint generated always as identity primary key,
  credenciamento_id  uuid references credenciamentos(id),
  acao               text not null,
  ip                 text,
  criado_em          timestamptz not null default now()
);

create table notificacoes (
  id                 bigint generated always as identity primary key,
  credenciamento_id  uuid references credenciamentos(id),
  tipo               text not null,
  destinatario       text not null,
  assunto            text not null,
  status             text not null check (status in ('enviado','erro')),
  erro               text,
  criado_em          timestamptz not null default now()
);
create index on notificacoes (criado_em desc);

create table limites (
  chave     text not null,
  janela    timestamptz not null,
  contagem  int not null default 1,
  primary key (chave, janela)
);

-- Trava total para o navegador (chave pública do Supabase).
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'app' loop
    execute format('alter table app.%I enable row level security', t);
  end loop;
end $$;
revoke all on schema app from public;
do $$ begin
  revoke all on schema app from anon, authenticated;
  revoke all on all tables in schema app from anon, authenticated;
exception when undefined_object then null; end $$;

-- Dados iniciais (iguais aos do sistema atual)
insert into coordenadores (id, nome, regiao, email) values
  (1, 'André Pereira',   'Grande São Paulo',          'andre@citybensclub.com.br'),
  (2, 'Barbara Caretta', 'Interior de São Paulo',     'barbara@citybensclub.com.br'),
  (3, 'Emerson Henrique','Sudeste, exceto São Paulo', 'emerson@citybensclub.com.br'),
  (4, 'Ender Markowski', 'Sul',                       'ender@citybensclub.com.br'),
  (5, 'Fabio Carvalho',  'Região aberta',             'fabio.carvalho@citybensclub.com.br'),
  (6, 'Fabio Salim',     'Centro-Oeste',              'fabio@citybensclub.com.br'),
  (7, 'Claudio Ribeiro', 'Nordeste',                  'claudio@citybensclub.com.br');

insert into configuracao (email_institucional) values ('credenciamento@citybensclub.com.br');

insert into operadores (email, nome, master) values
  ('credenciamento@citybensclub.com.br', 'Credenciamento', true),
  ('andre@citybensclub.com.br',          'André Pereira',  false),
  ('suporte.co@citybensclub.com.br',     'Suporte CO',     false);

-- Pasta privada dos documentos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values (
  'documentos', 'documentos', false, 52428800,
  array['application/pdf','image/jpeg','image/png','image/webp','image/heic',
        'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
) on conflict (id) do nothing;

commit;
