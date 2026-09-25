update guestbook_entries
set status = 'published',
    reviewed_at = coalesce(reviewed_at, now())
where id = 'seed-karim' and status = 'pending';

update guestbook_meta
set welcome = 'الباب موارب. اكتب سطرًا فيظهر في الدفتر حالًا.'
where id = 1
  and welcome = 'الباب موارب، والدفتر على الطاولة. اكتب سطرًا كما تفعل في بيتٍ تعرفه.';
