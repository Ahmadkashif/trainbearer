create table wedding (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  date text not null,
  venue text not null default '',
  -- What every supplier may read: address, parking, wifi, who to call.
  facts text not null default '',
  clock text not null default '12' check (clock in ('12', '24')),
  version integer not null default 1,
  items text not null,
  changed_by text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index wedding_workspace on wedding (workspace_id, date);

create table supplier (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  wedding_id text not null references wedding(id) on delete cascade,
  name text not null,
  role text not null default '',
  phone text not null default '',
  email text not null default '',
  booked_until integer,
  -- The times they were last given. This is what their link shows.
  told text not null default '[]',
  told_before text not null default '[]',
  told_at text,
  told_by text not null default '',
  opened_at text,
  answer text check (answer in ('ok', 'cant')),
  answer_note text not null default '',
  answer_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index supplier_wedding on supplier (wedding_id, created_at);

-- Each row is one change from one device. Its id is made on the device, so a repeat does nothing.
create table revision (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  wedding_id text not null references wedding(id) on delete cascade,
  version integer not null,
  label text not null,
  user_name text not null,
  items text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index revision_wedding on revision (wedding_id, version);

create table message (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  wedding_id text not null references wedding(id) on delete cascade,
  supplier_id text not null references supplier(id) on delete cascade,
  channel text not null check (channel in ('email', 'text', 'phone', 'none')),
  status text not null check (status in ('sent', 'saved', 'failed', 'sample', 'todo', 'opened')),
  text text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index message_wedding on message (wedding_id, created_at);
