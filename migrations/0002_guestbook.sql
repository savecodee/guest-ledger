create table if not exists guestbook_entries (
  id text primary key,
  author_name text not null,
  place text,
  body text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  constraint guestbook_entries_status_chk check (status in ('pending', 'published', 'held'))
);

create index if not exists guestbook_entries_status_created_idx
  on guestbook_entries (status, created_at);

create table if not exists guestbook_meta (
  id integer primary key,
  host_key_hash text,
  claimed_at timestamptz
);

insert into guestbook_meta (id)
values (1)
on conflict (id) do nothing;

insert into guestbook_entries (id, author_name, place, body, status, created_at, reviewed_at)
select
  'seed-layla',
  'ليلى',
  'طنطا',
  'القهوة كانت دافئة، والحديث أدفأ. شكرًا لأن الباب بقي مفتوحًا.',
  'published',
  now() - interval '9 days',
  now() - interval '9 days'
where not exists (select 1 from guestbook_entries where id = 'seed-layla');

insert into guestbook_entries (id, author_name, place, body, status, created_at, reviewed_at)
select
  'seed-mara',
  'Mara',
  'Alexandria',
  'I came for the quiet and left one sentence in the margin. Keep the lamp on.',
  'published',
  now() - interval '6 days',
  now() - interval '6 days'
where not exists (select 1 from guestbook_entries where id = 'seed-mara');

insert into guestbook_entries (id, author_name, place, body, status, created_at, reviewed_at)
select
  'seed-youssef',
  'يوسف',
  'القاهرة',
  'مررت مساء الجمعة. هذا الدفتر أصدق من أي تعليق يختفي غدًا.',
  'published',
  now() - interval '3 days',
  now() - interval '3 days'
where not exists (select 1 from guestbook_entries where id = 'seed-youssef');

insert into guestbook_entries (id, author_name, place, body, status, created_at, reviewed_at)
select
  'seed-noura',
  'نورا',
  'دسوق',
  'سطر واحد، كما طلبتم. البيت هادئ بما يكفي للكتابة.',
  'published',
  now() - interval '1 day',
  now() - interval '1 day'
where not exists (select 1 from guestbook_entries where id = 'seed-noura');

insert into guestbook_entries (id, author_name, place, body, status, created_at)
select
  'seed-karim',
  'كريم',
  'المنصورة',
  'وصلت متأخرًا والضوء ما زال يعمل. أترك اسمي هنا إن سمحتم.',
  'pending',
  now() - interval '2 hours'
where not exists (select 1 from guestbook_entries where id = 'seed-karim');
