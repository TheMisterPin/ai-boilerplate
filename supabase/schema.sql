-- Resolve AI session documents + rate counters (Supabase free tier / Postgres).
-- Run in the Supabase SQL editor once per project.

create table if not exists resolve_documents (
  session_id text not null,
  id text not null,
  name text not null,
  size text not null,
  date text not null,
  status text not null,
  mime_type text not null,
  body text not null default '',
  error text,
  created_at bigint not null,
  updated_at bigint not null,
  expires_at timestamptz not null,
  primary key (session_id, id)
);

create index if not exists resolve_documents_expires_idx
  on resolve_documents (expires_at);
create index if not exists resolve_documents_session_idx
  on resolve_documents (session_id);

create table if not exists resolve_chunks (
  session_id text not null,
  id text not null,
  document_id text not null,
  document_name text not null,
  chunk_index int not null,
  text text not null,
  expires_at timestamptz not null,
  primary key (session_id, id)
);

create index if not exists resolve_chunks_session_doc_idx
  on resolve_chunks (session_id, document_id);
create index if not exists resolve_chunks_expires_idx
  on resolve_chunks (expires_at);

create table if not exists resolve_rate_limits (
  bucket_key text primary key,
  count int not null default 0,
  reset_at bigint not null
);

-- Optional: enable periodic cleanup via pg_cron or a scheduled Edge Function:
-- delete from resolve_documents where expires_at < now();
-- delete from resolve_chunks where expires_at < now();
-- delete from resolve_rate_limits where reset_at < (extract(epoch from now()) * 1000);
