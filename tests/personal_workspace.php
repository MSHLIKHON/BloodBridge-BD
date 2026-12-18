<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit('CLI only');
$name='bb_qa_'.bin2hex(random_bytes(6));putenv('BLOODBRIDGE_DB_NAME='.$name);
require_once __DIR__.'/../includes/auth.php';
require_once __DIR__.'/../api/v1/request_service.php';
$created=false;$failed=false;
function personal_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
function personal_denied(callable $f):bool{try{$f();return false;}catch(DomainException $e){return true;}}
try{
    $server=db(true);if(bb_one($server,'SELECT COUNT(*) AS n FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[$name])['n'])throw new RuntimeException('Existing QA database');$server->exec('CREATE DATABASE `'.$name.'`');$created=true;
    $_SERVER['REQUEST_METHOD']='POST';$_SERVER['REMOTE_ADDR']='127.0.0.1';$_POST=['csrf_token'=>csrf_token()];ob_start();require __DIR__.'/../setup.php';ob_end_clean();personal_check($success===true,'Disposable native installer');$pdo=db();
    $actor=fn($email)=>bb_one($pdo,'SELECT * FROM users WHERE email=?',[$email.'@bloodbridge.test']);$donor=$actor('donor');$seeker=$actor('seeker');$hospital=$actor('hospital');
    bb_exec($pdo,"UPDATE users SET screening_status='Eligible',last_donation_date=NULL,is_available=1,donor_enabled=1 WHERE id=?",[$donor['id']]);$donor=$actor('donor');
    $create=function(int $owner,string $blood='B+',string $review='Reviewed',string $expiry='+1 day')use($pdo):int{bb_exec($pdo,"INSERT INTO blood_requests(seeker_id,blood_group,location,units,prescription_status,expires_at) VALUES(?,?,'Fictional QA area',1,?,?)",[$owner,$blood,$review,date('Y-m-d H:i:s',strtotime($expiry))]);return (int)$pdo->lastInsertId();};
    $own=$create((int)$donor['id']);$match=$create((int)$seeker['id']);$unreviewed=$create((int)$seeker['id'],'B+','Pending');$wrong=$create((int)$seeker['id'],'A+');$expired=$create((int)$seeker['id'],'B+','Reviewed','-1 day');
    $ids=fn($scope)=>array_map('intval',array_column(api_personal_requests($pdo,$donor,$scope)['data'],'id'));
    personal_check($ids('mine')===[$own],'Own requests exclude other accounts');
    personal_check($ids('matching')===[$match],'Matching requests exclude own, unreviewed, expired and wrong-group records');
    personal_check($ids('donating')===[],'Donation offers start empty');
    $overview=api_personal_overview($pdo,$donor);
    personal_check($overview['active_requests']===1&&$overview['active_donations']===0&&$overview['can_offer'],'Dashboard shows actual scoped counts and readiness');
    personal_check(!array_intersect(['email','phone','password_hash','medical_conditions'],array_keys($overview)),'Dashboard exposes no private identity fields');
    api_request_respond($pdo,$donor,$match,'interest');personal_check($ids('donating')===[$match],'Offer appears in donation view');
    personal_check($ids('matching')===[],'Existing offers are separate from new matches');
    personal_check(api_personal_requests($pdo,$donor,'donating')['data'][0]['my_response']==='Interested','Response label belongs to current account');
    api_request_respond($pdo,$seeker,$match,'select',(int)$donor['id']);
    personal_check($ids('matching')===[]&&!api_personal_overview($pdo,$donor)['can_offer'],'Active commitment prevents new matching offers');
    personal_check(api_personal_overview($pdo,$donor)['active_donations']===1,'Selected donation is counted once');
    bb_exec($pdo,"UPDATE blood_requests SET status='Cancelled' WHERE id=?",[$match]);
    bb_exec($pdo,"UPDATE users SET role='seeker' WHERE id=?",[$donor['id']]);$donor=$actor('donor');personal_check(api_personal_overview($pdo,$donor)['can_offer'],'Seeker account retains donation capability');
    bb_exec($pdo,"UPDATE users SET donor_enabled=0 WHERE id=?",[$donor['id']]);
    personal_check($ids('matching')===[]&&!api_personal_overview($pdo,$donor)['can_offer'],'Disabled donation blocks matching view');
    personal_check(personal_denied(fn()=>api_personal_requests($pdo,$donor,'admin')),'Unknown request scope rejected');
    personal_check(personal_denied(fn()=>api_personal_overview($pdo,$hospital)),'Hospital cannot access personal dashboard');
    personal_check(personal_denied(fn()=>api_personal_requests($pdo,$hospital,'mine')),'Hospital cannot use personal request listing');
    for($i=0;$i<22;$i++)$create((int)$donor['id']);
    $first=api_personal_requests($pdo,$donor,'mine',1);$second=api_personal_requests($pdo,$donor,'mine',2);
    personal_check(count($first['data'])===20&&$first['has_more']&&count($second['data'])===3&&!$second['has_more'],'Request pagination exposes all owned records');
    personal_check(!array_intersect(array_column($first['data'],'id'),array_column($second['data'],'id')),'Request pages do not overlap');
    personal_check((bool)$first['data'][0]['is_mine']&&!$first['data'][0]['is_selected'],'Relationship flags identify current account only');
}catch(Throwable $e){fwrite(STDERR,$e->getMessage().PHP_EOL);$failed=true;}
finally{if($created)$server->exec('DROP DATABASE `'.$name.'`');}
exit($failed?1:0);
