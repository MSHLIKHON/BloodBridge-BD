<?php
declare(strict_types=1);
require_once __DIR__.'/workflow.php';require_once __DIR__.'/../includes/matching.php';require_once __DIR__.'/../api/v1/location_service.php';
set_exception_handler(function(Throwable $e):void{fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);});
$pdo=null;bloodbridge_workflow_simulation($pdo);
$pdo->exec('ALTER TABLE users ADD COLUMN latitude REAL;ALTER TABLE users ADD COLUMN longitude REAL;ALTER TABLE users ADD COLUMN location_consent INTEGER DEFAULT 0;ALTER TABLE users ADD COLUMN location_updated_at TEXT;');
$actor=fn($id)=>bb_one($pdo,'SELECT * FROM users WHERE id=?',[$id]);
function location_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
function location_denied(callable $f):bool{try{$f();return false;}catch(DomainException $e){return true;}}
$input=['consent'=>true,'latitude'=>'23.78912','longitude'=>'90.41234'];
location_check(location_denied(fn()=>update_map_location($pdo,$actor(4),$input)),'Hospital cannot change personal location');
location_check(location_denied(fn()=>update_map_location($pdo,$actor(2),array_replace($input,['consent'=>'true']))),'Explicit boolean consent required');
location_check(location_denied(fn()=>update_map_location($pdo,$actor(2),['consent'=>true])),'Coordinates required for sharing');
location_check(location_denied(fn()=>update_map_location($pdo,$actor(2),array_replace($input,['latitude'=>0]))),'Out-of-area point rejected');
$other=$actor(6);update_map_location($pdo,$actor(2),array_replace($input,['user_id'=>6]));$saved=$actor(2);
location_check($saved['latitude']==23.79&&$saved['longitude']==90.41,'Only rounded coordinates saved');
location_check((int)$saved['location_consent']===1&&$saved['location_updated_at']!==null,'Consent and freshness recorded');
location_check($actor(6)===$other,'Injected user ID cannot change another donor');
update_map_location($pdo,$actor(2),['consent'=>false]);$saved=$actor(2);
location_check(!$saved['location_consent']&&$saved['latitude']===null&&$saved['longitude']===null&&$saved['location_updated_at']===null,'Revocation clears stored location');
