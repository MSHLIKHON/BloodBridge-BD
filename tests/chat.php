<?php
declare(strict_types=1);
require_once __DIR__.'/workflow.php';require_once __DIR__.'/../includes/chat.php';
set_exception_handler(function(Throwable $e):void{fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);});
$pdo=null;bloodbridge_workflow_simulation($pdo);
$pdo->exec('CREATE TABLE chat_threads(id INTEGER PRIMARY KEY AUTOINCREMENT,owner_id INTEGER,request_id INTEGER UNIQUE,created_at TEXT DEFAULT CURRENT_TIMESTAMP);CREATE TABLE chat_messages(id INTEGER PRIMARY KEY AUTOINCREMENT,thread_id INTEGER,sender_id INTEGER,body TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);');
$pdo->exec("CREATE TABLE chat_rooms(slug TEXT PRIMARY KEY,thread_id INTEGER UNIQUE);INSERT INTO chat_rooms(slug) VALUES('community');");
$actor=fn($id)=>bb_one($pdo,'SELECT * FROM users WHERE id=?',[$id]);
function chat_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
function chat_denied(callable $f):bool{try{$f();return false;}catch(DomainException $e){return true;}}
$support=chat_open($pdo,$actor(3),0);
chat_check(chat_open($pdo,$actor(3),0)===$support,'One support thread per account');
chat_check(chat_denied(fn()=>chat_access($pdo,$actor(2),$support)),'Other donor cannot read support');
chat_check((int)chat_access($pdo,$actor(1),$support)['id']===$support,'Admin can read support');
chat_check(chat_denied(fn()=>chat_send($pdo,$actor(2),$support,'hello')),'Other donor cannot send to support');
chat_send($pdo,$actor(3),$support,'Need help');
chat_check((int)$pdo->query('SELECT COUNT(*) FROM chat_messages')->fetchColumn()===1,'Support message saved');
chat_check(chat_denied(fn()=>chat_send($pdo,$actor(3),$support,'')),'Empty message rejected');
chat_check(chat_denied(fn()=>chat_send($pdo,$actor(3),$support,str_repeat('x',2001))),'Oversize message rejected');
bb_exec($pdo,"INSERT INTO blood_requests(id,seeker_id,accepted_by,status) VALUES(990,3,2,'Accepted')");
$thread=chat_open($pdo,$actor(2),990);
chat_check((int)chat_access($pdo,$actor(3),$thread)['owner_id']===3,'Requester sees selected-donor conversation');
chat_check(chat_denied(fn()=>chat_open($pdo,$actor(6),990)),'Unrelated donor cannot open request conversation');
bb_exec($pdo,'UPDATE blood_requests SET accepted_by=6 WHERE id=990');
chat_check(chat_denied(fn()=>chat_access($pdo,$actor(2),$thread)),'Replaced donor loses conversation access');
chat_check((int)chat_access($pdo,$actor(6),$thread)['id']===$thread,'New selected donor can read conversation');
bb_exec($pdo,'UPDATE chat_messages SET created_at=?',[date('Y-m-d H:i:s')]);
chat_check(chat_denied(fn()=>chat_send($pdo,$actor(3),$support,'Too fast')),'Send rate limit enforced');

$community=chat_community($pdo,$actor(2));
chat_check(chat_community($pdo,$actor(6))===$community,'Different users join the same community room');
chat_check((int)chat_access($pdo,$actor(6),$community)['id']===$community,'Community is accessible to another member');
chat_check(chat_open($pdo,$actor(2),0)!==$community,'Room creator support stays separate from group');
chat_check(chat_denied(fn()=>chat_access($pdo,$actor(6),$support)),'Community access does not expose private support');
chat_send($pdo,$actor(6),$community,'Community QA message');
chat_check(bb_one($pdo,'SELECT body FROM chat_messages WHERE thread_id=?',[$community])['body']==='Community QA message','Community message persists for all members');

