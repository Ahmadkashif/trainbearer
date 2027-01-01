-- The first time a supplier was sent times or answered. From then on only an owner can delete the supplier or the wedding.
alter table supplier add column kept_at text;
alter table wedding add column kept_at text;
update supplier set kept_at = coalesce(told_at, answer_at) where told_at is not null or answer is not null;
update wedding set kept_at = (select min(s.kept_at) from supplier s where s.wedding_id = wedding.id);

create trigger supplier_kept_new after insert on supplier when new.kept_at is null and (new.told_at is not null or new.answer is not null) begin
  update supplier set kept_at = coalesce(new.told_at, new.answer_at, new.created_at) where id = new.id;
end;
create trigger supplier_kept after update of told_at, answer on supplier when new.kept_at is null and (new.told_at is not null or new.answer is not null) begin
  update supplier set kept_at = coalesce(new.told_at, new.answer_at, new.created_at) where id = new.id;
end;
-- The wedding keeps its mark when that supplier is deleted.
create trigger wedding_kept after update of kept_at on supplier when new.kept_at is not null begin
  update wedding set kept_at = new.kept_at where id = new.wedding_id and kept_at is null;
end;
create trigger supplier_stays_kept before update of kept_at on supplier when old.kept_at is not null and new.kept_at is not old.kept_at begin
  select raise(abort, 'The mark of sent times is never changed');
end;
create trigger wedding_stays_kept before update of kept_at on wedding when old.kept_at is not null and new.kept_at is not old.kept_at begin
  select raise(abort, 'The mark of sent times is never changed');
end;

-- What a supplier was sent before, and what they answered to it. The supplier's own row holds only the last times.
create table earlier (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  wedding_id text not null references wedding(id) on delete cascade,
  supplier_id text not null references supplier(id) on delete cascade,
  times text not null,
  told_at text,
  told_by text not null default '',
  opened_at text,
  answer text check (answer in ('ok', 'cant')),
  answer_note text not null default '',
  answer_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index earlier_wedding on earlier (wedding_id, supplier_id);
-- New times, or another answer to the same times.
create trigger supplier_earlier before update of told, told_at, answer, answer_note on supplier
  when (old.told_at is not null and (new.told_at is not old.told_at or new.told is not old.told))
    or (old.answer is not null and (new.answer is not old.answer or new.answer_note is not old.answer_note))
begin
  insert into earlier (id, workspace_id, wedding_id, supplier_id, times, told_at, told_by, opened_at, answer, answer_note, answer_at)
  values (lower(hex(randomblob(16))), old.workspace_id, old.wedding_id, old.id, old.told, old.told_at, old.told_by, old.opened_at, old.answer, old.answer_note, old.answer_at);
end;
create trigger earlier_stays before update on earlier begin
  select raise(abort, 'Earlier times and answers are never changed');
end;
