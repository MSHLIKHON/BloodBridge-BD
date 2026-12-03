<?php
declare(strict_types=1);
require_once __DIR__.'/workflow.php';
require_once __DIR__.'/../includes/hospital_review.php';
set_exception_handler(function(Throwable $e):void{fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);});
$pdo=null;bloodbridge_workflow_simulation($pdo);
$pdo->exec("ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 1; ALTER TABLE users ADD COLUMN phone_verified INTEGER DEFAULT 1; CREATE TABLE hospital_staff_applications(id INTEGER PRIMARY KEY,user_id INTEGER,hospital_id INTEGER,status TEXT,reviewed_by INTEGER,reviewed_at TEXT,review_note TEXT); INSERT INTO hospital_staff_applications(id,user_id,hospital_id,status) VALUES(1,4,1,'Pending'),(2,5,2,'Pending');");
$actor=fn($id)=>bb_one($pdo,'SELECT * FROM users WHERE id=?',[$id]);
function review_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
function review_denied(callable $work):bool{try{$work();return false;}catch(DomainException $e){return true;}}
review_check(review_denied(fn()=>review_hospital_staff($pdo,$actor(4),1,'approve','')),'Staff cannot approve own application');
review_check(review_denied(fn()=>review_hospital_staff($pdo,$actor(1),1,'other','')),'Unknown decision rejected');
review_check(review_denied(fn()=>review_hospital_staff($pdo,$actor(1),1,'approve',str_repeat('a',501))),'Oversize note rejected');
bb_exec($pdo,"UPDATE hospitals SET status='Suspended' WHERE id=1");
review_check(review_denied(fn()=>review_hospital_staff($pdo,$actor(1),1,'approve','')),'Unverified hospital approval blocked');
review_check(bb_one($pdo,'SELECT status FROM hospital_staff_applications WHERE id=1')['status']==='Pending','Failed approval leaves application pending');
bb_exec($pdo,"UPDATE hospitals SET status='Verified' WHERE id=1");
bb_exec($pdo,'UPDATE users SET phone_verified=0 WHERE id=4');
review_hospital_staff($pdo,$actor(1),1,'approve','Employee checked');
review_check($actor(4)['account_status']==='Pending','Unverified contact does not activate');
review_check(bb_one($pdo,'SELECT status FROM hospital_staff_applications WHERE id=1')['status']==='Approved','Application approval saved');
review_check(review_denied(fn()=>review_hospital_staff($pdo,$actor(1),1,'reject','stale')),'Duplicate decision rejected');
review_hospital_staff($pdo,$actor(1),2,'reject','Invalid employee reference');
review_check($actor(5)['account_status']==='Rejected','Rejection disables staff access');
bb_exec($pdo,"INSERT INTO hospital_staff_applications(id,user_id,hospital_id,status) VALUES(3,4,1,'Pending')");
bb_exec($pdo,'UPDATE users SET phone_verified=1 WHERE id=4');
review_hospital_staff($pdo,$actor(1),3,'approve','Verified employee');
review_check($actor(4)['account_status']==='Active','Verified approved staff activated');
