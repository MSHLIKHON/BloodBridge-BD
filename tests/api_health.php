<?php
declare(strict_types=1);
require_once __DIR__.'/workflow.php';require_once __DIR__.'/../api/v1/health_service.php';
require_once __DIR__.'/../includes/matching.php';
set_exception_handler(function(Throwable $e):void{fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);});
$pdo=null;bloodbridge_workflow_simulation($pdo);$pdo->exec("ALTER TABLE users ADD COLUMN reminders_enabled INTEGER DEFAULT 0;UPDATE direct_donations SET status='Cancelled';UPDATE blood_requests SET status='Completed';");
$actor=fn($id)=>bb_one($pdo,'SELECT * FROM users WHERE id=?',[$id]);
function health_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
function health_denied(callable $work):bool{try{$work();return false;}catch(DomainException $e){return true;}}
$prefs=['operation'=>'preferences','blood_group'=>'O+','donor_enabled'=>true,'reminders_enabled'=>true];
health_check(health_denied(fn()=>api_health_change($pdo,$actor(4),$prefs)),'Hospital cannot change personal preferences');
health_check(health_denied(fn()=>api_health_change($pdo,$actor(2),array_replace($prefs,['blood_group'=>'wrong']))),'Invalid blood group rejected');
api_health_change($pdo,$actor(2),$prefs);$profile=$actor(2);
health_check($profile['blood_group']==='O+'&&$profile['screening_status']==='Pending'&&!(int)$profile['verified_by_hospital'],'Blood group change requires new screening');
health_check((int)$profile['reminders_enabled']===1,'Reminder preference saved');
bb_exec($pdo,"INSERT INTO direct_donations(donor_id,hospital_id,blood_group,appointment_date,status) VALUES(2,1,'O+',?,'Pending')",[date('Y-m-d')]);
health_check(health_denied(fn()=>api_health_change($pdo,$actor(2),array_replace($prefs,['donor_enabled'=>false]))),'Active commitment blocks disabling donation');
health_check(health_denied(fn()=>api_health_change($pdo,$actor(2),array_replace($prefs,['blood_group'=>'A+']))),'Active commitment blocks group change');
health_check(health_denied(fn()=>api_health_change($pdo,$actor(2),['operation'=>'grant','hospital_id'=>1])),'Sharing requires explicit consent');
api_health_change($pdo,$actor(2),['operation'=>'grant','hospital_id'=>1,'consent'=>true]);
health_check(can_access_health($pdo,$actor(4),2),'Granted hospital access works');
api_health_change($pdo,$actor(2),['operation'=>'revoke','hospital_id'=>1]);
health_check(!can_access_health($pdo,$actor(4),2),'Revocation immediately blocks access');
$other=$actor(6);api_health_change($pdo,$actor(2),array_replace($prefs,['owner_id'=>6]));
health_check($actor(6)===$other,'Injected owner ID does not alter other account');
$report=['test_name'=>'Hemoglobin','test_value'=>'13.5','test_unit'=>'g/dL','test_date'=>date('Y-m-d'),'lab_name'=>'Fictional QA Lab'];$upload=['data'=>'%PDF-1.4 QA','mime'=>'application/pdf','size'=>11,'filename'=>'document.pdf'];
health_check(health_denied(fn()=>api_health_upload($pdo,$actor(4),$report,$upload)),'Hospital cannot upload as a donor');
health_check(health_denied(fn()=>api_health_upload($pdo,$actor(2),array_replace($report,['test_date'=>'2099-01-01']),$upload)),'Future report date rejected');
health_check(health_denied(fn()=>api_health_upload($pdo,$actor(2),array_replace($report,['test_value'=>'99']),$upload)),'Invalid Hemoglobin value rejected');
$document=api_health_upload($pdo,$actor(2),array_replace($report,['owner_id'=>6]),$upload);
health_check((int)bb_one($pdo,'SELECT owner_id FROM private_documents WHERE id=?',[$document])['owner_id']===2,'Report stored under authenticated owner');
health_check($actor(2)['screening_status']==='Pending','Upload does not certify donor eligibility');
echo "Health checks completed in isolated SQLite fixtures.\n";