$pdo->exec('CREATE TABLE chat_moderation(message_id INTEGER PRIMARY KEY,is_hidden INTEGER,actor_id INTEGER,reason TEXT);');
$message=(int)bb_one($pdo,'SELECT id FROM chat_messages WHERE thread_id=?',[$community])['id'];
chat_check(chat_denied(fn()=>chat_moderate($pdo,$actor(6),$message,true,'Off topic')),'Member cannot moderate community');
chat_check(chat_denied(fn()=>chat_moderate($pdo,$actor(1),$message,true,'')),'Moderation reason is required');
chat_moderate($pdo,$actor(1),$message,true,'Off topic QA');
$feed=chat_read($pdo,$actor(2),$community);
chat_check($feed['data'][0]['body']==='Message removed by admin.'&&!$feed['can_moderate'],'Hidden content is not returned to members');
chat_check(bb_one($pdo,'SELECT body FROM chat_messages WHERE id=?',[$message])['body']==='Community QA message','Moderation preserves original message');
chat_check(chat_denied(fn()=>chat_moderate($pdo,$actor(1),$message,true,'Repeat')),'Repeated moderation decision is rejected');
chat_moderate($pdo,$actor(1),$message,false,'Reviewed and restored');
chat_check(chat_read($pdo,$actor(2),$community)['data'][0]['body']==='Community QA message','Admin can restore hidden content');
$privateMessage=(int)bb_one($pdo,'SELECT id FROM chat_messages WHERE thread_id=?',[$support])['id'];
chat_check(chat_denied(fn()=>chat_moderate($pdo,$actor(1),$privateMessage,true,'Wrong room')),'Community moderation cannot target support');

$pdo->exec('CREATE TABLE chat_reports(id INTEGER PRIMARY KEY AUTOINCREMENT,message_id INTEGER,reporter_id INTEGER,reason TEXT,resolved INTEGER DEFAULT 0,review_note TEXT,reviewer_id INTEGER,created_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(message_id,reporter_id));');
chat_report($pdo,$actor(2),$message,'Misleading QA message');
chat_check(count(chat_reports($pdo,$actor(1)))===1,'Main admin receives community reports');
chat_check(chat_denied(fn()=>chat_reports($pdo,$actor(6))),'Other members cannot read reports');
chat_check(chat_denied(fn()=>chat_report($pdo,$actor(2),$message,'Repeated reason')),'Duplicate report blocked');
chat_check(chat_denied(fn()=>chat_report($pdo,$actor(6),$message,'Own message')),'Cannot report own message');
chat_check(chat_denied(fn()=>chat_report($pdo,$actor(2),$privateMessage,'Private support')),'Reports cannot target private support');
chat_check(chat_denied(fn()=>chat_report($pdo,$actor(3),$message,'')),'Report reason required');
$report=(int)chat_reports($pdo,$actor(1))[0]['id'];
chat_check(chat_denied(fn()=>chat_report_resolve($pdo,$actor(2),$report,'Not allowed')),'Member cannot resolve reports');
chat_report_resolve($pdo,$actor(1),$report,'Reviewed context and kept message');
chat_check(count(chat_reports($pdo,$actor(1)))===0,'Reviewed report leaves pending inbox');
chat_check(chat_denied(fn()=>chat_report_resolve($pdo,$actor(1),$report,'Repeated review')),'Duplicate review blocked');
chat_check(bb_one($pdo,'SELECT review_note FROM chat_reports WHERE id=?',[$report])['review_note']==='Reviewed context and kept message','Review reason is saved');

for($i=0;$i<120;$i++){
 bb_exec($pdo,'INSERT INTO chat_messages(thread_id,sender_id,body) VALUES(?,?,?)',[$community,6,'History fixture '.$i]);
 if($i%10===0)bb_exec($pdo,'INSERT INTO chat_messages(thread_id,sender_id,body) VALUES(?,?,?)',[$support,3,'Private interleaved fixture']);
}
$latest=chat_read($pdo,$actor(2),$community);
chat_check(count($latest['data'])===100&&$latest['has_older'],'History returns a bounded latest page');
$earlier=chat_read($pdo,$actor(2),$community,$latest['older_before']);
chat_check(count($earlier['data'])===21&&!$earlier['has_older'],'Earlier page reaches beginning of conversation');
$allIds=array_merge(array_column($earlier['data'],'id'),array_column($latest['data'],'id'));
$expected=array_column(bb_all($pdo,'SELECT id FROM chat_messages WHERE thread_id=? ORDER BY id',[$community]),'id');
chat_check($allIds===$expected&&count(array_unique($allIds))===121,'Pages contain no missing, repeated or private-thread messages');
chat_moderate($pdo,$actor(1),$message,true,'Old message QA moderation');
chat_check(chat_read($pdo,$actor(2),$community,$latest['older_before'])['data'][0]['body']==='Message removed by admin.','Earlier pages respect current moderation');
chat_check(chat_denied(fn()=>chat_read($pdo,$actor(6),$support,$latest['older_before'])),'History cursor cannot bypass private chat access');
chat_check(chat_denied(fn()=>chat_read($pdo,$actor(2),$community,-1)),'Invalid history cursor rejected');
