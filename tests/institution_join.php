<?php
declare(strict_types=1);
require_once __DIR__.'/workflow.php';
require_once __DIR__.'/../includes/institutions.php';
require_once __DIR__.'/../includes/matching.php';
set_exception_handler(function(Throwable $e):void{fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);});
$pdo=null;bloodbridge_workflow_simulation($pdo);
$pdo->exec("CREATE TABLE institutions(id INTEGER PRIMARY KEY,name TEXT,kind TEXT,status TEXT);CREATE TABLE institution_memberships(id INTEGER PRIMARY KEY AUTOINCREMENT,institution_id INTEGER,user_id INTEGER,member_role TEXT,status TEXT DEFAULT 'Pending',student_reference TEXT);INSERT INTO institutions VALUES(1,'QA University','University','Active'),(2,'Other QA University','University','Active');");
$actor=fn($id)=>bb_one($pdo,'SELECT * FROM users WHERE id=?',[$id]);
function join_check(bool $ok,string $name):void{if(!$ok)throw new RuntimeException('FAIL: '.$name);echo 'PASS: '.$name.PHP_EOL;}
function join_denied(callable $f):bool{try{$f();return false;}catch(DomainException $e){return true;}}
institution_join($pdo,$actor(2),1,' QA-STUDENT-1 ');
join_check(bb_one($pdo,'SELECT student_reference FROM institution_memberships WHERE user_id=2')['student_reference']==='QA-STUDENT-1','Reference is trimmed before storage');
join_check(join_denied(fn()=>institution_join($pdo,$actor(6),1,'QA-STUDENT-1')),'Pending reference cannot be reused by another account');
$pdo->exec("UPDATE institution_memberships SET status='Approved' WHERE user_id=2");
join_check(join_denied(fn()=>institution_join($pdo,$actor(6),1,' QA-STUDENT-1 ')),'Padding cannot bypass approved reference validation');
join_check(join_denied(fn()=>institution_join($pdo,$actor(6),1,'   ')),'Blank reference rejected');
join_check((int)$pdo->query('SELECT COUNT(*) FROM institution_memberships')->fetchColumn()===1,'Rejected attempts leave no membership');
institution_join($pdo,$actor(6),2,'QA-STUDENT-1');
join_check((int)bb_one($pdo,'SELECT institution_id FROM institution_memberships WHERE user_id=6')['institution_id']===2,'Reference uniqueness is scoped to its institution');
