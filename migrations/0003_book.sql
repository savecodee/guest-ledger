alter table guestbook_entries add column if not exists tag text;
alter table guestbook_entries add column if not exists host_reply text;
alter table guestbook_meta add column if not exists house_name text;
alter table guestbook_meta add column if not exists welcome text;

update guestbook_meta
set
  house_name = 'دار الضيافة',
  welcome = 'الباب موارب، والدفتر على الطاولة. اكتب سطرًا كما تفعل في بيتٍ تعرفه.'
where id = 1 and house_name is null;

update guestbook_entries
set tag = 'thanks', host_reply = 'عدتم متى شئتم، والقهوة كما هي.'
where id = 'seed-layla' and tag is null;

update guestbook_entries
set tag = 'visit'
where id = 'seed-mara' and tag is null;

update guestbook_entries
set tag = 'visit'
where id = 'seed-youssef' and tag is null;

update guestbook_entries
set tag = 'farewell'
where id = 'seed-noura' and tag is null;

update guestbook_entries
set tag = 'visit'
where id = 'seed-karim' and tag is null;
