<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit(1);
require_once __DIR__.'/../config/database.php';
set_exception_handler(function(Throwable $error):void{fwrite(STDERR,'Release audit test failed.'.PHP_EOL);exit(1);});
function release_assert(bool $ok,string $label):void{if(!$ok)throw new RuntimeException($label);echo 'PASS: '.$label.PHP_EOL;}
$pdo=db();
$snapshot=function()use($pdo):string{
 $parts=[];foreach(['users','blood_requests','private_documents','blood_inventory','chat_messages']as $table)$parts[$table]=$pdo->query('SELECT * FROM '.$table.' ORDER BY 1')->fetchAll();
 return hash('sha256',serialize($parts));
};
$before=$snapshot();
$process=proc_open([PHP_BINARY,__DIR__.'/../bin/release_check.php','--json'],[1=>['pipe','w'],2=>['pipe','w']],$pipes);
if(!is_resource($process))throw new RuntimeException('Cannot run audit');
$output=stream_get_contents($pipes[1]);$errors=stream_get_contents($pipes[2]);fclose($pipes[1]);fclose($pipes[2]);$exit=proc_close($process);
$report=json_decode($output,true,32,JSON_THROW_ON_ERROR);$checks=array_column($report['checks'],null,'id');
release_assert($exit===1&&!$report['production_ready'],'Demo OTP build cannot report production readiness');
release_assert($checks['otp_delivery']['status']==='blocker','Unimplemented delivery is an explicit blocker');
release_assert($checks['web_access']['status']==='manual'&&$checks['phone_acceptance']['status']==='manual','Host and physical-device checks are not falsely marked passed');
release_assert($errors===''&&(!DB_PASS||!str_contains($output,DB_PASS)),'Audit output does not expose configured password');
release_assert($before===$snapshot(),'Audit leaves account, request, document, stock and chat records unchanged');
