<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
// Read-only release inventory. Never print credentials or change application data.
require_once __DIR__.'/../config/database.php';
$checks=[];
$add=function(string $id,string $status,string $message)use(&$checks):void{$checks[]=['id'=>$id,'status'=>$status,'message'=>$message];};
$add('runtime',version_compare(PHP_VERSION,'8.0','>=')&&extension_loaded('pdo_mysql')&&extension_loaded('mbstring')?'pass':'blocker','PHP 8+, PDO MySQL and mbstring are required.');
$add('database_user',strtolower(DB_USER)!=='root'?'pass':'blocker','Use a dedicated application database account for production.');
try{
 $pdo=db();$add('database','pass','Database connection succeeded.');
 $required=['users','hospitals','blood_requests','private_documents','blood_inventory','blood_reservations','hospital_staff_applications','institutions','institution_memberships','institution_student_cards','directory_preferences','institution_clubs','chat_threads','chat_messages','chat_rooms','chat_moderation','chat_reports'];
 $missing=array_diff($required,$pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN));
 $add('schema',$missing?'blocker':'pass',$missing?'Missing tables: '.implode(', ',$missing):'Current workflow tables are available.');
 if(in_array('users',$required,true)&&!in_array('users',$missing,true)){
  $defaults=['admin@bloodbridge.test'=>'admin123','seeker@bloodbridge.test'=>'seeker123','donor@bloodbridge.test'=>'donor123','donor2@bloodbridge.test'=>'donor123','hospital@bloodbridge.test'=>'hospital123'];
  $query=$pdo->prepare('SELECT password_hash,account_status FROM users WHERE email=?');$enabled=0;
  foreach($defaults as $email=>$password){$query->execute([$email]);$row=$query->fetch();if($row&&$row['account_status']==='Active'&&password_verify($password,$row['password_hash']))$enabled++;}
  $add('demo_accounts',$enabled?'blocker':'pass',$enabled?'Active accounts with standard demo credentials remain. Replace or disable them before release.':'No active standard demo credentials detected.');
 }
}catch(Throwable $error){$add('database','blocker','Database/schema checks unavailable. Run bin/doctor.php; no credentials are printed.');}
// These are implementation facts, not user-set switches that can bypass release checks.
$add('otp_delivery','blocker','Account verification still uses a displayed demo OTP. Real Email and SMS delivery are not implemented/configured.');
$add('web_access','manual','On the deployed server, verify HTTPS/secure cookies and denied access to config, includes, tests, migrations, Git files and database exports. Apache rules require AllowOverride; other servers need equivalent rules.');
$add('backups','manual','Create and restore a backup on the target host, including private document database content.');
$add('phone_acceptance','manual','Verify Android/iPhone install, keyboard, navigation and complete role journeys on physical devices.');
$add('provider_acceptance','manual','After implementing providers, verify delivery, expiry, resend limits and failure recovery for Email and SMS.');
$report=['production_ready'=>false,'scope'=>'Read-only checks on the current installation; deployment and physical-device acceptance require separate verification.','checks'=>$checks];
if(in_array('--json',$argv,true))echo json_encode($report,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES).PHP_EOL;
else{foreach($checks as $c)echo strtoupper($c['status']).' '.$c['id'].': '.$c['message'].PHP_EOL;echo "NOT READY for production. This command changes no data and prints no credentials.\n";}
exit(1);
