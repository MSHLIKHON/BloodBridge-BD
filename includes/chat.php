<?php
declare(strict_types=1);
function migrate_chat(PDO $pdo):void {
 $pdo->exec("CREATE TABLE IF NOT EXISTS chat_threads(id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,owner_id INT UNSIGNED NOT NULL,request_id INT UNSIGNED NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY request_chat(request_id),FOREIGN KEY(owner_id) REFERENCES users(id),FOREIGN KEY(request_id) REFERENCES blood_requests(id)) ENGINE=InnoDB");
 $pdo->exec("CREATE TABLE IF NOT EXISTS chat_messages(id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,thread_id INT UNSIGNED NOT NULL,sender_id INT UNSIGNED NOT NULL,body VARCHAR(2000) NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,INDEX thread_order(thread_id,id),INDEX sender_time(sender_id,created_at),FOREIGN KEY(thread_id) REFERENCES chat_threads(id),FOREIGN KEY(sender_id) REFERENCES users(id)) ENGINE=InnoDB");
 $pdo->exec("CREATE TABLE IF NOT EXISTS chat_rooms(slug VARCHAR(40) PRIMARY KEY,thread_id INT UNSIGNED NULL UNIQUE,FOREIGN KEY(thread_id) REFERENCES chat_threads(id)) ENGINE=InnoDB");
 $pdo->exec("INSERT IGNORE INTO chat_rooms(slug) VALUES('community')");
 $pdo->exec("CREATE TABLE IF NOT EXISTS chat_moderation(message_id BIGINT UNSIGNED PRIMARY KEY,is_hidden TINYINT(1) NOT NULL,actor_id INT UNSIGNED NOT NULL,reason VARCHAR(500) NOT NULL,updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,FOREIGN KEY(message_id) REFERENCES chat_messages(id),FOREIGN KEY(actor_id) REFERENCES users(id)) ENGINE=InnoDB");
 $pdo->exec("CREATE TABLE IF NOT EXISTS chat_reports(id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,message_id BIGINT UNSIGNED NOT NULL,reporter_id INT UNSIGNED NOT NULL,reason VARCHAR(500) NOT NULL,resolved TINYINT(1) NOT NULL DEFAULT 0,review_note VARCHAR(500) NULL,reviewer_id INT UNSIGNED NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY one_report(message_id,reporter_id),INDEX pending_reports(resolved,id),FOREIGN KEY(message_id) REFERENCES chat_messages(id),FOREIGN KEY(reporter_id) REFERENCES users(id),FOREIGN KEY(reviewer_id) REFERENCES users(id)) ENGINE=InnoDB");
}
function chat_report(PDO $pdo,array $user,int $message,string $reason):void {
 $reason=trim($reason);if(mb_strlen($reason)<3||mb_strlen($reason)>500)throw new DomainException('Explain the problem within 3–500 characters.');
 bb_transaction($pdo,function()use($pdo,$user,$message,$reason):void{
  bb_one($pdo,'SELECT id FROM users WHERE id=? FOR UPDATE',[$user['id']]);
  $m=bb_one($pdo,'SELECT thread_id,sender_id FROM chat_messages WHERE id=? FOR UPDATE',[$message]);
  if(!$m||(int)$m['sender_id']===(int)$user['id']||chat_access($pdo,$user,(int)$m['thread_id'])['room']!=='community')throw new DomainException('Choose another member’s community message to report.');
  if(bb_one($pdo,'SELECT message_id FROM chat_moderation WHERE message_id=? AND is_hidden=1',[$message]))throw new DomainException('This message is already hidden.');
  if(bb_one($pdo,'SELECT id FROM chat_reports WHERE message_id=? AND reporter_id=?',[$message,$user['id']]))throw new DomainException('You already reported this message.');
  if((int)bb_one($pdo,'SELECT COUNT(*) AS n FROM chat_reports WHERE reporter_id=? AND resolved=0',[$user['id']])['n']>=20)throw new DomainException('Your pending reports must be reviewed before adding more.');
  bb_exec($pdo,'INSERT INTO chat_reports(message_id,reporter_id,reason) VALUES(?,?,?)',[$message,$user['id'],$reason]);
 });
}
function chat_reports(PDO $pdo,array $user):array {
 if($user['role']!=='admin')throw new DomainException('Main administrator access required.');
 return bb_all($pdo,"SELECT r.id,r.message_id,r.reason,r.created_at,u.full_name AS reporter,s.full_name AS sender,CASE WHEN c.is_hidden=1 THEN 'Message removed by admin.' ELSE m.body END AS body FROM chat_reports r JOIN chat_messages m ON m.id=r.message_id JOIN users u ON u.id=r.reporter_id JOIN users s ON s.id=m.sender_id LEFT JOIN chat_moderation c ON c.message_id=m.id WHERE r.resolved=0 ORDER BY r.id LIMIT 50");
}
function chat_report_resolve(PDO $pdo,array $user,int $id,string $reason):void {
 if($user['role']!=='admin')throw new DomainException('Main administrator access required.');
 $reason=trim($reason);if(mb_strlen($reason)<3||mb_strlen($reason)>500)throw new DomainException('Give a review note within 3–500 characters.');
 bb_transaction($pdo,function()use($pdo,$user,$id,$reason):void{
  $r=bb_one($pdo,'SELECT resolved FROM chat_reports WHERE id=? FOR UPDATE',[$id]);
  if(!$r||$r['resolved'])throw new DomainException('This report is unavailable or already reviewed.');
  bb_exec($pdo,'UPDATE chat_reports SET resolved=1,reviewer_id=?,review_note=? WHERE id=?',[$user['id'],$reason,$id]);
  audit_log($pdo,(int)$user['id'],'Resolve community report','ChatReport',$id,$reason);
 });
}
function chat_read(PDO $pdo,array $user,int $thread,int $before=0):array {
 if($before<0)throw new DomainException('Invalid message history cursor.');
 $t=chat_access($pdo,$user,$thread);$args=[$user['id'],$thread];$where='m.thread_id=?';
 if($before){$where.=' AND m.id<?';$args[]=$before;}
 $rows=bb_all($pdo,"SELECT m.id,CASE WHEN c.is_hidden=1 THEN 'Message removed by admin.' ELSE m.body END AS body,COALESCE(c.is_hidden,0) AS is_hidden,m.created_at,(m.sender_id=?) AS is_self,u.full_name AS sender FROM chat_messages m JOIN users u ON u.id=m.sender_id LEFT JOIN chat_moderation c ON c.message_id=m.id WHERE $where ORDER BY m.id DESC LIMIT 101",$args);
 $older=count($rows)>100;if($older)array_pop($rows);$rows=array_reverse($rows);
 return ['thread'=>['id'=>$thread,'request_id'=>$t['request_id']],'can_moderate'=>$user['role']==='admin'&&$t['room']==='community','data'=>$rows,'has_older'=>$older,'older_before'=>$older?(int)$rows[0]['id']:null];
}
function chat_moderate(PDO $pdo,array $user,int $message,bool $hidden,string $reason):void {
 if($user['role']!=='admin')throw new DomainException('Only a main administrator can moderate community messages.');
 $reason=trim($reason);if(mb_strlen($reason)<3||mb_strlen($reason)>500)throw new DomainException('Give a moderation reason within 3–500 characters.');
 bb_transaction($pdo,function()use($pdo,$user,$message,$hidden,$reason):void{
  $m=bb_one($pdo,'SELECT thread_id FROM chat_messages WHERE id=? FOR UPDATE',[$message]);
  if(!$m||chat_access($pdo,$user,(int)$m['thread_id'])['room']!=='community')throw new DomainException('Only community messages can be moderated here.');
  $prior=bb_one($pdo,'SELECT is_hidden FROM chat_moderation WHERE message_id=?',[$message]);
  if((bool)($prior['is_hidden']??false)===$hidden)throw new DomainException('This moderation decision is already applied.');
  if($prior)bb_exec($pdo,'UPDATE chat_moderation SET is_hidden=?,actor_id=?,reason=? WHERE message_id=?',[(int)$hidden,$user['id'],$reason,$message]);
  else bb_exec($pdo,'INSERT INTO chat_moderation(message_id,is_hidden,actor_id,reason) VALUES(?,?,?,?)',[$message,(int)$hidden,$user['id'],$reason]);
  audit_log($pdo,(int)$user['id'],$hidden?'Hide community message':'Restore community message','ChatMessage',$message,$reason);
 });
}
function chat_community(PDO $pdo,array $user):int {
 return bb_transaction($pdo,function()use($pdo,$user):int{
  $room=bb_one($pdo,"SELECT thread_id FROM chat_rooms WHERE slug='community' FOR UPDATE");
  if(!$room)throw new DomainException('Community chat needs a database migration.');
  if($room['thread_id'])return (int)$room['thread_id'];
  bb_exec($pdo,'INSERT INTO chat_threads(owner_id,request_id) VALUES(?,NULL)',[$user['id']]);
  $id=(int)$pdo->lastInsertId();bb_exec($pdo,"UPDATE chat_rooms SET thread_id=? WHERE slug='community'",[$id]);return $id;
 });
}
function chat_access(PDO $pdo,array $user,int $id):array {
 $t=bb_one($pdo,'SELECT t.*,b.accepted_by,r.slug AS room FROM chat_threads t LEFT JOIN blood_requests b ON b.id=t.request_id LEFT JOIN chat_rooms r ON r.thread_id=t.id WHERE t.id=?',[$id]);
 if(!$t||($t['room']!=='community'&&$user['role']!=='admin'&&(int)$t['owner_id']!==(int)$user['id']&&(!$t['request_id']||(int)$t['accepted_by']!==(int)$user['id'])))throw new DomainException('Conversation unavailable.');
 return $t;
}
function chat_open(PDO $pdo,array $user,int $requestId):int {
 return bb_transaction($pdo,function()use($pdo,$user,$requestId):int{
  bb_one($pdo,'SELECT id FROM users WHERE id=? FOR UPDATE',[$user['id']]);$owner=(int)$user['id'];
  if($requestId){$r=bb_one($pdo,'SELECT seeker_id,accepted_by FROM blood_requests WHERE id=? FOR UPDATE',[$requestId]);if(!$r||!$r['accepted_by']||($user['role']!=='admin'&&(int)$r['seeker_id']!==$owner&&(int)$r['accepted_by']!==$owner))throw new DomainException('Chat becomes available to the requester and selected donor after donor selection.');$owner=(int)$r['seeker_id'];}
  $t=$requestId?bb_one($pdo,'SELECT id FROM chat_threads WHERE request_id=?',[$requestId]):bb_one($pdo,'SELECT t.id FROM chat_threads t WHERE owner_id=? AND request_id IS NULL AND NOT EXISTS(SELECT 1 FROM chat_rooms r WHERE r.thread_id=t.id)',[$owner]);
  if($t)return (int)$t['id'];bb_exec($pdo,'INSERT INTO chat_threads(owner_id,request_id) VALUES(?,?)',[$owner,$requestId?:null]);return (int)$pdo->lastInsertId();
 });
}
function chat_send(PDO $pdo,array $user,int $thread,string $body):void {
 $body=trim($body);if($body===''||mb_strlen($body)>2000)throw new DomainException('Write a message within 2,000 characters.');
 bb_transaction($pdo,function()use($pdo,$user,$thread,$body):void{
  bb_one($pdo,'SELECT id FROM users WHERE id=? FOR UPDATE',[$user['id']]);$t=chat_access($pdo,$user,$thread);
  if($t['request_id'])bb_one($pdo,'SELECT id FROM blood_requests WHERE id=? FOR UPDATE',[$t['request_id']]);
  chat_access($pdo,$user,$thread);
  $last=bb_one($pdo,'SELECT created_at FROM chat_messages WHERE sender_id=? ORDER BY id DESC LIMIT 1',[$user['id']]);
  if($last&&strtotime($last['created_at'])>time()-3)throw new DomainException('Wait a few seconds before sending another message.');
  bb_exec($pdo,'INSERT INTO chat_messages(thread_id,sender_id,body) VALUES(?,?,?)',[$thread,$user['id'],$body]);
 });
}
