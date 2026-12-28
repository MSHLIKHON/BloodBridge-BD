<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit('CLI only');
$name='bb_qa_'.bin2hex(random_bytes(6));putenv('BLOODBRIDGE_DB_NAME='.$name);
require_once __DIR__.'/../includes/auth.php';
require_once __DIR__.'/../includes/institutions.php';
$created=false;$failed=false;
function org_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
function org_denied(callable $work):bool{try{$work();return false;}catch(DomainException $e){return true;}}
try{
    $server=db(true);if($server->query('SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='.$server->quote($name))->fetchColumn())throw new RuntimeException('Refusing existing QA database');
    $server->exec('CREATE DATABASE `'.$name.'`');$created=true;
    $_SERVER['REQUEST_METHOD']='POST';$_SERVER['REMOTE_ADDR']='127.0.0.1';$_POST=['csrf_token'=>csrf_token()];ob_start();require __DIR__.'/../setup.php';ob_end_clean();
    if(!$success)throw new RuntimeException('QA setup failed');
    $pdo=db();migrate_institutions($pdo);migrate_institutions($pdo);
    org_check(true,'Migration repeatable');
    org_check(directory_contact('01712345678',false,true)===null,'Contact hidden without explicit consent');
    org_check(directory_contact('invalid phone',true,true)===null,'Invalid contact number rejected');
    org_check(directory_contact('01712345678',true,true)['number']==='+8801712345678','Local number normalized for SMS/WhatsApp');
    org_check(directory_contact('+8801712345678',true,false)['whatsapp']===false,'SMS-only donor does not enable WhatsApp');
    $admin=bb_one($pdo,"SELECT * FROM users WHERE email='admin@bloodbridge.test'");$student=bb_one($pdo,"SELECT * FROM users WHERE email='donor@bloodbridge.test'");$coordinator=bb_one($pdo,"SELECT * FROM users WHERE email='seeker@bloodbridge.test'");$other=bb_one($pdo,"SELECT * FROM users WHERE email='donor2@bloodbridge.test'");$hospital=bb_one($pdo,"SELECT * FROM users WHERE email='hospital@bloodbridge.test'");
    foreach(['University A','University B']as $n)bb_exec($pdo,"INSERT INTO institutions(name,reference,created_by) VALUES(?,'QA evidence',?)",[$n,$admin['id']]);
    $a=(int)$pdo->query("SELECT id FROM institutions WHERE name='University A'")->fetchColumn();$b=(int)$pdo->query("SELECT id FROM institutions WHERE name='University B'")->fetchColumn();
    institution_join($pdo,$student,$a,'STUDENT-QA');
    $membership=bb_one($pdo,'SELECT * FROM institution_memberships WHERE user_id=?',[$student['id']]);
    org_check(org_denied(fn()=>institution_join($pdo,$other,$a,'STUDENT-QA')),'Another user cannot reuse a pending student reference');
    org_check(org_denied(fn()=>institution_join($pdo,$other,$a,'   ')),'Whitespace-only student reference rejected');
    org_check($membership['status']==='Pending'&&$membership['member_role']==='Student','Self-enrollment creates pending student only');
    org_check(!institution_admin($pdo,$student,$a),'Student gets no admin privilege');
    org_check(org_denied(fn()=>institution_review($pdo,$student,(int)$membership['id'],'Approved','Self approval')),'Self approval denied');
    org_check(org_denied(fn()=>institution_join($pdo,$student,$a,'Duplicate')),'Duplicate enrollment denied');
    org_check(org_denied(fn()=>institution_join($pdo,$hospital,$a,'Hospital')),'Hospital cannot become student');
    bb_exec($pdo,"INSERT INTO institution_memberships(institution_id,user_id,member_role,status) VALUES(?,?,'Administrator','Approved')",[$a,$coordinator['id']]);
    $adminMembership=(int)$pdo->lastInsertId();
    org_check(institution_admin($pdo,$coordinator,$a)&&!institution_admin($pdo,$coordinator,$b),'Administrator scoped to one institution');
    institution_review($pdo,$coordinator,(int)$membership['id'],'Approved','Student reference checked');
    org_check(bb_one($pdo,'SELECT status FROM institution_memberships WHERE id=?',[$membership['id']])['status']==='Approved','University admin approves student');
    org_check(org_denied(fn()=>institution_join($pdo,$other,$a,' STUDENT-QA ')),'Approved student reference cannot be reused with padding');
    institution_join($pdo,$other,$b,'OTHER-QA');$otherMembership=(int)$pdo->lastInsertId();
    org_check(org_denied(fn()=>institution_review($pdo,$coordinator,$otherMembership,'Approved','Wrong university')),'Cross-institution review denied');
    org_check(org_denied(fn()=>institution_review($pdo,$coordinator,$adminMembership,'Rejected','Own privilege')),'University admin cannot alter own privilege');
    $all=institution_member_page($pdo,$coordinator,$a);
    org_check(count($all['data'])===2&&$all['counts']['Approved']===2,'Assigned reviewer sees exact institution counts');
    org_check(count(array_filter($all['data'],fn($m)=>$m['can_review']))===1,'Reviewer cannot act on own administrator membership');
    org_check(org_denied(fn()=>institution_member_page($pdo,$student,$a)),'Student cannot read member references');
    org_check(org_denied(fn()=>institution_member_page($pdo,$coordinator,$b)),'Review queue stays inside assigned university');
    org_check(org_denied(fn()=>institution_member_page($pdo,$hospital,$a)),'Hospital cannot read university review queue');
    org_check(org_denied(fn()=>institution_member_page($pdo,$coordinator,$a,'unknown')),'Unknown status filter rejected');
    org_check(org_denied(fn()=>institution_member_page($pdo,$coordinator,$a,'all',0)),'Invalid page rejected');
    for($n=1;$n<=23;$n++){
        bb_exec($pdo,"INSERT INTO users(full_name,email,password_hash,role,location) VALUES(?,?,'unusable-qa-hash','seeker','Fictional QA area')",['Fictional Queue Student '.$n,'queue'.$n.'@bloodbridge.test']);$uid=(int)$pdo->lastInsertId();
        bb_exec($pdo,"INSERT INTO institution_memberships(institution_id,user_id,member_role,status,student_reference) VALUES(?,?,'Student','Pending',?)",[$a,$uid,'QA-QUEUE-'.$n]);
    }
    $first=institution_member_page($pdo,$coordinator,$a,'Pending');$second=institution_member_page($pdo,$coordinator,$a,'Pending',2);
    org_check(count($first['data'])===20&&$first['has_more']&&count($second['data'])===3&&!$second['has_more'],'Pending queue has bounded nonempty second page');
    org_check($first['counts']['Pending']===23&&$first['counts']['Approved']===2,'Counts span all pages without mixing status filter');
    org_check(!array_intersect(array_column($first['data'],'id'),array_column($second['data'],'id')),'Review pages do not repeat members');
    org_check(count(array_filter($first['data'],fn($m)=>$m['status']!=='Pending'))===0,'Pending filter excludes approved members');
    org_check(institution_member_page($pdo,$coordinator,$a,'Rejected')['data']===[],'Empty filtered queue returns no other statuses');
    org_check(!str_contains(json_encode($first),'password_hash')&&!str_contains(json_encode($first),'@bloodbridge.test')&&!str_contains(json_encode($first),'file_data'),'Review queue omits account credentials and card contents');
    org_check(institution_member_page($pdo,$admin,$b,'all')['counts']['Pending']===1,'Main admin can choose another institution without merged counts');
    institution_review($pdo,$admin,$adminMembership,'Rejected','Central admin revoked access');
    org_check(!institution_admin($pdo,$coordinator,$a),'Central revocation immediately enforced');
    org_check(org_denied(fn()=>institution_member_page($pdo,$coordinator,$a)),'Revoked administrator cannot read queue');
    bb_exec($pdo,"UPDATE institution_memberships SET status='Approved' WHERE id=?",[$adminMembership]);bb_exec($pdo,"UPDATE institutions SET status='Suspended' WHERE id=?",[$a]);
    org_check(!institution_admin($pdo,$coordinator,$a),'Institution suspension revokes delegated access');
    org_check(org_denied(fn()=>institution_member_page($pdo,$coordinator,$a)),'Suspended institution has no delegated queue access');
    org_check((int)$pdo->query('SELECT COUNT(*) FROM directory_preferences')->fetchColumn()===0,'No automatic public listing for real members');
    org_check(bb_one($pdo,'SELECT role FROM users WHERE id=?',[$coordinator['id']])['role']==='seeker','Existing account role preserved');
}catch(Throwable $e){fwrite(STDERR,$e->getMessage().PHP_EOL);$failed=true;}
finally{if($created&&preg_match('/^bb_qa_[a-f0-9]{12}$/',$name)){$server->exec('DROP DATABASE `'.$name.'`');echo 'Removed isolated institution QA database.'.PHP_EOL;}}
exit($failed?1:0);
