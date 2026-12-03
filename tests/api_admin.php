<?php
declare(strict_types=1);
require_once __DIR__.'/workflow.php';
require_once __DIR__.'/../api/v1/admin_service.php';
set_exception_handler(function(Throwable $e):void{fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);});
$pdo=null;bloodbridge_workflow_simulation($pdo);
$pdo->exec("ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 1; ALTER TABLE users ADD COLUMN phone_verified INTEGER DEFAULT 1; ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER DEFAULT 0; ALTER TABLE users ADD COLUMN locked_until TEXT; CREATE TABLE hospital_staff_applications(id INTEGER PRIMARY KEY,user_id INTEGER,status TEXT);");
$actor=fn($id)=>bb_one($pdo,'SELECT * FROM users WHERE id=?',[$id]);
function admin_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
function admin_denied(callable $work):bool{try{$work();return false;}catch(DomainException $e){return true;}}
admin_check(admin_denied(fn()=>api_admin_account($pdo,$actor(2),3,'block')),'Personal account cannot manage users');
admin_check(admin_denied(fn()=>api_admin_account($pdo,$actor(1),1,'block')),'Administrator cannot block self');
admin_check(admin_denied(fn()=>api_admin_account($pdo,$actor(1),2,'delete')),'Unknown operation rejected');
admin_check(admin_denied(fn()=>api_admin_account($pdo,$actor(1),999,'block')),'Unknown user rejected');
bb_exec($pdo,'UPDATE users SET email_verified=0 WHERE id=2');
admin_check(admin_denied(fn()=>api_admin_account($pdo,$actor(1),2,'activate')),'Unverified account cannot activate');
bb_exec($pdo,'UPDATE users SET email_verified=1 WHERE id=2');
api_admin_account($pdo,$actor(1),2,'block');
admin_check($actor(2)['account_status']==='Blocked','Block persisted');
api_admin_account($pdo,$actor(1),2,'activate');
admin_check($actor(2)['account_status']==='Active','Verified account activated');
bb_exec($pdo,"UPDATE users SET failed_login_attempts=5,locked_until='2099-01-01' WHERE id=2");
api_admin_account($pdo,$actor(1),2,'unlock');
admin_check((int)$actor(2)['failed_login_attempts']===0&&$actor(2)['locked_until']===null,'Login lock cleared');
admin_check(admin_denied(fn()=>api_admin_account($pdo,$actor(1),4,'activate')),'Hospital staff approval required');
echo "Admin checks completed in isolated SQLite fixtures.\n";
